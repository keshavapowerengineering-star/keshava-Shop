-- Catalogue numbers: products whose options are brand catalogue numbers (ABB, Siemens, Legrand, Bonfiglioli lines).
-- Run after 0002_brands_list_prices.sql (SQL editor). Safe to run more than once.

-- For each option of such a product: {"<catalogue no.>": {"d": "description", "k": "standard pack", "n": "note"}}.
-- Empty for ordinary products, whose options are plain sizes or ratings.
-- (Price look-ups by product already use the unique indexes on list_prices and customer_prices.)
alter table products add column if not exists option_info jsonb not null default '{}';

-- Admin "List prices" page: the brands that have list prices and how many products are priced, without reading
-- every price row. Server only (service role).
create or replace function list_price_summary() returns json language sql stable as $$
  select json_build_object(
    'brands', (select coalesce(json_agg(b order by b), '[]'::json) from (select distinct brand b from list_prices) x),
    'priced', (select count(distinct product_id) from list_prices));
$$;
revoke execute on function list_price_summary() from public, anon, authenticated;
grant execute on function list_price_summary() to service_role;

-- Tell the Supabase API (PostgREST) to re-read the tables now, so the new columns work straight away.
notify pgrst, 'reload schema';
