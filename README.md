# shop.keshavapower.in — Keshava Industrial Supplies

B2B shop for Keshava Power and Engineering Pvt. Ltd., Cuttack. Next.js app hosted on **AWS Amplify** (`amplify.yml`;
the Netlify set-up in `netlify.toml` still works as an alternative), data in Supabase (Postgres + login + file storage),
payments through Cashfree (**test mode until the owner switches to live**).

Step-by-step AWS guide: the "Deploying the Keshava shop on AWS Amplify" doc (shared separately).

The main site **keshavapower.in stays in its own repo** (`keshava-website`) and is not changed by this project.
Until you move the `shop.keshavapower.in` domain to this app (step 6 below), the old static shop stays live.

## What it does

| For customers | For Keshava staff (`/admin`) |
|---|---|
| Browse 195 product lines in 10 categories and 47 sub-categories, with about 17,900 priced catalogue numbers (ABB, Siemens, Legrand, Bonfiglioli, Polycab, Finolex); products without a price are hidden. Old addresses (`/switchgear`, `/p/mccb`, …) redirect | Approve company accounts after checking the GSTIN |
| Quote list + RFQ form with BOQ upload (8 MB) and WhatsApp, open to anyone | Set prices per company, per product and per rating / size; copy a price list with a ± % |
| Business account: company, GSTIN, several users per company (owner invites colleagues) | Answer RFQs: build a quote from catalogue lines or free text, send it to the customer's account, download a quotation PDF, WhatsApp the customer |
| Public list prices (with GST) and brands on every priced product; approved companies see their own account prices | Orders: status, delivery update, mark bank-transfer / credit payments paid |
| Cart, checkout (delivery address, PO number), pay online (UPI / card / netbanking), bank transfer, or on credit if allowed | Issue the GST invoice (gap-free numbers per financial year: `KIS/2026-27/0001`), record IRN if e-invoicing applies |
| Accept a quote and order it in one step | Add / edit / hide products, HSN, GST rate, sizes, picture |
| Order history, re-order at today's prices, download GST invoice PDF | Dashboard of what needs doing today |

Every catalogue number / size has a 16-character **Keshava item ID** (`KIS-ABCP-6QBZ3LW`, see `lib/item-id.ts`), shown next to its price
and searchable. Brand names are shown on every product; the ABB, Siemens and Polycab images (used with the dealers'
permission, `lib/brand-images.ts`) stand in on listings without a photo. No reviews are shown. List prices are public and
come with the page; account prices are added per customer after login.

## Cost

Supabase free tier to start (move to Pro before going live: see the note below). Hosting: AWS Amplify, billed by AWS
for use; Netlify's free tier also works. Cashfree: no setup or annual fee. Its new-merchant offer
(checked Dec 2026) waives the platform fee on the first ₹20 lakh until 31 Mar 2027, then 1.95% + GST per online payment.
Bank transfers and credit orders cost nothing.
Note: a free Supabase project **pauses after 7 days without any visits**. If that happens, the catalogue pages keep
working from the bundled copy, but logins and orders need the project resumed from the Supabase dashboard (or move to the paid plan).

## Setting it up (one time, about an hour)

### 1. Supabase
1. Create a project at supabase.com (region: Mumbai).
2. Load everything with one command on your computer: `npm install`, then `npm run load:all`. It asks once for the
   database connection string (Connect → Session pooler, with your database password), runs the set-up files
   `supabase/migrations/0001` … `0006` that the database is missing, the catalogue (`supabase/seed.sql`) and every price
   list, and reports what is there. Safe to run again. (By hand: run those files in the SQL editor in that order, then
   `supabase/data/polycab_2026_12.sql` and `combined_2026_12_part01` … `part06.sql`.) `npm run check:db` checks the data any time.
3. Authentication → URL configuration: Site URL `https://shop.keshavapower.in`; add redirect URL `https://shop.keshavapower.in/auth/callback`
   (and your test address while testing, e.g. `https://main.xxxx.amplifyapp.com/auth/callback`).
4. Authentication → Email: keep “Confirm email” on. For more than a few sign-ups a day, set up custom SMTP (the built-in sender is rate-limited).
5. Project settings → API: copy the URL, the `anon` key and the `service_role` key.

### 2. Hosting: AWS Amplify (a **new** app, separate from keshavapower.in)
Follow the AWS Amplify guide. In short: Amplify → Create new app → GitHub → `keshavapowerengineering-star/keshava-Shop`,
branch `main`; build settings come from `amplify.yml`, which writes the server settings into `.env.production` at build
time. The nightly tidy-up runs from Supabase Cron calling `/api/cron/tidy` with `CRON_SECRET`.

