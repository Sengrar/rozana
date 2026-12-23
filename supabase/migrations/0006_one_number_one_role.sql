-- 0006_one_number_one_role.sql
-- In one shop, a mobile number belongs either to someone who works there
-- (owner, staff, delivery boy) or to a customer, never to both.
--
-- Why: a number is also what someone logs in with, and a login has one role
-- per shop. Until now each list only looked at itself.
--
-- Who counts:
--   people:     everyone who is switched on, or was invited and has not joined
--   customers:  everyone who is switched on
--   So a delivery boy who left can become a customer, and the other way round.
--   Switching the first one on again is then refused.
-- The same number may still be a customer in one shop and work in another.
--
-- Numbers that are on both lists already stay as they are. The next time either
-- of the two is saved, the app asks for another number.
--
-- New functions and two triggers, and one function of 0005 is replaced
-- (set_person_active, to ask this when someone is switched on). No change to
-- any table's columns or policies. Run the whole file once. It either applies
-- completely or not at all.

begin;

-- ---------- Someone who works here: is the number a customer's? ----------
create function public.check_person_number(p_tenant uuid, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_customer text;
begin
  -- One at a time per shop, so the same number cannot get onto both lists at
  -- the same moment.
  perform 1 from public.tenants where id = p_tenant for no key update;

  select c.name into v_customer
  from public.customers c
  where c.tenant_id = p_tenant and c.phone = p_phone and c.is_active;
  if found then
    -- Only people who may read the customers get here, so the name may be told.
    raise exception 'this number belongs to a customer of this shop'
      using errcode = 'RZ008', detail = v_customer;
  end if;
end;
$$;

create function public.people_number_rule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- sync_people() lists someone who has their place in the shop already.
  -- Refusing that would only hide them.
  if tg_op = 'INSERT' and new.user_id is not null then
    return null;
  end if;
  if new.user_id is null or exists (
    select 1 from public.memberships m
    where m.tenant_id = new.tenant_id
      and m.user_id = new.user_id
      and m.is_active
  ) then
    perform public.check_person_number(new.tenant_id, new.phone);
  end if;
  return null;
end;
$$;

create trigger people_number_rule
  after insert or update of phone on public.people
  for each row when (new.phone is not null)
  execute function public.people_number_rule();

-- As in 0005, and now also asks about the number when switching on.
create or replace function public.set_person_active(
  p_person uuid, p_active boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people := public.person_to_manage(p_person);
begin
  if v_person.user_id is null then
    raise exception 'this person has not joined yet' using errcode = '42501';
  end if;
  if p_active then
    perform public.check_login_limit(
      v_person.tenant_id, v_person.role, v_person.id);
    perform public.check_person_number(v_person.tenant_id, v_person.phone);
  end if;

  insert into public.memberships (tenant_id, user_id, role, is_active)
  values (v_person.tenant_id, v_person.user_id, v_person.role, p_active)
  on conflict (tenant_id, user_id)
  do update set is_active = excluded.is_active, role = excluded.role;

  update public.people x
  set link_hash = null, link_expires_at = null, link_made_by = null
  where x.id = v_person.id;
end;
$$;

-- ---------- A customer: does someone with this number work here? ----------
-- Runs after the row-level security rules have allowed the change, so it tells
-- nothing to people who may not write this shop's customers.
create function public.customers_number_rule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.tenants where id = new.tenant_id for no key update;

  if exists (
    select 1
    from public.people x
    left join public.memberships m
      on m.tenant_id = x.tenant_id and m.user_id = x.user_id
    where x.tenant_id = new.tenant_id
      and x.phone = new.phone
      and (x.user_id is null or m.is_active)
  ) then
    -- Staff may add customers but not read the list of people: no name here.
    raise exception 'this number belongs to someone who works in this shop'
      using errcode = 'RZ008';
  end if;
  return null;
end;
$$;

create trigger customers_number_rule
  after insert or update of phone, is_active on public.customers
  for each row when (new.phone is not null and new.is_active)
  execute function public.customers_number_rule();

-- ---------- Grants ----------
-- None of the new functions can be called from outside. set_person_active keeps
-- the rights it got in 0005.
revoke all on function
  public.check_person_number(uuid, text),
  public.people_number_rule(),
  public.customers_number_rule()
  from public, anon, authenticated;

commit;
