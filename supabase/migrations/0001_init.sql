-- Keshava Industrial Supplies (shop.keshavapower.in) -- database schema
-- Run once in the Supabase SQL editor (or `supabase db push`), then run supabase/seed.sql.
--
-- Security model
--   * Row-level security is ON for every table.
--   * The browser (anon / authenticated keys) can only READ: the public catalogue, and its own
--     company's prices, cart, orders, quotes and RFQs.
--   * Every write goes through the Next.js server, which checks the signed-in user and then
--     uses the service-role key. No insert/update/delete policies exist for anon/authenticated.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- companies & people
create table companies (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(name) between 2 and 200),
  gstin           text unique check (gstin is null or gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  state_code      text not null check (state_code ~ '^[0-9]{2}$'),     -- GST state code, e.g. 21 = Odisha
  billing_address text not null,
  city            text not null,
  pincode         text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  status          text not null default 'pending' check (status in ('pending','approved','suspended')),
  credit_allowed  boolean not null default false,   -- may order "pay against invoice"
  credit_days     int not null default 0,
  admin_note      text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  company_id  uuid references companies(id) on delete set null,
  role        text not null default 'buyer' check (role in ('owner','buyer')),
  is_staff    boolean not null default false,   -- Keshava staff: admin area access
  created_at  timestamptz not null default now()
);
create index on profiles(company_id);

create table company_addresses (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies(id) on delete cascade,
  label         text not null,
  address       text not null,
  city          text not null,
  state_code    text not null check (state_code ~ '^[0-9]{2}$'),
  pincode       text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  contact_name  text,
  phone         text,
  created_at    timestamptz not null default now()
);
create index on company_addresses(company_id);

create table company_invites (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  email       text not null,
  role        text not null default 'buyer' check (role in ('owner','buyer')),
  token       uuid not null unique default gen_random_uuid(),
  invited_by  uuid references auth.users(id) on delete set null,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  expires_at  timestamptz not null default now() + interval '14 days',
  created_at  timestamptz not null default now()
);
create index on company_invites(company_id);

-- new auth user -> profile row
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, phone)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------- catalogue
create table categories (
  id      text primary key,
  name    text not null,
  blurb   text not null default '',
  sort    int not null default 0,
  art_svg text not null default ''
);
create table subcategories (
  id          text primary key,
  category_id text not null references categories(id) on update cascade,
  name        text not null,
  description text not null default '',
  sort        int not null default 0
);
create table products (
  id             text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  category_id    text not null references categories(id) on update cascade,
  subcategory_id text not null references subcategories(id) on update cascade,
  name           text not null,
  short          text not null default '',
  specs          jsonb not null default '[]',   -- [["Rating","0.5 A to 63 A"], ...]
  options        jsonb not null default '[]',   -- ["SP","DP",...] rating / size choices
  unit           text not null default 'nos',
  icon_svg       text not null default '',
  hsn            text not null default '' check (hsn ~ '^([0-9]{4}|[0-9]{6}|[0-9]{8})?$'),
  gst_rate       numeric(5,2) not null default 18 check (gst_rate in (0, 0.25, 3, 5, 12, 18, 28, 40)),
  sort           int not null default 0,
  popular        boolean not null default false,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on products(category_id, subcategory_id, sort);

-- Customer-specific prices. option = '' means "any rating / size" for that product.
create table customer_prices (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  product_id  text not null references products(id) on delete cascade on update cascade,
  option      text not null default '',
  price       numeric(12,2) not null check (price > 0),        -- per unit, before GST
  valid_until date,
  updated_at  timestamptz not null default now(),
  unique (company_id, product_id, option)
);

-- ---------------------------------------------------------------- cart
create table cart_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  product_id text not null references products(id) on delete cascade on update cascade,
  option     text not null default '',
  qty        numeric(12,3) not null check (qty > 0),
  created_at timestamptz not null default now(),
  unique (user_id, product_id, option)
);

-- ---------------------------------------------------------------- RFQs and quotes
create sequence rfq_no;
create table rfqs (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique default ('RFQ-' || lpad(nextval('rfq_no')::text, 5, '0')),
  user_id       uuid references auth.users(id) on delete set null,
  company_id    uuid references companies(id) on delete set null,
  name          text not null,
  company_name  text,
  phone         text,
  email         text,
  gstin         text,
  deliver_to    text,
  need_by       text,
  install       text,
  reference     text,
  items         jsonb not null default '[]',    -- [{n,c,u,q}] from the quote list
  more          text,
  boq_path      text,                           -- path in the private "boq" storage bucket
  boq_name      text,
  status        text not null default 'new' check (status in ('new','quoted','accepted','closed')),
  admin_note    text,
  created_at    timestamptz not null default now()
);
create index on rfqs(company_id);
create index on rfqs(status, created_at desc);

