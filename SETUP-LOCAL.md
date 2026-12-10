# Run the Keshava shop on your Mac

Two ways to give the shop a database. Choose one.

| | A. Online Supabase (recommended) | B. Supabase on this Mac |
| --- | --- | --- |
| Needs | A free supabase.com project, internet | Docker Desktop, about 2 GB of disk |
| Database setup | Paste 8 SQL files into the SQL editor once | Automatic |
| Later | The same project can serve the live shop | Only for testing on this Mac |

## 1. Once: Node

In Terminal: `node -v`. You need v20 or newer (v22 is best). If not: `brew install node@22`, then open a new Terminal window.

## 2. Open the project

Unzip `keshava-shop.zip` (for example onto the Desktop), then in Terminal:

```
cd ~/Desktop/keshava-shop
npm install
```

## 3A. Online Supabase: the database, once

supabase.com → your project → **SQL Editor** → New query. For each file below, open it in TextEdit, copy all, paste, **Run**,
and wait for "Success". In this order (skip the ones you have already run; running one again does no harm):

1. `supabase/migrations/0001_init.sql`
2. `supabase/migrations/0002_brands_list_prices.sql`
3. `supabase/migrations/0003_catalogue_numbers.sql`
4. `supabase/migrations/0004_product_images.sql`
5. `supabase/migrations/0005_rate_limits_and_errors.sql`
6. `supabase/migrations/0006_catalogue_structure.sql`
7. `supabase/migrations/0007_offers.sql`
8. `supabase/seed.sql`
9. `supabase/data/polycab_2026_12.sql`

Then **Authentication → URL Configuration**: Site URL `http://localhost:3000`, and add `http://localhost:3000/**` to
Redirect URLs. **Authentication → Sign In / Providers → Email**: turn **Confirm email** off while testing.

## 3B. Supabase on this Mac (instead of 3A)

Install Docker Desktop (`brew install --cask docker`, or docker.com → Docker Desktop → Mac with Apple chip), open it
(`open -a Docker`) and wait until the whale icon says it is running. Then, in the project folder:

```
npx supabase start
```

The first start downloads about 2 GB. It builds every table and loads every product and price list by itself.

## 4. Connect the shop

```
npm run setup
```

Choose **1** for online Supabase (it asks for the Project URL, publishable key and secret key from
Project Settings → API) or **2** for Supabase on this Mac (it reads the keys itself). It writes `.env.local`, checks the
database and lists anything still to do. With online Supabase the last item is usually `npm run load:prices`
(the ABB, Siemens, Legrand, Bonfiglioli and Finolex lists, about a minute). Run `npm run setup` again until it says **All set**.

## 5. Start

```
npm run dev
```

Open http://localhost:3000. Keep the Terminal window open; Ctrl + C stops the shop.

## 6. Make yourself staff

Sign up on the shop with your email. Then, in the SQL editor (online: supabase.com; on this Mac: http://127.0.0.1:54323),
run with your email:

```sql
update profiles set is_staff = true
where id = (select id from auth.users where email = 'you@example.com');
```

Refresh, then open http://localhost:3000/admin/health. Green or amber is fine; amber on payments, email and bot check is
expected until those are set up.

## If something goes wrong

| What you see | Fix |
| --- | --- |
| `docker: command not found` | Docker Desktop is not installed or not opened: step 3B, or use 3A |
| `npm run setup` says a migration is missing | Run that file in the SQL editor (step 3A), then `npm run setup` again |
| Prices show "Price on request" everywhere | `npm run load:prices` (online) or `npx supabase db reset` (on this Mac) |
| Sign-up email never arrives | Online: turn Confirm email off (3A). On this Mac: emails are at http://127.0.0.1:54324 |
| Anything else | Copy the error text (never your keys) and send it to Claude |

## Check all the data in the database

```
npm run check:db
```

Read-only: it changes nothing. It checks the tables, categories, products, prices, customers, orders,
storage and the errors the shop logged in the last 7 days, then lists what to fix.

## The quick way: one command loads everything

```
npm install
npm run load:all
```

It asks once for your Supabase database connection string (Supabase → Connect → Session pooler, with your
database password in place of `[YOUR-PASSWORD]`), runs the set-up files the database is missing, loads the
catalogue and every brand price list, and prints what is there. Safe to run again at any time.
