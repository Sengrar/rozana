-- 0003_products.sql
-- Each shop's products (माल): name in Hindi and/or English, the unit it is
-- sold in, and on/off. Rates come later, in the price lists migration.
--
-- Who can do what (row-level security):
--   read:         the shop's owner, staff and delivery boys; super admin
--   add, change:  the shop's owner and staff; super admin (to help)
--   delete:       nobody. A product that is no longer sold is switched off,
--                 so past orders can keep pointing at it.
--   customers:    nothing yet; the storefront step adds what they may see.
-- Changing a product can never move it to another shop: only the columns
-- listed in the grant below can be updated.
--
-- New type and table only: no change to the tables or policies of 0001 and
-- 0002. Run the whole file once. It either applies completely or not at all.

begin;

-- ---------- Types ----------
create type public.product_unit as enum
  ('piece', 'packet', 'dozen', 'kg', 'litre', 'crate', 'tray', 'can', 'box', 'bag');

-- ---------- Table ----------
create table public.products (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  name_hi    text check (char_length(name_hi) between 1 and 80),
  name_en    text check (char_length(name_en) between 1 and 80),
  unit       public.product_unit not null,
  is_active  boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A product needs a name in at least one language.
  check (name_hi is not null or name_en is not null)
);

-- The same name in the same unit twice in one shop is a mistake. The same
-- name in another unit is fine (milk by the packet and by the crate).
-- Capital and small letters count as the same.
create unique index products_tenant_name_hi_unit_key
  on public.products (tenant_id, lower(name_hi), unit) where name_hi is not null;
create unique index products_tenant_name_en_unit_key
  on public.products (tenant_id, lower(name_en), unit) where name_en is not null;
create index products_tenant_id_idx on public.products (tenant_id);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ---------- Row-level security ----------
-- "(select ...)" makes Postgres ask "is this a super admin?" once per query
-- instead of once per row.
alter table public.products enable row level security;

create policy products_read on public.products
  for select to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff', 'delivery']::public.member_role[])
  );

create policy products_insert on public.products
  for insert to authenticated
  with check (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  );

create policy products_update on public.products
  for update to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  )
  with check (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  );

-- ---------- Grants ----------
-- Start from nothing (some projects grant new tables automatically), then
-- allow exactly what the app needs. No delete for anyone; no access at all
-- for visitors who are not logged in.
revoke all on public.products from anon, authenticated;
grant select, insert on public.products to authenticated;
grant update (name_hi, name_en, unit, is_active, sort_order)
  on public.products to authenticated;
-- The secret key (npm test, never the app) keeps full access.
grant all on public.products to service_role;

commit;
