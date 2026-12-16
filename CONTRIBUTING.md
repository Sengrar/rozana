# Working on this project

Welcome. Read these first, in this order:

1. `AGENTS.md`: what we are building and the hard rules.
2. `docs/STATUS.md`: what is done, in progress and blocked.
3. `docs/DECISIONS.md`: what has been decided, and why.
4. `docs/ROADMAP.md`: what comes next. Work on the next unchecked item unless
   the owner says otherwise.

## Access you need (ask the owner)

- **GitHub**: an invite to this repository with write access.
- **Supabase**: an invite to the organisation that holds the development
  project (Supabase dashboard > Organization > Team). You need it to make your
  own secret key for the tests (see Setup, step 4).
- **A login for the app**: the owner adds you to a shop (shop app > More > People
  and logins) and sends you the link; you choose your own password. For the super
  admin area the owner also adds that login to `platform_admins` in Supabase.
- **Cloudflare**: not needed. A merge to `main` goes live by itself
  (docs/DEPLOY.md).

## Setup

1. Install Git and Node.js 22.12 or newer (24 LTS recommended; see
   `.node-version`).
2. Get the code and install packages:
   ```bash
   git clone https://github.com/Sengrar/rozana.git
   cd rozana
   npm ci
   ```
3. Copy `.env.local.example` to `.env.local` and fill in the Supabase URL and
   publishable key (Supabase > Project Settings > API Keys). Only public values
   go in this file: the Cloudflare build copies it into the live site.
4. For `npm test` only: copy `.env.secrets.example` to `.env.secrets`. In
   Supabase > Project Settings > API Keys > Secret keys, create your own key
   named `local-tests-<your-name>` and put it there. Never share it, never
   commit it, never put it in `.env.local` (D32).
5. Run `npm run dev` and open:
   - http://localhost:3000 for our website
   - http://app.localhost:3000 for the app (login, super admin)
   - `http://<shop>.localhost:3000` for a shop's storefront

To check the shop app's layout without logging in, open
http://app.localhost:3000/dev/shop-app (sample data; add `?role=delivery` or
`?role=support`, or `?screen=customers`, `?screen=rates`, `?screen=people` and the
others in `src/app/dev/shop-app/page.tsx`). It only works in development and is "not
found" live.

The owner runs the files in `supabase/migrations/` on the shared development
database, in order, in Supabase's SQL Editor. If a screen says "Database update
missing", ask the owner to run the file it names. Only run them yourself on
your own Supabase project.

## Everyday workflow

- `main` is the live site: every merge goes live by itself a few minutes later
  (docs/DEPLOY.md). Never push to it directly.
- Start a branch for each piece of work:
  `git switch -c feat/short-name` (or `fix/...`, `docs/...`).
- Before you push, all of these must pass:
  ```bash
  npm run lint
  npm run typecheck
  npm run format:check
  npm test
  ```
  `npm run format` fixes formatting. `npm test` runs three kinds of tests:
  `tests/db` checks who can do what in a throwaway local database, `tests/lib`
  checks how typed rates, numbers and passwords are read (both on their own:
  `npm run test:db`, no keys needed), and `tests/rls` logs in to the development
  database, where it creates test shops and logins named `rlstest-...` and
  deletes them again.
- Push the branch and open a pull request. CI checks lint, types, formatting,
  `npm run test:db` and the Cloudflare build (it cannot run all of `npm test`,
  which needs a secret key). The owner reviews and merges.
- Update `docs/STATUS.md` in the same pull request, and `docs/DECISIONS.md`
  when something new is decided.

## Database changes

- Add the next numbered file in `supabase/migrations/` (for example
  `0006_orders.sql`). Never edit a file that has already been run.
- Every tenant table gets `tenant_id` and row-level security policies. Test
  every role in `tests/db` (see `tests/db/customers-and-rates.test.ts`), and keep
  `tests/rls` proving that one shop cannot read another's rows.
- A row that points at another table must stay within its shop: RLS does not
  check that. Link by `(tenant_id, id)`, or check it in the policy (see 0004).
- The owner runs the new file on the development database before the pull
  request is merged, because the merge goes live by itself.
- Logins are made only by the functions in 0005 (D41). Never write to Supabase's
  `auth` tables from anywhere else, and keep the secret key out of the app.
- Ask the owner before changing existing tables or policies.
- Update `src/lib/supabase/database.types.ts` to match.

## Rules that matter most (full list in AGENTS.md)

- Money is whole paise (integers). Ledger entries are never edited or deleted.
- Plan limits and features come from the `plans` table, never from code.
- Every label in Hindi and English (`<Bi>` in `src/components/bi.tsx`), large
  touch targets, and it must work on a cheap Android phone on slow data.
- Colours only from the theme tokens in `src/app/globals.css`. No gradients,
  glass effects or emoji icons.
- No secrets or keys in git, `docs/`, screenshots or chat.

## Notes

- On Windows, a folder name containing `&` breaks `npx`. The npm scripts call
  every tool through `node`, so use `npm run ...` instead of `npx ...`.
- Questions: ask the owner.