create sequence quote_no;
create table quotes (
  id           uuid primary key default gen_random_uuid(),
  number       text not null unique default ('KQ-' || lpad(nextval('quote_no')::text, 5, '0')),
  rfq_id       uuid references rfqs(id) on delete set null,
  company_id   uuid references companies(id) on delete set null,
  status       text not null default 'sent' check (status in ('draft','sent','accepted','withdrawn')),
  valid_until  date,
  delivery     text,           -- e.g. "7-10 days from PO"
  notes        text,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index on quotes(company_id);
create table quote_items (
  id          uuid primary key default gen_random_uuid(),
  quote_id    uuid not null references quotes(id) on delete cascade,
  product_id  text references products(id) on delete set null on update cascade,
  description text not null,
  option      text not null default '',
  hsn         text not null default '',
  unit        text not null default 'nos',
  qty         numeric(12,3) not null check (qty > 0),
  rate        numeric(12,2) not null check (rate >= 0),
  gst_rate    numeric(5,2) not null default 18,
  sort        int not null default 0
);

-- ---------------------------------------------------------------- orders, payments, invoices
create sequence order_no;
create table orders (
  id              uuid primary key default gen_random_uuid(),
  number          text not null unique default ('KO-' || lpad(nextval('order_no')::text, 5, '0')),
  company_id      uuid not null references companies(id),
  placed_by       uuid references auth.users(id) on delete set null,
  quote_id        uuid references quotes(id) on delete set null,
  status          text not null default 'placed'
                  check (status in ('pending_payment','placed','confirmed','sourcing','dispatched','delivered','cancelled')),
  payment_method  text not null check (payment_method in ('online','bank_transfer','credit')),
  payment_status  text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','refunded')),
  po_number       text,
  bill_to         jsonb not null,     -- snapshot: name, gstin, address, city, state_code, pincode
  ship_to         jsonb not null,     -- snapshot: label, address, city, state_code, pincode, contact_name, phone
  place_of_supply text not null check (place_of_supply ~ '^[0-9]{2}$'),
  subtotal        numeric(14,2) not null,
  cgst            numeric(14,2) not null default 0,
  sgst            numeric(14,2) not null default 0,
  igst            numeric(14,2) not null default 0,
  total           numeric(14,2) not null,
  notes           text,
  tracking_note   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on orders(company_id, created_at desc);
create index on orders(status, created_at desc);

create table order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders(id) on delete cascade,
  product_id  text references products(id) on delete set null on update cascade,
  name        text not null,
  option      text not null default '',
  hsn         text not null default '',
  unit        text not null,
  qty         numeric(12,3) not null check (qty > 0),
  rate        numeric(12,2) not null,
  gst_rate    numeric(5,2) not null,
  taxable     numeric(14,2) not null,
  tax         numeric(14,2) not null,
  sort        int not null default 0
);
create index on order_items(order_id);

create table order_events (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references orders(id) on delete cascade,
  status     text not null,
  note       text,
  by_user    uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on order_events(order_id, created_at);

create table payments (
  id                 uuid primary key default gen_random_uuid(),
  order_id           uuid not null references orders(id) on delete cascade,
  gateway            text not null default 'cashfree',
  env                text not null check (env in ('sandbox','production')),
  gateway_order_id   text not null unique,
  payment_session_id text,
  amount             numeric(14,2) not null,
  status             text not null default 'created' check (status in ('created','paid','failed','expired')),
  raw                jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index on payments(order_id);

-- Invoice numbers run per financial year (April-March) with no gaps: KIS/2026-27/0001
create table invoice_counters (fy text primary key, last int not null default 0);
create table invoices (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null unique references orders(id),
  number     text not null unique,
  fy         text not null,
  issued_at  timestamptz not null default now(),
  issued_by  uuid references auth.users(id) on delete set null,
  irn        text,          -- e-invoice IRN, if/when e-invoicing applies
  ack_no     text,
  ack_date   timestamptz
);

create or replace function issue_invoice(p_order uuid, p_by uuid) returns invoices
language plpgsql security definer set search_path = public as $$
declare
  v_inv invoices; v_fy text; v_n int; v_now timestamptz := now(); v_ist timestamp := (now() at time zone 'Asia/Kolkata');
begin
  select * into v_inv from invoices where order_id = p_order;
  if found then return v_inv; end if;
  perform 1 from orders where id = p_order and status <> 'cancelled' for update;
  if not found then raise exception 'order not found or cancelled'; end if;
  v_fy := case when extract(month from v_ist) >= 4
               then extract(year from v_ist)::int || '-' || lpad(((extract(year from v_ist)::int + 1) % 100)::text, 2, '0')
               else (extract(year from v_ist)::int - 1) || '-' || lpad((extract(year from v_ist)::int % 100)::text, 2, '0') end;
  insert into invoice_counters (fy, last) values (v_fy, 1)
    on conflict (fy) do update set last = invoice_counters.last + 1
    returning last into v_n;
  insert into invoices (order_id, number, fy, issued_at, issued_by)
    values (p_order, 'KIS/' || v_fy || '/' || lpad(v_n::text, 4, '0'), v_fy, v_now, p_by)
    returning * into v_inv;
  return v_inv;
end $$;
revoke all on function issue_invoice(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- helpers for RLS
create or replace function my_company() returns uuid
language sql stable security definer set search_path = public as $$
  select company_id from profiles where id = auth.uid()
$$;
create or replace function my_company_approved() returns uuid
language sql stable security definer set search_path = public as $$
  select p.company_id from profiles p join companies c on c.id = p.company_id
  where p.id = auth.uid() and c.status = 'approved'
$$;
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_staff from profiles where id = auth.uid()), false)
$$;

-- updated_at
create or replace function touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_companies before update on companies for each row execute function touch();
create trigger t_products  before update on products  for each row execute function touch();
create trigger t_orders    before update on orders    for each row execute function touch();
create trigger t_payments  before update on payments  for each row execute function touch();
create trigger t_prices    before update on customer_prices for each row execute function touch();

-- ---------------------------------------------------------------- row-level security (read-only)
alter table companies         enable row level security;
alter table profiles          enable row level security;
alter table company_addresses enable row level security;
alter table company_invites   enable row level security;
alter table categories        enable row level security;
alter table subcategories     enable row level security;
alter table products          enable row level security;
alter table customer_prices   enable row level security;
alter table cart_items        enable row level security;
alter table rfqs              enable row level security;
alter table quotes            enable row level security;
alter table quote_items       enable row level security;
alter table orders            enable row level security;
alter table order_items       enable row level security;
alter table order_events      enable row level security;
alter table payments          enable row level security;
alter table invoices          enable row level security;
alter table invoice_counters  enable row level security;

create policy "catalogue: everyone reads" on categories    for select using (true);
create policy "catalogue: everyone reads" on subcategories for select using (true);
create policy "catalogue: active products" on products     for select using (active or is_staff());

create policy "own company" on companies for select using (id = my_company() or is_staff());
create policy "own profile and colleagues" on profiles for select
  using (id = auth.uid() or (company_id is not null and company_id = my_company()) or is_staff());
create policy "own company addresses" on company_addresses for select using (company_id = my_company() or is_staff());
create policy "own company invites" on company_invites for select using (company_id = my_company() or is_staff());

-- prices only once the company is approved
create policy "own approved prices" on customer_prices for select using (company_id = my_company_approved() or is_staff());
create policy "own cart" on cart_items for select using (user_id = auth.uid());

create policy "own rfqs" on rfqs for select
  using (user_id = auth.uid() or (company_id is not null and company_id = my_company()) or is_staff());
create policy "own quotes" on quotes for select
  using ((status <> 'draft' and company_id = my_company()) or is_staff());
create policy "own quote items" on quote_items for select
  using (exists (select 1 from quotes q where q.id = quote_id and ((q.status <> 'draft' and q.company_id = my_company()) or is_staff())));
create policy "own orders" on orders for select using (company_id = my_company() or is_staff());
create policy "own order items" on order_items for select
  using (exists (select 1 from orders o where o.id = order_id and (o.company_id = my_company() or is_staff())));
create policy "own order events" on order_events for select
  using (exists (select 1 from orders o where o.id = order_id and (o.company_id = my_company() or is_staff())));
create policy "own payments" on payments for select
  using (exists (select 1 from orders o where o.id = order_id and (o.company_id = my_company() or is_staff())));
create policy "own invoices" on invoices for select
  using (exists (select 1 from orders o where o.id = order_id and (o.company_id = my_company() or is_staff())));
-- invoice_counters: no policy = no access except service role

-- ---------------------------------------------------------------- storage: private bucket for BOQ uploads
insert into storage.buckets (id, name, public, file_size_limit)
values ('boq', 'boq', false, 8388608)
on conflict (id) do nothing;
-- No storage policies: uploads and downloads go through the server (service role + signed URLs).

-- ---------------------------------------------------------------- explicit grants
-- (Some Supabase projects no longer grant API roles access to new tables automatically.)
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;          -- row-level security decides which rows
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function my_company(), my_company_approved(), is_staff() to anon, authenticated, service_role;
grant execute on function issue_invoice(uuid, uuid) to service_role;

-- Tell the Supabase API (PostgREST) to re-read the tables now, so the new columns work straight away.
notify pgrst, 'reload schema';
