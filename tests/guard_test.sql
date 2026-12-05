-- take_rate(): allows p_max requests per window per key, then refuses; other keys are separate. tidy_logs() runs.
do $$
declare i int; ok boolean;
begin
  for i in 1..3 loop
    if not take_rate('t:1.2.3.4', 3, 60) then raise exception 'request % should be allowed', i; end if;
  end loop;
  if take_rate('t:1.2.3.4', 3, 60) then raise exception 'fourth request should be refused'; end if;
  if not take_rate('t:5.6.7.8', 3, 60) then raise exception 'another IP should be allowed'; end if;
  update rate_hits set at = now() - interval '2 minutes' where key = 't:1.2.3.4';
  if not take_rate('t:1.2.3.4', 3, 60) then raise exception 'allowed again after the window'; end if;
  update rate_hits set at = now() - interval '3 days';
  insert into error_log (path, kind, message) values ('/x', 'render', 'boom');
  perform tidy_logs();
  if exists (select 1 from rate_hits) then raise exception 'old rate rows should be gone'; end if;
  if not exists (select 1 from error_log) then raise exception 'recent errors should stay'; end if;
end $$;
-- browser roles cannot use them
set role anon;
do $$ begin
  perform take_rate('x', 1, 1); raise exception 'anon must not call take_rate';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform count(*) from error_log;
  if (select count(*) from error_log) > 0 then raise exception 'anon must not read error_log'; end if;
exception when insufficient_privilege then null; end $$;
reset role;
delete from rate_hits; delete from error_log;
-- stale_boq_files(): old files not attached to a quote request; never the ones that were sent
insert into storage.objects (bucket_id, name, created_at) values
  ('boq', '2026-12/aaaaaaaa-0000-0000-0000-000000000001/old.pdf', now() - interval '2 days'),
  ('boq', '2026-12/aaaaaaaa-0000-0000-0000-000000000002/new.pdf', now()),
  ('boq', '2026-12/aaaaaaaa-0000-0000-0000-000000000003/sent.pdf', now() - interval '2 days');
insert into rfqs (name, phone, boq_path) values ('T', '9999999999', '2026-12/aaaaaaaa-0000-0000-0000-000000000003/sent.pdf');
do $$ begin
  if (select array_agg(x) from stale_boq_files() x) <> array['2026-12/aaaaaaaa-0000-0000-0000-000000000001/old.pdf'] then
    raise exception 'stale_boq_files returned %', (select array_agg(x) from stale_boq_files() x);
  end if;
end $$;
delete from rfqs where name = 'T'; delete from storage.objects;
