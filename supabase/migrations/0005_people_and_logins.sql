-- 0005_people_and_logins.sql
-- The people who work in a shop (लोग), and how they get a login without anyone
-- opening Supabase.
--
-- How it works:
--   1. An admin adds a person: name, mobile number or email, and role. The
--      database answers once with a secret link; it keeps only a fingerprint.
--   2. The person opens the link and chooses a password. That creates their
--      login and their place in the shop. They log in with their mobile
--      number, or with their email when no number was given.
--   3. Password forgotten? The admin makes a new link for the same person.
--
-- Who may manage whom (checked here, whatever the screens do):
--   super admin:           everyone in every shop, except super admins' logins
--   shop's owner           staff and delivery boys of that shop, except the
--   (merchant_admin):      login of someone who also works in another shop
--   everyone else:         nobody
--   Nobody can change their own role or switch themselves off.
--
-- Logins are rows in Supabase's auth tables. Supabase offers two ways to add
-- them: its login server with the project's secret key, or SQL. The secret key
-- opens every shop's data, so it stays out of the app (D41), and the functions
-- below do it after their own checks. They write the same fields as the login
-- server does (github.com/supabase/auth, internal/models, read 2026-12-16).
--
-- New table and functions only: no change to the tables or policies of 0001
-- to 0004. Run the whole file once. It either applies completely or not at all.

begin;

-- ---------- Can this database create logins? ----------
do $$
begin
  if to_regprocedure('extensions.crypt(text,text)') is null
     or to_regprocedure('extensions.gen_salt(text,integer)') is null then
    raise exception
      'pgcrypto is not in the "extensions" schema. Nothing was changed.';
  end if;
  if not (
    has_table_privilege('auth.users', 'insert')
    and has_table_privilege('auth.users', 'update')
    and has_table_privilege('auth.identities', 'insert')
    and has_table_privilege('auth.identities', 'update')
    and has_table_privilege('auth.sessions', 'delete')
    and (select rolsuper or rolbypassrls
         from pg_roles where rolname = current_user)
  ) then
    raise exception
      'This project does not let SQL create logins. Nothing was changed.';
  end if;
end;
$$;

-- ---------- Table ----------
create table public.people (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants (id) on delete cascade,
  -- Their login. Empty until they open their link.
  user_id         uuid references auth.users (id) on delete set null,
  name            text not null check (char_length(name) between 1 and 80),
  -- Indian mobile number, 10 digits without +91.
  phone           text check (phone ~ '^[6-9][0-9]{9}$'),
  email           text check (
                    email = lower(email)
                    and char_length(email) <= 254
                    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
                    and email !~ '@mobile\.invalid$'),
  -- Once they have joined, memberships decides what they may do; this follows it.
  role            public.member_role not null check (role <> 'customer'),
  -- The link sent to them: to join, or to choose a new password.
  link_hash       text unique,
  link_expires_at timestamptz,
  link_made_by    uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (phone is not null or email is not null),
  check ((link_hash is null) = (link_expires_at is null)),
  unique (tenant_id, id)
);

create unique index people_tenant_user_key
  on public.people (tenant_id, user_id) where user_id is not null;
create unique index people_tenant_phone_key
  on public.people (tenant_id, phone) where phone is not null;
create unique index people_tenant_email_key
  on public.people (tenant_id, email) where email is not null;
create index people_user_id_idx on public.people (user_id);

create trigger people_set_updated_at
  before update on public.people
  for each row execute function public.set_updated_at();

-- Reading only, and never the link's fingerprint. All changes go through the
-- functions below.
alter table public.people enable row level security;

create policy people_read on public.people
  for select to authenticated
  using (
    (select public.is_platform_admin())
    or public.has_tenant_role(
         tenant_id, array['merchant_admin']::public.member_role[])
  );

revoke all on public.people from anon, authenticated;
grant select (id, tenant_id, user_id, name, phone, email, role,
              link_expires_at, created_at, updated_at)
  on public.people to authenticated;
