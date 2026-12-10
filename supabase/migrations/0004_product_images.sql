-- Product photos. Run after 0003_catalogue_numbers.sql (SQL editor). Safe to run more than once.
-- Only use photos you own or that a brand has allowed you to use (dealer agreement); credit them in image_credit.

alter table products add column if not exists image_path text not null default '';    -- path in the "product-images" bucket; '' = show the line drawing
alter table products add column if not exists image_credit text not null default '';  -- e.g. "Photo: Siemens" (shown under the photo)

-- Public bucket: anyone can view a photo by its URL. Uploads go through the server (service role) only,
-- so there are no storage policies.
insert into storage.buckets (id, name, public, file_size_limit)
values ('product-images', 'product-images', true, 2097152)
on conflict (id) do update set public = true, file_size_limit = 2097152;

-- Tell the Supabase API (PostgREST) to re-read the tables now, so the new columns work straight away.
notify pgrst, 'reload schema';
