# DEPLOY

How the app goes live on Cloudflare Workers: merge to `main`, and Cloudflare
does the rest. First automatic deploy 2026-12-15 (version eab111eb) with Next.js
16.4.6, @opennextjs/cloudflare 1.20.16 and wrangler 4.159.0. No secrets in this
file, ever.

## What runs where
- Cloudflare Workers runs the whole Next.js app (pages, middleware, server
  actions) through the OpenNext adapter (D7, D22). Settings: `wrangler.jsonc`,
  `open-next.config.ts`, and `"cloudflare"` in `package.json`.
- Supabase (database and login) stays where it is. Until a separate live
  project exists (before the pilot, M3), the live site uses the same Supabase
  project as development.
- No page cache: every page is rendered on request (`open-next.config.ts`).

## Live now: one address on workers.dev (no domain yet)
Live since 2026-11-20: **https://rozana.rozana.workers.dev** (Worker `rozana`
on the account's workers.dev subdomain `rozana`). Everything is on one address:
- `/` our website
- `/login`, `/account`, `/admin` the app
- `/shop/<shop>` a shop's storefront

This is because `package.json` has `"cloudflare": { "rootDomain": "" }`.
When the domain is ready, see "Adding the domain" below.

## One-time setup (owner)
1. Cloudflare account: sign up free at https://dash.cloudflare.com/sign-up,
   or use the one you have.
2. workers.dev address: the first `npm run cf:deploy` asks to register a
   workers.dev subdomain; answer Y and type a name. Done on 2026-11-20: `rozana`.
3. Log this computer in. In the project folder run `npm run cf:login`. The
   browser opens; log in and click Allow. Check with `npm run cf:whoami`.

## Deploying (every time)
Cloudflare builds and uploads the site after every merge to `main` (D37). That
takes about four minutes, and no computer has to do anything.
1. New file in `supabase/migrations/`? Run it BEFORE merging, in order, in
   Supabase's SQL Editor. The live site uses the same Supabase project for now.
   - Open the project named in `.env.local`: the dashboard's address contains
     the same letters as `NEXT_PUBLIC_SUPABASE_URL`.
   - Paste the whole file and have nothing highlighted. The editor runs only
     highlighted text, if there is any, and still says "Success".
   - Check that it arrived: a new table shows in that project's Table Editor,
     and `npm test` passes.
2. `npm run lint`, `npm run typecheck` and `npm test` all pass, and the check on
   the pull request is green.
3. Merge the pull request. The merge shows "Workers Builds: rozana" on GitHub:
   green means it is live; red means the old version is still live. The build
   log is in Cloudflare > Workers & Pages > rozana > Deployments > View build
   history.
4. Open the live address and check `/`, `/login` and `/shop/<a shop>`. In the
   first minute a new script file can still answer "not found"; reload.

To undo a bad deploy: `npm run cf:rollback` and pick the previous version
(or Cloudflare dashboard > Workers & Pages > rozana > Deployments). Then revert
the pull request as well, or the next merge brings the problem back.

### From a computer instead
Only when Cloudflare cannot build. It does not work on the owner's PC at the
moment (see "An Application Control policy" below).
1. `npm run cf:preview` builds the live version and runs it on
   http://localhost:8787 in Cloudflare's runtime. Click through it, then stop it
   with Ctrl+C.
2. `npm run cf:deploy` builds again and uploads. It prints the live address.

### If the deploy fails
- "Unable to resolve Cloudflare's API hostname" or "fetch failed": the internet
  connection dropped. Run `npm run cf:deploy` again; files already uploaded are
  skipped.
- "Authentication error [code: 10000]" after a long upload: the Cloudflare login
  (it lasts about an hour) ran out while the upload was still going. On a slow
  connection the upload takes over two minutes. Run `npm run cf:deploy` again;
  wrangler renews the login first. This happened on 2026-11-20.
- Asked to register a workers.dev subdomain: run the deploy in a terminal where
  you can type the answer (see One-time setup).
- "An Application Control policy has blocked this file" (ast-grep-napi): Windows'
  Smart App Control stopped a helper file of the Cloudflare adapter. Seen on
  2026-12-15; the same file worked for the deploy on 2026-12-11. Microsoft
  offers no exception for a single file. Do not switch Smart App Control off for
  this: it protects the whole PC. `npm run build` still works here, and the check
  on every pull request runs the full Cloudflare build on GitHub. To go live,
  merge; Cloudflare builds it.

### If every login fails and shop pages show an error
The Supabase project is probably paused. Supabase's free plan pauses a project
after a week without use; `/login` still opens, but nothing that needs the
database works. Most likely this is what happened on 2026-12-14. Open the project
in the Supabase dashboard and press Resume project; the data comes back.
Supabase Pro does not pause (O4 in docs/DECISIONS.md).

