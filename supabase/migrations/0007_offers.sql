-- Offers and banners, managed in Admin -> Offers. Run after 0006 (SQL editor, or npm run load:all). Safe to run more than once.
-- An offer is shown on /offers (and, if on_home, on the home page) while it is active and today is within its dates.

create table if not exists offers (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 90),
  subtitle    text not null default '' check (char_length(subtitle) <= 200),
  badge       text not null default '' check (char_length(badge) <= 40),       -- e.g. "Up to 40% off"
  link        text not null default '/offers' check (link ~ '^/'),             -- a page inside the shop
  cta         text not null default 'Shop now' check (char_length(cta) <= 30),
  theme       text not null default 'teal' check (theme in ('teal', 'green', 'blue', 'amber', 'red', 'dark')),
  image_path  text not null default '',                                         -- in the "product-images" bucket, under offers/
  starts_on   date,
  ends_on     date,
  on_home     boolean not null default true,
  active      boolean not null default true,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists offers_live on offers (active, sort);

-- Anyone may read the offers that are switched on; only the server (service role) changes them.
alter table offers enable row level security;
drop policy if exists offers_read on offers;
create policy offers_read on offers for select to anon, authenticated using (active);

-- Tell the Supabase API (PostgREST) to re-read the tables now, so the new table works straight away.
notify pgrst, 'reload schema';