Netlify (alternative): Add new site → Import from GitHub, build settings from `netlify.toml`; the tidy-up is
`netlify/functions/nightly-tidy.mjs`.

Either way:
1. Environment variables: everything in `.env.example`
   (`NEXT_PUBLIC_SITE_URL`, the three Supabase values, `SITE_EMAIL`, the Cashfree **test** keys with `CASHFREE_ENV=sandbox`).
   Optional: `BANK_DETAILS` (shown to bank-transfer customers, line breaks allowed), `RESEND_API_KEY` + `ALERT_EMAIL_TO` for email alerts on new RFQs, companies and orders.
2. Deploy. Test on the host's own address first (`*.amplifyapp.com` or `*.netlify.app`; set `NEXT_PUBLIC_SITE_URL` to it while testing).

### 3. Cashfree (test mode)
1. Sign up at cashfree.com → Payment Gateway. The **Sandbox / Test** environment works before KYC.
2. Developers → API keys (Test): put the App ID in `CASHFREE_CLIENT_ID` and the secret in `CASHFREE_CLIENT_SECRET`.
3. Developers → Webhooks (Test): add `https://shop.keshavapower.in/api/cashfree/webhook` (payment events).
4. Whitelist the shop domain if Cashfree asks (Developers → Whitelisting).

### 4. Make yourself admin
Sign up on the shop with your own email, then in the Supabase SQL editor:
```sql
update profiles set is_staff = true where email = 'you@example.com';
```
After that, staff can give other users admin access from Admin → Customers → (company) → Users.

### 5. Load prices and brands
- **Polycab price list (ready):** SQL editor → run `supabase/data/polycab_2026_12.sql`. It loads 746 Polycab prices
  (lists no. 8 w.e.f. 1 Dec 2026 and no. 6 w.e.f. 24 Oct 2026) onto 21 cable products, adds 14 new cable products and two
  sub-categories (data & CCTV cables; submersible, welding & service cables). Prices are treated as before GST.
  Shop prices are the list less Keshava's discount (44% house wire; 54% flexible, control, instrumentation, screened
  and BMS; 40% armoured LT/HT and data/special cables), with the list price shown struck through. Change a discount
  any time in Admin → List prices → “Discount off list”. The same
  prices are in `data/polycab_2026_12.csv` for checking. For a new Polycab list, update the figures in
  `scripts/pricelists/polycab_2026_12.py`, run it, and run the new SQL.
- **ABB, Siemens, Legrand, Bonfiglioli and Finolex (ready):** about 20,750 items from the combined price list
  (`data/pricelists/combined_price_list_all_brands.csv`). Run migration `0003_catalogue_numbers.sql` first, then either
  `npm run load:prices` on your computer (uses `.env.local`; the easy way) or run the six files
  `supabase/data/combined_2026_12_part01.sql` … `part06.sql` in the SQL editor, in order.
  ABB, Siemens, Legrand and Bonfiglioli items become 94 product lines (for example “Siemens SENTRON 3VA MCCBs”), each with
  its catalogue numbers, descriptions and standard packs in a searchable table on the product page; searching a catalogue
  number opens the right line. Finolex goes into the existing cable products next to Polycab, plus two new products
  (FR industrial flexible, solar cable). Prices are before GST; Legrand's MRP (which includes GST) is divided by 1.18.
  Rows without a price, and catalogue numbers listed twice with different prices, show “Price on request”.
  Shop price = list price until you set a discount: Admin → List prices → “Discount off list”, per brand (or set `DISCOUNT`
  in `scripts/pricelists/combined_2026_12.py` and load again). What was left out, and why, is in
  `data/combined_2026_12_report.txt`; every item with its price is in `data/combined_2026_12.csv`.
- **List prices** (everyone sees them, shown with GST added): Admin → List prices. Brand catalogue lines are edited one at a
  time (“Show prices of”). Fill the grid, or open
  `data/price-list-template.csv` in Excel (every product code and size), fill `brand`, `price_before_gst` and optional `mrp`,
  then paste the rows into “Import from Excel / CSV”. A row can be repeated for each brand. New sizes and brands are added automatically.
  Products without a price keep showing “Price on request”.
- **Account prices** for a company: Admin → Customers → (company) → Prices. Same grid and import, plus “copy from list prices ± %”.
- **Photos** (run migration `0004_product_images.sql` first): only photos you took, or that the brand allows you to use
  (dealer agreement). One at a time: Admin → Products → (product) → Photo, with a credit line such as “Photo: Siemens”.
  Many at once: name each file after the product code (`data/photo-checklist.csv` lists every code and file name),
  put them in a folder and run `npm run load:images -- <folder> --allowed`. Products without a photo keep their line drawing.