### What `cf:deploy` does (`scripts/cloudflare.mjs`)
1. Stops if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   is missing or wrong, or holds the secret key. The build itself does not
   notice, and nobody could log in on that site.
2. Refuses to build if `.env`, `.env.local` or any other `.env.*` file the build
   reads holds a secret. The adapter copies all values from those files into
   the uploaded site.
3. Builds with the adapter (`opennextjs-cloudflare build`). The main domain
   comes from `package.json` (`rootDomain`; empty becomes "none", meaning one
   address), not from `.env.local` (which says `localhost:3000`).
4. Checks every build file for the secret key from `.env.secrets`.
5. Runs `wrangler deploy` itself, with `OPEN_NEXT_DEPLOY=true`. The adapter's
   own deploy command starts wrangler through npm's Windows shims, which this
   folder's "&" breaks.

## Settings and secrets
| Setting | Comes from | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local`, copied into the build | no |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local`, copied into the build | no |
| `NEXT_PUBLIC_ROOT_DOMAIN` | `package.json` `cloudflare.rootDomain`, at build time | no |
| `SUPABASE_SECRET_KEY` | `.env.secrets`, read only by `npm test` | YES |

- Nothing needs to be set in the Cloudflare dashboard today.
- Never put the secret key in `.env.local`, in Cloudflare, or in `docs/`.
  The deploy stops if it finds it.
- `NEXT_PUBLIC_` values are fixed at build time. Change them, then deploy again.

## Adding the domain (D28)
1. Buy the domain from any registrar. In Cloudflare, add it as a site (Free
   plan) and change the domain's nameservers at the registrar to the two
   Cloudflare shows. Wait until Cloudflare says the domain is Active.
2. DNS: add two records, both Proxied (orange cloud), type AAAA, content `100::`
   (the Worker answers, so there is no server behind them):
   - name `@` (the domain itself)
   - name `*` (every shop's subdomain, and `app`)
3. `wrangler.jsonc`: add, with the real domain:
   ```jsonc
   "routes": [
     { "pattern": "yourdomain.in/*", "zone_name": "yourdomain.in" },
     { "pattern": "*.yourdomain.in/*", "zone_name": "yourdomain.in" }
   ],
   ```
   Cloudflare's Custom Domains cannot be wildcards, so routes are used.
   Cloudflare's free certificate covers `yourdomain.in` and `*.yourdomain.in`
   (one level), which is all this needs.
4. `package.json`: `"cloudflare": { "rootDomain": "yourdomain.in" }`.
5. Supabase > Authentication > URL Configuration: Site URL
   `https://app.yourdomain.in`; add redirect URL `https://app.yourdomain.in/**`.
6. `npm run cf:deploy`, then check `https://yourdomain.in`,
   `https://app.yourdomain.in/login` and `https://<shop>.yourdomain.in`.
7. Optional: stop serving the workers.dev address with `"workers_dev": false`
   in `wrangler.jsonc`.

## Costs and limits
- Workers Free plan: 100,000 requests a day and 10 ms of CPU per request.
  Pages that check a login often need more than 10 ms. If the live site shows
  "Error 1102" (resource limits), move to Workers Paid ($5/month, Stage 1 in
  docs/PRICING.md).
- Upload size on 2026-11-10: 6.6 MB, 1.4 MB compressed (free plan limit 3 MB
  compressed per the OpenNext docs).

## Windows notes
- The adapter warns that it is "not fully compatible with Windows" and suggests
  WSL. The build worked natively on 2026-11-10. If a build, or the live site,
  fails in a way `npm run dev` does not, build inside WSL, or let Cloudflare
  build it.
- `npx` does not work in this folder (the "&" in its name). Use the npm scripts.

## How Cloudflare is connected to GitHub (since 2026-12-15)
The owner connected it (Cloudflare Workers Builds). Free plan: 3,000 build
minutes a month, one build at a time, at most 20 minutes each. To set it up
again:
1. Cloudflare dashboard > Workers & Pages > `rozana` > Settings > Builds >
   Connect. Choose GitHub, the repository Sengrar/rozana and the branch `main`.
   The name there must stay `rozana`, as in `wrangler.jsonc`.
2. Build command: empty. Deploy command: `npm run cf:deploy`.
3. Build variables: `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, as in `.env.local`. Never the secret
   key. If one is missing or wrong, the deploy stops and the live site stays as
   it is.
4. Settings > Build > Branch control: keep "Enable Preview Builds" off. Previews
   would need their own build step, and every push to a branch would use up
   build minutes. The check on GitHub already builds every pull request.
Anyone who can push to `main` can now change the live site.

## Later
- A separate Supabase project for live data, before the pilot.
- Image resizing through Cloudflare Images, when product photos arrive (M1).
