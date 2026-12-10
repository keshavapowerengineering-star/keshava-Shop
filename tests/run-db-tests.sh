#!/bin/sh
# Runs the schema + seed + row-level-security checks on a throwaway local Postgres database.
# Usage: PGURL=postgres://postgres@localhost:5432 sh tests/run-db-tests.sh     (NEVER point this at the live Supabase database)
set -e
: "${PGURL:?Set PGURL to a local Postgres server, e.g. postgres://postgres@localhost:5432}"
cd "$(dirname "$0")/.."
psql "$PGURL/postgres" -v ON_ERROR_STOP=1 -q -c "drop database if exists kp_shop_test" -c "create database kp_shop_test"
for f in tests/supabase_stub.sql supabase/migrations/0001_init.sql supabase/migrations/0002_brands_list_prices.sql supabase/migrations/0003_catalogue_numbers.sql supabase/migrations/0004_product_images.sql supabase/migrations/0005_rate_limits_and_errors.sql supabase/migrations/0006_catalogue_structure.sql supabase/migrations/0007_offers.sql supabase/seed.sql supabase/data/polycab_2026_12.sql supabase/data/combined_2026_12_part*.sql tests/rls_test.sql tests/guard_test.sql; do
  psql "$PGURL/kp_shop_test" -v ON_ERROR_STOP=1 -q -f "$f" > /dev/null
done
echo "Database tests passed."
