/**
 * A throwaway Postgres inside the test process, with every migration applied.
 *
 * It needs no Supabase project, keys or internet, so these tests can run on
 * every pull request. Row-level security works exactly as in Supabase: each
 * statement runs as the same database role (anon, authenticated or
 * service_role) with the same login details that Supabase would set.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const MIGRATIONS = join(import.meta.dirname, "../../supabase/migrations");

// The parts of Supabase the migrations rely on. The default privileges copy
// a project that hands new tables to the API roles automatically: migrations
// must be safe even then. The auth tables have the columns, empty-text
// defaults and unique rules of Supabase's own (github.com/supabase/auth,
// migrations/), because 0005 writes to them.
//
// The migrations run as sql_editor, with the rights Supabase gives its own
// "postgres" role: it is no superuser, and may use the auth tables but does not
// own them.
const SUPABASE_BASICS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create role supabase_auth_admin nologin noinherit createrole;
  create role sql_editor nologin createdb createrole bypassrls;
  create schema extensions;
  create extension pgcrypto with schema extensions;
  create schema auth;
  create table auth.users (
    instance_id uuid,
    id uuid primary key,
    aud varchar(255),
    role varchar(255),
    email varchar(255),
    encrypted_password varchar(255),
    email_confirmed_at timestamptz,
    invited_at timestamptz,
    confirmation_token varchar(255),
    confirmation_sent_at timestamptz,
    recovery_token varchar(255),
    recovery_sent_at timestamptz,
    email_change_token_new varchar(255),
    email_change varchar(255),
    email_change_sent_at timestamptz,
    last_sign_in_at timestamptz,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    is_super_admin boolean,
    created_at timestamptz,
    updated_at timestamptz,
    phone text unique default null,
    phone_confirmed_at timestamptz,
    phone_change text default '',
    phone_change_token varchar(255) default '',
    phone_change_sent_at timestamptz,
    confirmed_at timestamptz generated always as
      (least(email_confirmed_at, phone_confirmed_at)) stored,
    email_change_token_current varchar(255) default '',
    email_change_confirm_status smallint default 0,
    banned_until timestamptz,
    reauthentication_token varchar(255) default '',
    reauthentication_sent_at timestamptz,
    is_sso_user boolean not null default false,
    deleted_at timestamptz,
    is_anonymous boolean not null default false
  );
  create unique index users_email_partial_key
    on auth.users (email) where (is_sso_user = false);
  create table auth.identities (
    provider_id text not null,
    user_id uuid not null references auth.users (id) on delete cascade,
    identity_data jsonb not null,
    provider text not null,
    last_sign_in_at timestamptz,
    created_at timestamptz,
    updated_at timestamptz,
    email text generated always as (lower(identity_data ->> 'email')) stored,
    id uuid primary key default gen_random_uuid(),
    constraint identities_provider_id_provider_unique
      unique (provider_id, provider)
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    created_at timestamptz default now()
  );
  alter table auth.users enable row level security;
  alter table auth.identities enable row level security;
  alter table auth.sessions enable row level security;
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb
            ->> 'sub')::uuid
  $$;
  alter table auth.users owner to supabase_auth_admin;
  alter table auth.identities owner to supabase_auth_admin;
  alter table auth.sessions owner to supabase_auth_admin;
  alter function auth.uid() owner to supabase_auth_admin;
  alter schema auth owner to supabase_auth_admin;

  grant usage on schema auth, public, extensions
    to anon, authenticated, service_role, sql_editor;
  grant create on schema public to sql_editor;
  grant all on all tables in schema auth to sql_editor;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges for role sql_editor in schema public
    grant all on tables to anon, authenticated, service_role;
  alter default privileges for role sql_editor in schema public
    grant all on functions to anon, authenticated, service_role;
`;

export async function createLocalDb() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_BASICS);
  const files = readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  await db.exec("set role sql_editor");
  for (const file of files) {
    try {
      await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
    } catch (cause) {
      throw new Error(`Migration ${file} failed`, { cause });
    }
  }
  await db.exec("reset role");
  return db;
}

/** "visitor" is not logged in; "secret" is the secret key; else a user id. */
export type Who = "visitor" | "secret" | { userId: string };

export type Outcome<Row> = {
  rows: Row[];
  /** Rows added, changed or deleted. */
  changed: number;
  /** Postgres error code ("42501" = not allowed), or null if it worked. */
  code: string | null;
  /** The unique index, check or link that stopped it, if one did. */
  rule?: string;
  /** Extra facts in the error, such as the plan's limit. */
  detail?: string;
};

/** Runs one statement as `who`, the way Supabase's API would. */
export async function runAs<Row = Record<string, unknown>>(
  db: PGlite,
  who: Who,
  sql: string,
  params: unknown[] = [],
): Promise<Outcome<Row>> {
  const role =
    who === "visitor"
      ? "anon"
      : who === "secret"
        ? "service_role"
        : "authenticated";
  const claims =
    typeof who === "string" ? "" : JSON.stringify({ sub: who.userId, role });

  try {
    return await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [
        claims,
      ]);
      await tx.exec(`set local role ${role}`);
      const result = await tx.query<Row>(sql, params);
      return {
        rows: result.rows,
        changed: result.affectedRows ?? 0,
        code: null,
      };
    });
  } catch (error) {
    const {
      code,
      constraint: rule,
      detail,
    } = error as { code?: string; constraint?: string; detail?: string };
    if (!code) throw error;
    return { rows: [], changed: 0, code, rule, detail };
  }
}