- **Brands**: Admin → Products → (product) → Brands, one per line. Shown on cards and product pages, with a Brand filter.
  Brand images and logos live in `public/brands/` and `lib/brand-images.ts`: add one only with the maker's permission.
- Anyone logged in with a company (approved or awaiting approval) can buy at list prices; approved companies get their account prices and credit terms.

### 6. Check the HSN codes
Every product has a **suggested** HSN code (`scripts/export_catalog.py`) and 18% GST. Have your CA confirm them in
Admin → Products before issuing real invoices. The invoice button refuses lines without an HSN.

### 7. Go live on shop.keshavapower.in
1. On the **old** Netlify site (keshavapower.in): Domain management → remove the `shop.keshavapower.in` alias.
2. On the **new** app: Amplify → Hosting → Custom domains (or Netlify → Domain management) → add `shop.keshavapower.in`,
   and point its DNS record where the host tells you.
3. Set `NEXT_PUBLIC_SITE_URL=https://shop.keshavapower.in` and redeploy.
   Product and category URLs are unchanged, and saved quote lists in visitors' browsers carry over.
   The links from keshavapower.in to the shop keep working.

### 8. Live payments (owner only)
When Cashfree KYC is approved: switch Cashfree to Production, then in the host's environment variables set `CASHFREE_ENV=production` and enter the **production**
App ID and secret yourself, add the production webhook, and redeploy. The admin header shows “Cashfree: TEST mode” or “LIVE”.

### Catalogue structure (December 2026)
10 categories and 47 sub-categories, organised by what a buyer looks for: Circuit breakers & protection, Motor control &
automation, Cables & wires, Cable accessories & management, Switches, sockets & door entry, Metering & power quality,
Industrial lighting, Motors, gearboxes & pumps, Fire-fighting, and Earthing, safety & tools. Each sub-category lists the
any-brand product first, then the ABB, Legrand and Siemens ranges, then accessories. The structure lives in
`scripts/taxonomy.py`; after changing it run `python3 -I scripts/make_structure_sql.py` and the generators. A database
loaded earlier moves over with `supabase/migrations/0006_catalogue_structure.sql`, then `npm run load:prices` once.
Product addresses (/p/…) are unchanged; old category links (/switchgear, ?sub=mcb-db and so on) redirect.

