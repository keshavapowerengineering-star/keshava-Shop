-- Run after stub + migration + seed. Fails (ON_ERROR_STOP) if any check is wrong.
insert into auth.users (id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x.in','{"full_name":"Buyer A"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x.in','{"full_name":"Buyer B"}'),
 ('00000000-0000-0000-0000-00000000000c','c@x.in','{}'),
 ('00000000-0000-0000-0000-00000000000f','staff@x.in','{}');
insert into companies (id,name,gstin,state_code,billing_address,city,pincode,status) values
 ('10000000-0000-0000-0000-00000000000a','Alpha Steel','21ABCDE1234F1Z5','21','Kalinganagar','Jajpur','755026','approved'),
 ('10000000-0000-0000-0000-00000000000b','Beta Ports','20ABCDE1234F1Z5','20','Main Rd','Ranchi','834001','pending');
update profiles set company_id='10000000-0000-0000-0000-00000000000a', role='owner' where id='00000000-0000-0000-0000-00000000000a';
update profiles set company_id='10000000-0000-0000-0000-00000000000b', role='owner' where id='00000000-0000-0000-0000-00000000000b';
update profiles set is_staff=true where id='00000000-0000-0000-0000-00000000000f';
insert into customer_prices (company_id,product_id,option,price) values
 ('10000000-0000-0000-0000-00000000000a','mccb','',5000),('10000000-0000-0000-0000-00000000000b','mccb','',4000);
update products set active=false where id='timer';

do $$ begin assert (select full_name from profiles where id='00000000-0000-0000-0000-00000000000a')='Buyer A', 'profile trigger'; end $$;

-- expected product counts (any number of products: base seed or with price-list products added)
create temp table expect as select count(*) filter (where active) as active_n, count(*) as all_n from products;
grant select on expect to anon, authenticated;

create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(u,''), false); end $$;

set role anon; select pg_temp.as_user(null);
do $$ begin
  assert (select count(*) from products) = (select active_n from expect), 'anon sees active products only';
  assert (select count(*) from customer_prices) = 0, 'anon sees no prices';
  assert (select count(*) from companies) = 0, 'anon sees no companies';
end $$;
reset role;

set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert (select count(*) from customer_prices) = 1, 'A sees own price';
  assert (select price from customer_prices) = 5000, 'A sees its own, not B''s';
  assert (select count(*) from companies) = 1, 'A sees own company only';
  assert (select count(*) from profiles) = 1, 'A sees own company members only';
end $$;
reset role;

set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin assert (select count(*) from customer_prices) = 0, 'pending company sees no prices'; end $$;
reset role;

set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin assert (select count(*) from customer_prices) + (select count(*) from companies) = 0, 'no company, nothing'; end $$;
reset role;

set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
do $$ begin
  assert (select count(*) from customer_prices) = 2, 'staff sees all prices';
  assert (select count(*) from products) = (select all_n from expect), 'staff sees inactive products';
end $$;
reset role;

-- writes are refused for browser roles
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  begin insert into customer_prices (company_id,product_id,price) values ('10000000-0000-0000-0000-00000000000a','acb',1);
        raise exception 'insert should fail';
  exception when insufficient_privilege then null; end;
  begin update companies set status='approved';    -- refused, or 0 rows under RLS
  exception when insufficient_privilege then null; end;
  begin update customer_prices set price=1;
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert (select status from companies where id='10000000-0000-0000-0000-00000000000b')='pending', 'company status unchanged';
  assert (select min(price) from customer_prices) = 4000, 'prices unchanged';
end $$;

-- orders + gap-free invoice numbering
insert into orders (id,company_id,payment_method,bill_to,ship_to,place_of_supply,subtotal,total) values
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','credit','{}','{}','21',100,118),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-00000000000a','credit','{}','{}','21',100,118),
 ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-00000000000b','credit','{}','{}','20',100,118);
select number from issue_invoice('20000000-0000-0000-0000-000000000001', null);
select number from issue_invoice('20000000-0000-0000-0000-000000000001', null);  -- same again, no new number
select number from issue_invoice('20000000-0000-0000-0000-000000000002', null);
do $$ begin
  assert (select count(*) from invoices) = 2, 'one invoice per order';
  assert (select max(number) from invoices) like 'KIS/20__-__/0002', 'sequential numbers';
end $$;
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from orders) = 1, 'B sees only own orders';
  assert (select count(*) from invoices) = 0, 'B cannot see A''s invoices';
end $$;
reset role;
set role authenticated;
do $$ begin
  begin perform issue_invoice('20000000-0000-0000-0000-000000000003', null); raise exception 'should fail';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- list prices are public; brand-specific account prices
insert into list_prices (product_id,option,brand,price,mrp) values ('mccb','','',6000,7500),('mccb','100 A 3P','BrandX',5800,null);
create temp table expect_lp as select id from list_prices; grant select on expect_lp to anon;
insert into customer_prices (company_id,product_id,option,brand,price) values ('10000000-0000-0000-0000-00000000000a','mccb','','BrandX',4900);
set role anon; select pg_temp.as_user(null);
do $$ begin
  assert (select count(*) from list_prices where product_id='mccb') = 2, 'anon reads list prices';
  assert (select count(*) from list_prices) = (select count(*) from expect_lp), 'anon reads every list price';
  begin insert into list_prices (product_id,price) values ('acb',1); raise exception 'insert should fail';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  begin insert into list_prices (product_id,option,brand,price,mrp) values ('acb','','',100,90); raise exception 'mrp below price should fail';
  exception when check_violation then null; end;
end $$;
select 'ALL RLS CHECKS PASSED' as result;