-- The secret key (npm test, never the app) keeps full access.
grant all on public.people to service_role;

-- ---------- Building blocks (not callable from outside) ----------

-- What someone logs in with. Supabase's phone logins need a paid SMS service,
-- so a mobile number is stored as an email address that can never exist
-- (".invalid" is reserved for that). The app shows only the number.
create function public.login_name(p_phone text, p_email text)
returns text language sql immutable set search_path = '' as $$
  select coalesce(p_phone || '@mobile.invalid', lower(p_email));
$$;

create function public.link_fingerprint(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

-- May the person asking manage someone with this role in this shop?
create function public.may_manage(p_tenant uuid, p_role public.member_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_role <> 'customer'
    and (
      public.is_platform_admin()
      or (
        p_role in ('merchant_staff', 'delivery')
        and public.has_tenant_role(
              p_tenant, array['merchant_admin']::public.member_role[])
      )
    );
$$;

-- May they also change that person's login (number, email, password)? A login
-- can be used in several shops, so a shop's owner may only touch one that is
-- used in their shop alone. Nobody may touch a super admin's login.
create function public.may_change_login(p_tenant uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
      select 1 from public.platform_admins where user_id = p_user)
    and (
      public.is_platform_admin()
      or not exists (
        select 1 from public.memberships
        where user_id = p_user and tenant_id <> p_tenant)
    );
$$;

-- Keeps people in step with memberships that were made some other way.
create function public.sync_people(p_tenant uuid)
returns void language sql security definer set search_path = '' as $$
  update public.people x
  set role = m.role
  from public.memberships m
  where x.tenant_id = p_tenant
    and m.tenant_id = x.tenant_id
    and m.user_id = x.user_id
    and m.role <> x.role
    and m.role <> 'customer';

  insert into public.people (tenant_id, user_id, name, phone, email, role)
  select
    m.tenant_id,
    m.user_id,
    left(coalesce(
      nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
      split_part(u.email, '@', 1)), 80),
    case when u.email like '%@mobile.invalid'
      then split_part(u.email, '@', 1) end,
    case when u.email not like '%@mobile.invalid' then lower(u.email) end,
    m.role
  from public.memberships m
  join auth.users u on u.id = m.user_id
  where m.tenant_id = p_tenant
    and m.role <> 'customer'
    and u.email is not null
    and not exists (
      select 1 from public.people x
      where x.tenant_id = m.tenant_id and x.user_id = m.user_id)
  on conflict do nothing;
$$;

-- Stops when the plan has no login left for this role (plans.limits:
-- staff_logins, delivery_logins; null = unlimited). People who have not opened
-- their link yet count too. p_except: do not count this person.
create function public.check_login_limit(
  p_tenant uuid, p_role public.member_role, p_except uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer;
  v_used  integer;
begin
  -- One at a time per shop, so two people cannot both take the last place.
  perform 1 from public.tenants where id = p_tenant for update;

  select (p.limits ->> case p_role
                         when 'merchant_staff' then 'staff_logins'
                         when 'delivery' then 'delivery_logins'
                       end)::integer
  into v_limit
  from public.subscriptions s
  join public.plans p on p.id = s.plan_id
  where s.tenant_id = p_tenant;
  if v_limit is null then
    return;
  end if;

  select count(*) into v_used
  from public.people x
  left join public.memberships m
    on m.tenant_id = x.tenant_id and m.user_id = x.user_id
  where x.tenant_id = p_tenant
    and x.role = p_role
    and x.id is distinct from p_except
    and (x.user_id is null or m.is_active);
  if v_used >= v_limit then
    raise exception 'the plan has no login left for this role'
      using errcode = 'RZ001', detail = v_limit::text;
  end if;
end;
$$;

-- The person someone wants to change, or an error if it is not theirs to do.
create function public.person_to_manage(p_person uuid)
returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people;
begin
  select * into v_person from public.people where id = p_person;
  if found then
    perform public.sync_people(v_person.tenant_id);
    select * into v_person from public.people where id = p_person for update;
  end if;
  if not found
     or not public.may_manage(v_person.tenant_id, v_person.role)
     or v_person.user_id is not distinct from (select auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return v_person;
end;
$$;

-- ---------- For the shop's owner and super admin ----------

create function public.list_people(p_tenant uuid)
returns table (
  id              uuid,
  name            text,
  phone           text,
  email           text,
  role            public.member_role,
  status          text,     -- 'waiting' (link not opened yet), 'active', 'off'
  login           text,     -- what they log in with, once they have joined
  is_me           boolean,
  can_manage      boolean,
  can_reset       boolean,  -- may get a link to choose a new password
  link_expires_at timestamptz
)
language plpgsql security definer set search_path = '' as $$
begin
  if not (
    public.is_platform_admin()
    or public.has_tenant_role(
         p_tenant, array['merchant_admin']::public.member_role[])
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.sync_people(p_tenant);

  return query
    select
      x.id, x.name, x.phone, x.email, x.role,
      case
        when x.user_id is null then 'waiting'
        when m.is_active then 'active'
        else 'off'
      end,
      u.email::text,
      x.user_id is not distinct from me.id,
      mine.yes,
      mine.yes and x.user_id is not null
        and public.may_change_login(p_tenant, x.user_id),
      x.link_expires_at
    from public.people x
    cross join (select auth.uid()) as me (id)
    cross join lateral (
      select public.may_manage(p_tenant, x.role)
             and x.user_id is distinct from me.id
    ) as mine (yes)
    left join public.memberships m
      on m.tenant_id = x.tenant_id and m.user_id = x.user_id
    left join auth.users u on u.id = x.user_id
    where x.tenant_id = p_tenant
    order by lower(x.name), x.created_at;
end;
$$;

-- Adds a person and returns the secret part of their link. It is shown once.
create function public.add_person(
  p_tenant uuid,
  p_name   text,
  p_phone  text,
  p_email  text,
  p_role   public.member_role
) returns table (person_id uuid, token text)
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  if not public.may_manage(p_tenant, p_role) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.sync_people(p_tenant);
  perform public.check_login_limit(p_tenant, p_role, null);

  return query
    insert into public.people as x
      (tenant_id, name, phone, email, role,
       link_hash, link_expires_at, link_made_by)
    values
      (p_tenant, p_name, p_phone, lower(p_email), p_role,
       public.link_fingerprint(v_token), now() + interval '7 days',
       (select auth.uid()))
    returning x.id, v_token;
end;
$$;

-- Changes a person. Their login follows: when the number or email they log in
-- with changes here, it changes for logging in too. Answers whether it did.
create function public.change_person(
  p_person uuid,
  p_name   text,
  p_phone  text,
  p_email  text,
  p_role   public.member_role
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people := public.person_to_manage(p_person);
  v_email  text := lower(p_email);
  v_login  text;  -- what they log in with now
  v_new    text;  -- and after this change
  v_moved  boolean := false;
begin
  if not public.may_manage(v_person.tenant_id, p_role) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_role <> v_person.role and (
    v_person.user_id is null
    or exists (
      select 1 from public.memberships
      where tenant_id = v_person.tenant_id
        and user_id = v_person.user_id
        and is_active)
  ) then
    perform public.check_login_limit(v_person.tenant_id, p_role, v_person.id);
  end if;

  if v_person.user_id is not null then
    select u.email into v_login from auth.users u where u.id = v_person.user_id;
    v_new := case
      when v_login = public.login_name(v_person.phone, null)
           and p_phone is distinct from v_person.phone
        then public.login_name(p_phone, v_email)
      when v_login = v_person.email
           and v_email is distinct from v_person.email
        then coalesce(v_email, public.login_name(p_phone, null))
      else v_login
    end;
    if v_new <> v_login then
      if not public.may_change_login(v_person.tenant_id, v_person.user_id) then
        raise exception 'this login is also used in another shop'
          using errcode = 'RZ003';
      end if;
      if exists (select 1 from auth.users u where lower(u.email) = v_new) then
        raise exception 'someone already logs in with this number or email'
          using errcode = 'RZ007';
      end if;
      update auth.users u
        set email = v_new, updated_at = now()
        where u.id = v_person.user_id;
      update auth.identities i
        set identity_data = i.identity_data || jsonb_build_object('email', v_new),
            updated_at = now()
        where i.user_id = v_person.user_id and i.provider = 'email';
      v_moved := true;
    end if;

    update public.memberships
      set role = p_role
      where tenant_id = v_person.tenant_id and user_id = v_person.user_id;
  end if;

  update public.people x
  set name = p_name, phone = p_phone, email = v_email, role = p_role
  where x.id = v_person.id;

  -- A link that went to a wrong number must stop working once it is corrected.
  if p_phone is distinct from v_person.phone
     or v_email is distinct from v_person.email then
    update public.people x
    set link_hash = null, link_expires_at = null, link_made_by = null
    where x.id = v_person.id;
  end if;
  return v_moved;
end;
$$;

-- Switches someone who has joined off (they can no longer open the shop) or on.
create function public.set_person_active(p_person uuid, p_active boolean)
returns void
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

-- Takes someone off the list who never opened their link. People who joined
-- are switched off instead, so old orders keep their name.
create function public.remove_person(p_person uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people := public.person_to_manage(p_person);
begin
  if v_person.user_id is not null then
    raise exception 'switch this person off instead' using errcode = '42501';
  end if;
  delete from public.people x where x.id = v_person.id;
end;
$$;

-- A new link; an older one stops working. For someone who has not joined: to
-- join, 7 days. For someone who has: to choose a new password, 1 day.
create function public.make_person_link(p_person uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people := public.person_to_manage(p_person);
  v_token  text := replace(gen_random_uuid()::text, '-', '');
begin
  if v_person.user_id is not null
     and not public.may_change_login(v_person.tenant_id, v_person.user_id) then
    raise exception 'this login is also used in another shop'
      using errcode = 'RZ003';
  end if;

  update public.people x
  set link_hash = public.link_fingerprint(v_token),
      link_expires_at = now() + case
        when x.user_id is null then interval '7 days' else interval '1 day' end,
      link_made_by = (select auth.uid())
  where x.id = v_person.id;
  return v_token;
end;
$$;

-- ---------- For the person who got the link ----------

-- What the link is for. No rows when it is wrong, used or too old.
create function public.read_person_link(p_token text)
returns table (
  kind        text,     -- 'join' or 'password'
  shop_name   text,
  person_name text,
  role        public.member_role,
  login       text,
  has_login   boolean   -- join: this number or email already has a login
)
language sql stable security definer set search_path = '' as $$
  select
    case when x.user_id is null then 'join' else 'password' end,
    t.name,
    x.name,
    x.role,
    case
      when x.user_id is null then public.login_name(x.phone, x.email)
      else u.email::text
    end,
    x.user_id is null and exists (
      select 1 from auth.users o
      where lower(o.email) = public.login_name(x.phone, x.email))
  from public.people x
  join public.tenants t on t.id = x.tenant_id
  left join auth.users u on u.id = x.user_id
  where x.link_hash = public.link_fingerprint(p_token)
    and x.link_expires_at > now();
$$;

-- Sets the password they chose, and returns what to log in with. The first time
-- this creates their login and their place in the shop.
create function public.use_person_link(p_token text, p_password text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_person public.people;
  v_login  text;
  v_user   uuid;
  v_hash   text;
begin
  select * into v_person
  from public.people x
  where x.link_hash = public.link_fingerprint(p_token)
    and x.link_expires_at > now()
  for update;
  if not found then
    raise exception 'this link does not work any more' using errcode = 'RZ004';
  end if;
  -- The login server reads at most 72 bytes of a password.
  if p_password is null
     or char_length(p_password) < 8
     or octet_length(p_password) > 72 then
    raise exception 'the password must have 8 to 72 characters'
      using errcode = 'RZ006';
  end if;
  v_hash := extensions.crypt(p_password, extensions.gen_salt('bf', 10));

  if v_person.user_id is null then
    v_login := public.login_name(v_person.phone, v_person.email);
    if exists (select 1 from auth.users u where lower(u.email) = v_login) then
      raise exception 'this number or email already has a login'
        using errcode = 'RZ007';
    end if;

    v_user := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      -- Text the login server expects to be empty, not missing.
      confirmation_token, recovery_token, email_change,
      email_change_token_new, email_change_token_current,
      phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user,
      'authenticated', 'authenticated', v_login, v_hash,
      now(), '{"provider": "email", "providers": ["email"]}',
      jsonb_build_object('name', v_person.name),
      now(), now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (
      provider_id, user_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      v_user::text, v_user, 'email',
      jsonb_build_object(
        'sub', v_user::text, 'email', v_login,
        'email_verified', true, 'phone_verified', false),
      now(), now(), now()
    );
    insert into public.memberships (tenant_id, user_id, role)
    values (v_person.tenant_id, v_user, v_person.role);
  else
    -- Asked again, because things may have changed since the link was made.
    if exists (
         select 1 from public.platform_admins
         where user_id = v_person.user_id)
       or (
         not exists (
           select 1 from public.platform_admins
           where user_id = v_person.link_made_by)
         and exists (
           select 1 from public.memberships
           where user_id = v_person.user_id
             and tenant_id <> v_person.tenant_id)
       ) then
      raise exception 'this link does not work any more' using errcode = 'RZ004';
    end if;

    update auth.users u
      set encrypted_password = v_hash, updated_at = now()
      where u.id = v_person.user_id
      returning u.email into v_login;
    -- Logged out everywhere: whoever used the old password has to stop.
    delete from auth.sessions s where s.user_id = v_person.user_id;
  end if;

  update public.people x
  set user_id = coalesce(x.user_id, v_user),
      link_hash = null, link_expires_at = null, link_made_by = null
  where x.id = v_person.id;
  return v_login;
end;
$$;

-- For someone who already has a login and is logged in: join the shop with it.
-- Returns the shop's address.
create function public.join_with_login(p_token text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me     uuid := (select auth.uid());
  v_person public.people;
  v_slug   text;
begin
  if v_me is null then
    raise exception 'not logged in' using errcode = '42501';
  end if;
  select * into v_person
  from public.people x
  where x.link_hash = public.link_fingerprint(p_token)
    and x.link_expires_at > now()
    and x.user_id is null
  for update;
  if not found then
    raise exception 'this link does not work any more' using errcode = 'RZ004';
  end if;

  -- An owner who taps the link they made for someone else must not turn
  -- themselves into a delivery boy.
  perform public.sync_people(v_person.tenant_id);
  if exists (
    select 1 from public.people x
    where x.tenant_id = v_person.tenant_id and x.user_id = v_me
  ) then
    raise exception 'already works in this shop' using errcode = 'RZ005';
  end if;

  insert into public.memberships (tenant_id, user_id, role)
  values (v_person.tenant_id, v_me, v_person.role)
  on conflict (tenant_id, user_id)
  do update set role = excluded.role, is_active = true;

  update public.people x
  set user_id = v_me, link_hash = null, link_expires_at = null,
      link_made_by = null
  where x.id = v_person.id;
  -- This login now works in more than one shop: a password link that another
  -- shop's owner made for it must stop working.
  update public.people x
  set link_hash = null, link_expires_at = null, link_made_by = null
  where x.user_id = v_me and x.link_hash is not null;

  select t.slug into v_slug
  from public.tenants t where t.id = v_person.tenant_id;
  return v_slug;
end;
$$;

-- ---------- For super admin ----------

-- Everyone on the platform, newest first, with the shops they work in: all
-- logins, and the people who were invited but have not opened their link yet
-- (no user_id; login is then what they will log in with).
create function public.find_people(p_search text)
returns table (
  user_id         uuid,
  login           text,
  name            text,
  is_super_admin  boolean,
  created_at      timestamptz,
  last_sign_in_at timestamptz,
  shops           jsonb
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_search text := lower(btrim(coalesce(p_search, '')));
begin
  if not public.is_platform_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  return query
    select everyone.*
    from (
      select
        u.id,
        u.email::text,
        coalesce(
          (select x.name from public.people x
           where x.user_id = u.id order by x.created_at limit 1),
          u.raw_user_meta_data ->> 'name'),
        exists (select 1 from public.platform_admins a where a.user_id = u.id),
        u.created_at,
        u.last_sign_in_at,
        coalesce(
          (select jsonb_agg(
             jsonb_build_object(
               'slug', t.slug, 'name', t.name, 'role', m.role,
               'is_active', m.is_active, 'person_id', x.id)
             order by t.name)
           from public.memberships m
           join public.tenants t on t.id = m.tenant_id
           left join public.people x
             on x.tenant_id = m.tenant_id and x.user_id = m.user_id
           where m.user_id = u.id),
          '[]'::jsonb)
      from auth.users u
      where v_search = ''
         or position(v_search in lower(coalesce(u.email, ''))) > 0
         or exists (
           select 1 from public.people x
           where x.user_id = u.id
             and (position(v_search in lower(x.name)) > 0
                  or position(v_search in coalesce(x.phone, '')) > 0
                  or position(v_search in coalesce(x.email, '')) > 0))
         or exists (
           select 1 from public.memberships m
           join public.tenants t on t.id = m.tenant_id
           where m.user_id = u.id
             and position(v_search in lower(t.name)) > 0)
      union all
      select
        null::uuid,
        public.login_name(x.phone, x.email),
        x.name,
        false,
        x.created_at,
        null::timestamptz,
        jsonb_build_array(jsonb_build_object(
          'slug', t.slug, 'name', t.name, 'role', x.role,
          'is_active', true, 'person_id', x.id))
      from public.people x
      join public.tenants t on t.id = x.tenant_id
      where x.user_id is null
        and (v_search = ''
             or position(v_search in lower(x.name)) > 0
             or position(v_search in coalesce(x.phone, '')) > 0
             or position(v_search in coalesce(x.email, '')) > 0
             or position(v_search in lower(t.name)) > 0)
    ) as everyone (user_id, login, name, is_super_admin, created_at,
                   last_sign_in_at, shops)
    order by everyone.created_at desc nulls last
    limit 200;
end;
$$;

-- ---------- Grants ----------
-- Start from nothing, then open only the functions meant for the app.
revoke all on function
  public.login_name(text, text),
  public.link_fingerprint(text),
  public.may_manage(uuid, public.member_role),
  public.may_change_login(uuid, uuid),
  public.sync_people(uuid),
  public.check_login_limit(uuid, public.member_role, uuid),
  public.person_to_manage(uuid),
  public.list_people(uuid),
  public.add_person(uuid, text, text, text, public.member_role),
  public.change_person(uuid, text, text, text, public.member_role),
  public.set_person_active(uuid, boolean),
  public.remove_person(uuid),
  public.make_person_link(uuid),
  public.read_person_link(text),
  public.use_person_link(text, text),
  public.join_with_login(text),
  public.find_people(text)
  from public, anon, authenticated;

grant execute on function
  public.list_people(uuid),
  public.add_person(uuid, text, text, text, public.member_role),
  public.change_person(uuid, text, text, text, public.member_role),
  public.set_person_active(uuid, boolean),
  public.remove_person(uuid),
  public.make_person_link(uuid),
  public.join_with_login(text),
  public.find_people(text)
  to authenticated;

-- Opening a link works before logging in: the secret in it is the permission.
grant execute on function
  public.read_person_link(text),
  public.use_person_link(text, text)
  to anon, authenticated;

commit;