### Supabase on your own computer (free, works offline)
Needs Docker Desktop running. In the project folder: `npx supabase start` (the first start downloads about 2 GB). It
builds the whole database from `supabase/migrations`, then loads the products and every price list (`supabase/config.jsonc`
lists the seed files). It prints the API URL and keys: put them in `.env.local`, with `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.
Supabase Studio (tables, SQL editor) is at http://127.0.0.1:54323, and emails the shop sends land at http://127.0.0.1:54324.
Stop with `npx supabase stop`; `npx supabase db reset` starts the data again from scratch.

### Safety and upkeep (Phase 1)
- **Bot check:** Cloudflare dashboard → Turnstile → add `shop.keshavapower.in`; put the two keys in the host's environment variables as
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. Without them the check is off; per-connection limits apply
  either way (quote requests 10/hour, uploads 20/hour, sign-ups and password resets 5/hour, logins 20 per 15 minutes).
- **Admin → Health:** setup status (database size, migrations, Cashfree mode, email alerts, bot check) and recent server
  errors. With email alerts on, staff get an email for the first error in any 30 minutes.
- **Admin → Export:** orders, order lines, invoices, customers, quote requests and list prices as CSV. Download weekly
  until Supabase daily backups (Pro) are on.
- **Nightly tidy-up** (02:30 IST; AWS: Supabase Cron → `/api/cron/tidy`; Netlify: `netlify/functions/nightly-tidy.mjs`):
  deletes BOQ files that were uploaded but never sent, and old log rows.
- **Backup catalogue:** after loading products or prices, run `npm run backup:catalog` and commit
  `data/catalog-backup.json`; the shop shows it if the database cannot be reached.
- **Checks on GitHub** (`.github/workflows/check.yml`): typecheck, unit tests, database tests, build and browser smoke
  tests on every push. Locally: `npm run build && npm run test:e2e`.

## Test checklist (on the test address, Cashfree sandbox)
1. Sign up as a buyer → confirm email → add company with a GSTIN (try a wrong check digit: it must be refused).
2. As admin: approve the company, give it prices for a few products (one “any size”, one per size).
3. As buyer: product page shows the price; anonymous browser shows “Price on request”. Add to cart, change quantity, checkout to an Odisha address (CGST + SGST) and to another state (IGST).
4. Pay online with Cashfree's sandbox test UPI / card details (cashfree.com/docs → Test data). The order turns Paid; check the webhook also arrives.
5. Place a bank-transfer order; as admin mark it paid, set Confirmed → Dispatched with a delivery note; issue the invoice; download it as buyer.
6. Re-order a past order. Invite a colleague; log in as them; they see the same orders and prices.
7. Send an RFQ with an 8 MB PDF while logged out; as admin open the BOQ, build a quote, download the PDF. Send another RFQ logged in; send the quote to the account; accept it as the buyer.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the shop on your computer at http://localhost:3000 |
| `npm run load:all` | Brings the database fully up to date: set-up files, catalogue, every price list |
| `npm run check:db` | Checks all the data in the database (read-only) and lists what to fix |
| `npm run check:pay` | Checks the Cashfree keys in `.env.local`; in test mode opens one ₹1 test order (never charged) |
| `npm run load:prices` | Loads the brand price lists only (needs set-up files 0003 to 0006) |
| `npm run load:images -- <folder> --allowed` | Uploads product photos named after product codes |
| `npm run backup:catalog` | Refreshes `data/catalog-backup.json`, shown if the database is down |
| `npm run setup` | Guided first-time set-up on a new computer |
| `npm test`, `npm run test:e2e` | Unit tests; browser tests (after `npm run build`) |

## Developing
```sh
npm install
cp .env.example .env.local      # fill in a Supabase test project
npm run dev                     # http://localhost:3000
npm test                        # GST, GSTIN, invoice/quotation PDF, Cashfree signature
PGURL=postgres://postgres@localhost:5432 sh tests/run-db-tests.sh   # schema + row-level security, on a LOCAL throwaway Postgres
```
Without Supabase settings the catalogue still renders from `data/catalog.json` (logins and ordering are off).

### Updating the catalogue from the old site
`python3 -I scripts/export_catalog.py ../keshava-website` re-exports `data/catalog.json` and `supabase/seed.sql`
from `shopgen.py`. Re-running the seed updates names and specs but keeps prices and admin changes to HSN, GST and visibility.
From now on, the admin area is the place to edit products.

## How it is built
- `app/` Next.js pages. Catalogue pages are static and refreshed every 5 minutes. Public prices come with the page
  (`pagePrices` in `lib/pricing.ts`); the browser then asks `/api/prices` only for what depends on the buyer.
  `lib/shop.ts` hides products without a price.
- Look: one stylesheet, `public/css/store.css` ("Clean modern": Plus Jakarta Sans, white with teal-blue, rounded cards,
  full-width layout; shop, account, cart and admin pages). Colours and sizes are set at the top. The font files are in
  `public/fonts/` (SIL Open Font Licence).
- Pictures: the 3D tile drawings on the home page come from `scripts/tile_art.py` (with `scripts/cable_art.py`), which
  writes `lib/tile-art.ts`; edit the script and run it again. Brand images: `public/brands/`.
- Keshava item IDs: `lib/item-id.ts` (and the same rule in `scripts/item_id.py`, for spreadsheets).
- `lib/gst.ts` GSTIN check digit, CGST/SGST vs IGST by place of supply (delivery state), paise rounding. `lib/invoice-pdf.ts` invoice and quotation PDFs.
- `lib/cashfree.ts` Cashfree PG API (orders, status, webhook signature). Payment status is always re-read from Cashfree; the browser and webhook body are not trusted.
- `supabase/migrations/0001_init.sql` tables, row-level security (browser can only read its own company's data; all writes go through the server), invoice numbering.
- Security: no secrets in the repo; service-role key and Cashfree secret are server-only environment variables.

## Not done yet / for later
- Accounting link (Tally or Zoho Books): orders and invoices are in the database, ready for a CSV / Zoho sync when you choose.
- E-invoice IRN generation is manual (field provided). E-way bills are made outside the shop.
- Emails to customers (order confirmed, quote sent) need an email provider; staff alerts are already supported via Resend.
- Terms of sale page is a draft for your lawyer.

## Offers page (December 2026)

`/offers` (linked in the header) shows:
- **Your offers**, added in **Admin → Offers**: title, short line, badge, link to a shop page, colour, optional banner
  picture (only one you own or the brand allows), start and end dates. They also show on the home page if ticked, and
  disappear by themselves after the end date. Only offer what you really give: customers see the text as written.
- **Savings worked out from the price lists**: the biggest discount off each brand's list price, per product line and
  per brand, rounded down. A brand sold at its list price shows no saving; set a discount in Admin → List prices and
  it appears.
Needs migration `0007_offers.sql` (included in `npm run load:all`).

## Products without a price are hidden (December 2026)

The shop shows only products that have at least one public list price (`lib/shop.ts`). Products without one
stay in the database and in Admin; give one a price in Admin → Prices and it appears within five minutes,
with its sub-category and category. If no prices are loaded at all, the shop shows every product rather
than an empty page.
