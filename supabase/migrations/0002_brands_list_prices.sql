-- Brands per product, public list prices, and brand on prices / cart / order / quote lines.
-- Run after 0001_init.sql (SQL editor). Safe to run once.

alter table products add column if not exists brands jsonb not null default '[]';   -- ["Polycab","Finolex"]; text only, no logos

-- Public list price: what every visitor sees. option '' = any size, brand '' = any brand. Before GST.
create table if not exists list_prices (
  id          uuid primary key default gen_random_uuid(),
  product_id  text not null references products(id) on delete cascade on update cascade,
  option      text not null default '',
  brand       text not null default '',
  price       numeric(12,2) not null check (price > 0),
  mrp         numeric(12,2) check (mrp is null or mrp >= price),   -- optional; shown struck through
  updated_at  timestamptz not null default now(),
  unique (product_id, option, brand)
);
create trigger t_list_prices before update on list_prices for each row execute function touch();
alter table list_prices enable row level security;
create policy "list prices: everyone reads" on list_prices for select using (true);
grant select on list_prices to anon, authenticated;
grant all on list_prices to service_role;

-- brand on account prices, cart, order and quote lines ('' = not brand-specific)
alter table customer_prices add column if not exists brand text not null default '';
alter table customer_prices drop constraint if exists customer_prices_company_id_product_id_option_key;
alter table customer_prices add constraint customer_prices_company_product_option_brand_key unique (company_id, product_id, option, brand);

alter table cart_items add column if not exists brand text not null default '';
alter table cart_items drop constraint if exists cart_items_user_id_product_id_option_key;
alter table cart_items add constraint cart_items_user_product_option_brand_key unique (user_id, product_id, option, brand);

alter table order_items add column if not exists brand text not null default '';
alter table quote_items add column if not exists brand text not null default '';

-- Tell the Supabase API (PostgREST) to re-read the tables now, so the new columns work straight away.
notify pgrst, 'reload schema';
