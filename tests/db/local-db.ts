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
// must be safe even then.
const SUPABASE_BASICS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb
            ->> 'sub')::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public
    grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public
    grant all on functions to anon, authenticated, service_role;
`;

export async function createLocalDb() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_BASICS);
  const files = readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of files) {
    try {
      await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
    } catch (cause) {
      throw new Error(`Migration ${file} failed`, { cause });
    }
  }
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
    const { code, constraint: rule } = error as {
      code?: string;
      constraint?: string;
    };
    if (!code) throw error;
    return { rows: [], changed: 0, code, rule };
  }
}
