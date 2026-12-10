-- Rate limits for public forms, and a log of server errors for the admin Health page.
-- Run after 0004_product_images.sql (SQL editor). Safe to run more than once.

-- One row per counted request (quote request, BOQ upload, sign-up, password reset, login), kept two days.
create table if not exists rate_hits (
  key text not null,                  -- e.g. "rfq:203.0.113.7"
  at  timestamptz not null default now()
);
create index if not exists rate_hits_key_at on rate_hits (key, at);
alter table rate_hits enable row level security;     -- no policies: server (service role) only

-- true = allowed (and counted); false = more than p_max requests in the last p_seconds for this key
create or replace function take_rate(p_key text, p_max int, p_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  if (select count(*) from rate_hits where key = p_key and at > now() - make_interval(secs => p_seconds)) >= p_max then
    return false;
  end if;
  insert into rate_hits (key) values (p_key);
  return true;
end $$;
revoke execute on function take_rate(text, int, int) from public, anon, authenticated;
grant execute on function take_rate(text, int, int) to service_role;

-- Server errors (pages, API routes, server actions), newest first on Admin -> Health. Kept 60 days.
create table if not exists error_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  path    text not null default '',
  kind    text not null default '',     -- render | route | action | middleware
  message text not null default '',
  digest  text
);
create index if not exists error_log_at on error_log (at desc);
alter table error_log enable row level security;     -- no policies: server (service role) only

-- Nightly tidy-up (called by the scheduled function): old rate-limit rows and old error rows.
create or replace function tidy_logs() returns json language sql security definer set search_path = public as $$
  with a as (delete from rate_hits where at < now() - interval '2 days' returning 1),
       b as (delete from error_log where at < now() - interval '60 days' returning 1)
  select json_build_object('rate_hits', (select count(*) from a), 'errors', (select count(*) from b));
$$;
revoke execute on function tidy_logs() from public, anon, authenticated;
grant execute on function tidy_logs() to service_role;

-- BOQ files uploaded more than a day ago but never sent with a quote request (the visitor gave up).
-- The nightly function deletes them through the storage API.
create or replace function stale_boq_files() returns setof text language sql security definer stable set search_path = public, storage as $$
  select o.name from storage.objects o
  where o.bucket_id = 'boq' and o.created_at < now() - interval '1 day'
    and not exists (select 1 from rfqs r where r.boq_path = o.name)
  order by o.created_at limit 500;
$$;
revoke execute on function stale_boq_files() from public, anon, authenticated;
grant execute on function stale_boq_files() to service_role;

-- Admin -> Health: database size (the free plan allows 500 MB).
create or replace function db_size_bytes() returns bigint language sql security definer stable as $$ select pg_database_size(current_database()) $$;
revoke execute on function db_size_bytes() from public, anon, authenticated;
grant execute on function db_size_bytes() to service_role;

grant all on rate_hits, error_log to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Tell the Supabase API (PostgREST) to re-read the tables now, so the new columns work straight away.
notify pgrst, 'reload schema';
