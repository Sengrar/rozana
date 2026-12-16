-- 0004_customers_and_rates.sql
-- Each shop's customers (ग्राहक) and its rate lists (रेट लिस्ट): what every
-- product costs a wholesale customer and a retail customer.
--
-- Who can do what (row-level security):
--   read, add, change:    the shop's owner and staff; super admin (to help)
--   delete:               nobody. A customer who stops buying is switched off,
--                         so the khata stays complete. A rate is emptied.
--   delivery, customers:  nothing yet. The delivery screen and the storefront
--                         will add only what those people need to see.
-- Nothing can point at another shop: a customer's rate list, and a rate's list
-- and product, must all belong to the same shop.
--
-- Plans: every shop has one rate list, used for all its customers. A second
-- one, so that wholesale and retail differ, needs "price_lists" in the plan's
-- features (plans table). A list that exists stays after a change of plan.
--
-- New types, tables and functions only: no change to the tables or policies
-- of 0001 to 0003. Run the whole file once. It either applies completely or
-- not at all.

begin;

-- ---------- Types ----------
create type public.customer_type as enum ('retailer', 'household');
create type public.price_list_kind as enum ('wholesale', 'retail');

-- ---------- Plan features ----------
-- Does the shop's plan include a feature? Read from the plans table, never
-- hard-coded. Answers only for the shop's own people and super admin.
create function public.tenant_has_feature(p_tenant uuid, p_feature text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.subscriptions s
    join public.plans p on p.id = s.plan_id
    where s.tenant_id = p_tenant
      and p.features -> p_feature = 'true'::jsonb
      and (public.is_platform_admin() or public.is_tenant_member(p_tenant))
  );
$$;

-- ---------- Tables ----------
-- "unique (tenant_id, id)" lets other tables point at a row together with its
-- shop, which is what keeps shops apart. It is also the index for "everything
-- that belongs to this shop".
create table public.price_lists (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  kind       public.price_list_kind not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, kind),
  unique (tenant_id, id)
);

create table public.price_list_items (
  tenant_id     uuid not null,
  price_list_id uuid not null,
  product_id    uuid not null references public.products (id) on delete cascade,
  -- For one unit of the product. Empty: no rate in this list.
  rate_paise    integer check (rate_paise between 1 and 100000000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (price_list_id, product_id),
  foreign key (tenant_id, price_list_id)
    references public.price_lists (tenant_id, id) on delete cascade
);
create index price_list_items_product_id_idx
  on public.price_list_items (product_id);

create table public.customers (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  -- Indian mobile number, 10 digits without +91. Empty if not known.
  phone         text check (phone ~ '^[6-9][0-9]{9}$'),
  address       text check (char_length(address) between 1 and 200),
  type          public.customer_type not null,
  price_list_id uuid not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, price_list_id)
    references public.price_lists (tenant_id, id)
);

-- One number, one customer: two entries for one person would split the khata.
create unique index customers_tenant_phone_key
  on public.customers (tenant_id, phone) where phone is not null;
-- Without a number, the name and address must tell two customers apart. This
-- also stops a second copy when Save is tapped twice on a slow connection.
create unique index customers_tenant_name_address_key
  on public.customers (tenant_id, lower(name), lower(coalesce(address, '')))
  where phone is null;

create trigger price_list_items_set_updated_at
  before update on public.price_list_items
  for each row execute function public.set_updated_at();
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------- Row-level security ----------
alter table public.price_lists      enable row level security;
alter table public.price_list_items enable row level security;
alter table public.customers        enable row level security;

create policy price_lists_read on public.price_lists
  for select to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  );

create policy price_lists_insert on public.price_lists
  for insert to authenticated
  with check (
    (
      (select public.is_platform_admin())
      or public.has_tenant_role(
           tenant_id,
           array['merchant_admin', 'merchant_staff']::public.member_role[])
    )
    and (
      kind = 'wholesale'
      or public.tenant_has_feature(tenant_id, 'price_lists')
    )
  );

create policy price_list_items_read on public.price_list_items
  for select to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  );

create policy price_list_items_insert on public.price_list_items
  for insert to authenticated
  with check (
    (
      (select public.is_platform_admin())
      or public.has_tenant_role(
           tenant_id,
           array['merchant_admin', 'merchant_staff']::public.member_role[])
    )
    and exists (
      select 1 from public.products p
      where p.id = price_list_items.product_id
        and p.tenant_id = price_list_items.tenant_id
    )
  );

create policy price_list_items_update on public.price_list_items
  for update to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  )
  with check (
    (
      (select public.is_platform_admin())
      or public.has_tenant_role(
           tenant_id,
           array['merchant_admin', 'merchant_staff']::public.member_role[])
    )
    and exists (
      select 1 from public.products p
      where p.id = price_list_items.product_id
        and p.tenant_id = price_list_items.tenant_id
    )
  );

create policy customers_read on public.customers
  for select to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  );

create policy customers_insert on public.customers
  for insert to authenticated
  with check (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id,
         array['merchant_admin', 'merchant_staff']::public.member_role[])
  );

create policy customers_update on public.customers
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

-- ---------- A shop's rate lists ----------
-- Returns them, wholesale first. The first call creates them, and a call after
-- moving to a plan with separate rates adds the second one. Runs as the person
-- calling it, so the rules above decide who may.
create function public.ensure_price_lists(p_tenant uuid)
returns setof public.price_lists
language plpgsql set search_path = '' as $$
begin
  insert into public.price_lists (tenant_id, kind)
  select p_tenant, k.kind
  from unnest(enum_range(null::public.price_list_kind)) as k (kind)
  where k.kind = 'wholesale'
     or public.tenant_has_feature(p_tenant, 'price_lists')
  on conflict (tenant_id, kind) do nothing;

  return query
    select * from public.price_lists l
    where l.tenant_id = p_tenant
    order by l.kind;
end;
$$;

-- ---------- Grants ----------
-- Start from nothing (some projects grant new tables and functions
-- automatically), then allow exactly what the app needs. No delete for anyone;
-- no access at all for visitors who are not logged in.
revoke all on public.price_lists, public.price_list_items, public.customers
  from anon, authenticated;
grant select, insert on
  public.price_lists, public.price_list_items, public.customers
  to authenticated;
grant update (name, phone, address, type, price_list_id, is_active)
  on public.customers to authenticated;
-- Saving rates is "add, or change if it is there", and the API then writes the
-- other columns again as well. The rules above keep them within the shop.
grant update (tenant_id, price_list_id, product_id, rate_paise)
  on public.price_list_items to authenticated;
-- The secret key (npm test, never the app) keeps full access.
grant all on
  public.price_lists, public.price_list_items, public.customers
  to service_role;

revoke all on function public.tenant_has_feature(uuid, text) from public, anon;
revoke all on function public.ensure_price_lists(uuid) from public, anon;
grant execute on function public.tenant_has_feature(uuid, text) to authenticated;
grant execute on function public.ensure_price_lists(uuid) to authenticated;

commit;
