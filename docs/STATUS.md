# STATUS

Last updated: 2026-12-23

## Done
- Research, pricing, go-to-market proposals (docs/)
- Owner confirmed: daily-supply wholesalers first (D2), three order types (D16),
  public link + QR signup (D17), PWA then Play Store wrapper (D8), Claude Code (D18)
- Owner's product scope answers (2026-11-10): customers log in by WhatsApp link,
  no OTP (D27); one app at app.<domain> for owners, staff and delivery (D28);
  finish M0 before M1 (D29); website add-on in three one-time-fee tiers (D30).
  docs/ROADMAP.md expanded to the full product, with Claude's extra ideas marked
  "(suggested)". Website add-on prices are blank in PRICING.md for the owner.
- M0 database migration written: supabase/migrations/0001_foundation.sql
- M0 step 1 of 6: Next.js app (versions in D19), Tailwind with bill-book colour
  tokens, Hindi + English labels, Supabase helpers, .env.local.example,
  .gitignore, ESLint + Prettier.
- Supabase cloud project set up by the owner. The app connects and migration 0001
  is applied. The owner reports logging in as super admin; two logins exist and
  both looked like super admin to the owner (see Blockers).
- M0 step 2 of 6: email + password login, log out, role check from
  platform_admins and memberships (src/lib/auth/viewer.ts), /account, /admin.
- M0 step 3 of 6 (built, waiting for the owner's click-through): shop list, new
  shop (admin_create_tenant), plan/status/trial-end editing, people per shop
  (migration 0002, D26), login page shows who is already logged in.
- M0 step 4 of 6 (built, waiting for the owner's check): addresses by host name
  (src/lib/hosts.ts, src/middleware.ts):
  - localhost:3000 = our website; /login and /admin there redirect to the app.
  - app.localhost:3000 = the app (login, account, super admin).
  - <shop>.localhost:3000 = that shop's storefront placeholder (shop name,
    "ordering starts soon", "Powered by" footer) through tenant_by_slug.
  - Unknown or switched-off shop: "Shop not found" page with status 404.
    Reserved names (api, store, help, a.b.x) also 404; admin.<domain> goes to
    the app's /admin; www goes to the main domain.
  - Set by NEXT_PUBLIC_ROOT_DOMAIN. Empty = one-address mode for previews;
    shops are then at /shop/<shop>.
  Tested: every host kind above with curl and the browser pane; a temporary
  real shop showed its storefront (200) and, once switched off, "Shop not
  found" (404); lint, typecheck and production build pass.
- M0 step 5 of 6: tenant isolation test, `npm test` (Vitest 5.1.0,
  tests/rls/tenant-isolation.test.ts). Creates shops A and B, each with a
  merchant-admin login, and proves with the publishable key that each sees its
  own shop and none of the other's tenants, subscriptions or memberships rows
  (each blocked row is first confirmed to exist with the secret key); that
  neither can rename or join the other shop; and that a logged-out visitor sees
  nothing. 11 of 11 passed twice on 2026-11-10 against the dev project; test
  data is deleted afterwards (checked: 0 left).
- M0 step 6 of 6: LIVE since 2026-11-20 at https://rozana.rozana.workers.dev
  (one address until the domain exists; Cloudflare account's workers.dev
  subdomain is "rozana"; version ff962a73). Checked live: home, login,
  protected pages redirect to login, unknown shop and page 404, a temporary
  real shop at /shop/<shop> (then deleted), icon, static-file caching, dev
  panel hidden; login page 5 times in a row with no Error 1102. First upload
  failed twice (internet dropped; then the hour-long Cloudflare login ran out
  during a 2-minute upload); both fixes are in docs/DEPLOY.md. Built with:
  Cloudflare adapter (@opennextjs/cloudflare 1.20.16) and wrangler 4.159.0;
  wrangler.jsonc, open-next.config.ts (no page cache), public/_headers,
  scripts/cloudflare.mjs (npm run cf:login / cf:preview / cf:deploy /
  cf:rollback), docs/DEPLOY.md (incl. adding the domain later).
  - Found: the adapter copies every .env file into the uploaded site, so the
    secret key was moved from .env.local to .env.secrets (D32) and the deploy
    script blocks secrets before and after building.
  - Built natively on Windows (the adapter warns Windows is not fully
    supported). Ran the build locally in Cloudflare's runtime: all pages,
    redirects, a real shop at /shop/<shop>, 404s and asset caching correct;
    no runtime errors; upload 1.4 MB compressed.
- Code on GitHub (2026-11-20): https://github.com/Sengrar/rozana, PUBLIC for
  now, branch main. Initial commit checked before pushing: no Supabase URL,
  publishable key or secret key in any committed file; .env.local and
  .env.secrets are ignored; commits use the owner's GitHub no-reply email.
- Second developer setup: CONTRIBUTING.md (access, setup, branch + pull
  request workflow, rules), .github/pull_request_template.md, CI in
  .github/workflows/ci.yml (install, lint, typecheck, format check,
  Cloudflare build on every pull request and push to main; not npm test,
  which needs the secret key), .gitattributes (LF line endings everywhere),
  .node-version (24). AGENTS.md rule 4 corrected for D32 and rule 5 added
  (branches and pull requests). CI steps rehearsed on a fresh clone without
  .env files: all passed.

- M1 steps 1 and 2 merged (pull requests #2 and #3) and LIVE since
  2026-12-11 (Cloudflare version 19340fac). Checked live: the install file
  (installable, opens at /start, 3 icons), all icons, the manifest and iPhone
  icon links on pages, /m pages ask for login, /dev/shop-app is 404, unknown
  shop 404; 5 loads in a row without Error 1102. Not yet checked: a real
  login in the shop app, and installing on a phone (owner).

- M1 step 1 (merged): the shop app at app.<domain>/m/<shop> (D33).
  - Tabs at the bottom with drawn icons and Hindi + English labels: Today,
    Orders, Customers, Products, More for owners and staff; Route and More for
    delivery boys. Shop name and role in the top bar.
  - Today: date in Hindi and English, plan and trial days left, the 4-step
    setup checklist (products, customers, rates, shop link), and an empty
    "Today's orders". Orders, Customers, Products and Route say what is coming.
  - More: who is logged in, the shop's address, other shops, My account, log out.
  - Access (src/lib/shop-context.ts): owners, staff and delivery of that shop;
    super admin in "support" mode; customers go to the storefront; anyone
    else to /account with a notice. Login now lands people in their shop
    (one shop) or a shop list (several). Admin shop page has "Open shop app".
  - Loading and empty screens; /dev/shop-app shows the screens with sample
    data in development only (404 live).
  - Checked: phone size (375 px) for owner, delivery and support views;
    signed-out redirects; lint, typecheck, npm test 11/11, Cloudflare build.
    Not checked by Claude: the screens with a real login.

- M1 step 2 (merged): installable app (D34).
  - src/app/manifest.ts: app.<domain> (and one-address mode, so today's
    workers.dev site) installs as "Rozana" and opens at /start; a shop's
    address installs under the shop's name; the main website is not
    installable. Icons: public/icons/app-192.png, app-512.png,
    app-maskable-512.png and src/app/apple-icon.png, drawn by
    scripts/make-icons.mjs (a bill-book page on ink blue).
  - Install help: on Android Chrome a one-tap "Install" banner on Today and a
    button on More; elsewhere step-by-step instructions (iPhone Safari, Chrome
    menu). iPhone full-screen tags added.
  - Fixed: empty-state text ran over the red margin line; install steps now
    numbered like the checklist.
  - Checked: manifest per address on the dev server and in the Cloudflare
    build; icons 200; manifest link on pages; lint, typecheck, npm test 11/11,
    Cloudflare build. Not checked: a real install on a phone (needs HTTPS,
    so after deploy).

- M1 step 3 (merged as pull request #5, LIVE since 2026-12-15, version eab111eb):
  products (D35).
  - supabase/migrations/0003_products.sql: a products table with row-level
    security. No change to the tables or policies of 0001 and 0002. The owner
    ran it on the Supabase project on 2026-12-15.
  - Products tab: a list like a rate list (name, unit), on sale and switched
    off with counts; add items one after another; change name, unit and on/off.
    Messages in Hindi and English for a missing name or unit, an item that
    already exists, and no internet (what was typed stays on the form).
  - Today: the first setup step shows a tick and the number of items. Customers
    and rates say "Soon" until their screens exist.
  - On a Supabase project without 0003, the Products tab names the file to run;
    the rest of the app works.
  - Fixed: since M0, drop-downs in the super admin area jumped back to an
    older choice after an error or a save (a new shop's plan, a person's role, a
    shop's plan and status), so the next tap could save the wrong one.
  - Tests: `npm run test:db` checks what every role may do with products, in a
    local database without keys (D36). CI runs it on every pull request.
  - Checked on 2026-12-14 and 15: `npm test` 33/33 (13 local rule tests and 20 on
    the Supabase project, which had the same number of rows and logins before
    and after); the app's own product queries on the Supabase project; lint,
    types, format, `npm run build`; the Cloudflare build on GitHub. With made-up
    logins on a local stand-in for Supabase: adding, changing, switching off,
    duplicates, lost internet and quick repeated taps as the owner; adding and
    changing as super admin; which pages each role can open.
  - Checked live: home, login (5 loads in a row, no Error 1102), all shop and
    admin pages ask for login, a real shop's storefront, unknown shop and page
    404, /dev/shop-app 404, install file and icons, every script file loads, and
    the secret key is in none of them. Not checked: the screens with a real login.

- M1 step 4 (merged as pull request #7, LIVE since 2026-12-16, version f253b24d):
  customers (D38) and rate lists (D39).
  - supabase/migrations/0004_customers_and_rates.sql: tables customers,
    price_lists and price_list_items, with row-level security, and two functions.
    No change to the tables or policies of 0001 to 0003. The owner ran it on the
    Supabase project on 2026-12-16.
  - Customers tab: shops, households and switched-off customers, with counts;
    search by name, address or number (from 8 customers up); add one after
    another; change; call and WhatsApp buttons. Choosing shop or household picks
    the usual rate.
  - Rate list (from Products, or step 3 on Today): rates are typed straight into
    the columns, and Enter goes to the next box. Only changed boxes are saved, so
    an old screen cannot undo someone else's change. It asks before unsaved rates
    are left behind.
  - The Starter plan has one rate for everyone; Growth and Pro have wholesale and
    retail. Moving up keeps the rates and adds an empty retail column.
  - Today: steps 2 and 3 of the setup now open their screens and count.
  - Found while testing, and fixed: the usual rate was not picked for a second
    customer of the same kind; a save whose answer got lost could lead to the same
    customer twice; rates typed before the page's script had arrived looked saved
    but were not.
  - Checked: `npm test` 139/139 (106 local, 33 on the Supabase project, which had
    the same rows and logins before and after); 24 ways of weakening 0004 were all
    caught by the tests; the app's own requests on the Supabase project. With
    made-up logins on a local stand-in for Supabase: adding, changing, duplicates, lost
    internet, old screens, every role, a database without 0004, 1,201 customers and
    150 items; phones 320 and 375 px wide; lint, types, format, `npm run build`.
    About 10 KB per page for 60 customers or 40 items.
  - Checked live: home, login (5 loads in a row, no Error 1102), all customer, rate
    and admin pages ask for login, a real shop's storefront, 404s, the install file
    and icons, every script file loads, and the secret key is in none of them.
  - Not checked: the screens with a real login, and a real phone with its number
    keyboard.

- M1, people and logins (merged as pull request #9, LIVE since 2026-12-23, version
  09565363; D40, D41). Asked for by the owner: no more Supabase for adding someone.
  - supabase/migrations/0005_people_and_logins.sql: a table `people` with row-level
    security, and functions that make and change logins after checking who is
    asking. No change to the tables or policies of 0001 to 0004. The owner ran it on
    the Supabase project (found there on 2026-12-19).
  - Shop app, More > People and logins: who works here, who was invited, who is
    switched off. Add someone with a name, mobile number and role, and send the link
    on WhatsApp. New password link, change details, switch off and on, remove someone
    added by mistake.
  - /join/<link>: the person chooses a password and lands in the shop. Someone who
    has a login already joins with that one.
  - The login page takes a mobile number or an email. My account: change your own
    password.
  - Super admin: "People" lists everyone, with search; a shop's page lists its people
    and opens the same People screen, where owners can be added too. The old form that
    needed a login from Supabase is gone.
  - Found while testing, and fixed: a person whose link got lost on a weak connection
    looked like "already on the list" at the second try; a wrong email brought up the
    browser's own English message; nobody was told that a corrected number is also
    the new login; changing a password could have failed on a phone that logged in
    more than a day ago, if Supabase is set to check that.
  - Checked: `npm run test:db` 179/179 and all 219 tests against a local stand-in for
    Supabase; 50 ways of weakening 0005 were all caught by the tests. The local test
    database now gives scripts only the rights Supabase's SQL Editor has. With made-up
    logins on the stand-in, in the development and the production version: adding,
    joining, weak passwords, a new password (the old phone is logged out), wrong
    number, switching off and on, full plan, one login in two shops, lost answers,
    typing before the page's script has arrived, every role on every new page, a
    database without 0005; phones 320 and 375 px wide.
  - Checked on the Supabase project on 2026-12-19: every part of 0005 is there and
    closed to visitors; `npm test` 219/219 (179 local, 40 on the project); the same
    rows and logins before and after, no test data left.
  - Checked live on 2026-12-23: home, login (5 loads in a row, no Error 1102), all shop,
    people and admin pages ask for login, both shops' storefronts, 404s, the install
    file and icons, every script file loads, and the secret key is in none of them. A
    made-up link says it does not work. With a test shop in the Supabase project
    (deleted afterwards): an invitation opens with the shop, the person and the role,
    looking at it does not use it up, and a new link ends the old one.
  - Not checked: the screens with a real login, and a real phone.

- M1, one number, one role (built 2026-12-23; LIVE since 2026-12-23, version b9e6a99d;
  D43).
  The owner found while testing that one number could be the owner's and a customer's in
  the same shop.
  - supabase/migrations/0006_one_number_one_role.sql: functions and two triggers, and
    set_person_active of 0005 is replaced. No change to columns or policies. The owner
    ran it on the Supabase project on 2026-12-23.
  - Adding, changing or switching on a customer or a person is refused when the number
    is on the other list, in Hindi and English, with the name of who has it. Staff get
    no name, because they cannot see the list of people.
  - Numbers on both lists already stay until one of the two is saved. The owner's shop
    has one: its owner is also a customer.
  - Checked: all 236 tests against a local stand-in for Supabase (195 of them need no
    project); 21 ways of weakening 0006 were all caught. On the stand-in, 375 px wide:
    both directions, switching on, a number already on both lists, owner and staff.
  - Checked on the Supabase project on 2026-12-23: all 236 tests (41 of them there), also
    with the same number added to both lists at the same moment; the same rows and
    logins before and after.
  - Checked on the live site as a visitor: 44 of 44, and a test invitation 10 of 10
    (then deleted); the same rows and logins before and after.
  - Not checked: the new messages on the live site, because they are behind the login.

- Deploys are automatic since 2026-12-15 (D37): the owner connected Cloudflare to
  GitHub, and a merge to `main` is live about four minutes later. First used for
  pull request #5.

## In progress
- M1, one number, one role is live. Waiting for the owner: take the shop owner's number
  off the customer who has the same one, or switch that customer off.
- M1, people and logins is live. The owner tried it on 2026-12-23 and found the shared
  number above.
- M1 step 4 (customers and rates) is live. Waiting for the owner's click-through
  with a real login: add products, fill in rates, add a shop and a household.
- M1 step 3 (products) is live. Waiting for the owner's click-through with a real
  login: open the shop, add, change and switch off a product.
- M0 is built end to end. Waiting for the owner's click-through (steps 3 and 4
  locally, and login on the live site) to call M0 done.
- M1 steps 1-2 are live. Owner to try them: log in on the live site, open the
  shop app, and install it from More on an Android phone (Chrome).

## Next
- M1 step 5: the customer storefront. It needs the pilot bakery facts
  (docs/PILOT.md), and so do standing orders (step 6). Product photos are their own
  item in the roadmap and can go first.

## Blockers / open questions for the owner
- Switch off public sign-up in Supabase (Authentication > Sign In / Providers >
  "Allow new users to sign up"). It was still on when read on 2026-12-23. Anyone who
  knows the public address and key can make a login there; such a login sees no
  shop, but nothing in the app needs it.
- Yes or no on D42: only super admin may write to the memberships table directly.
- The owner's shop is on the Starter plan, so it shows one rate column. To try
  wholesale and retail, change its plan to Growth in the super admin area.
- The number of customers per plan (100 on Starter) is not enforced yet; the
  roadmap has that in M4.
- The drop-down fault above is fixed on the live site since 2026-12-15. Look once
  at each shop's plan and status: one may have been saved wrongly before. (On
  2026-12-15 nobody had a role in a shop, so there is no wrong role to fix.)
- Dropped and slow page loads, measured from the owner's PC on 2026-12-15. That
  PC's internet provider reaches our address through Paris (about 200 ms a trip),
  but cloudflare.com through Delhi (65 ms). Our address dropped 12 of 100 loads,
  cloudflare.com 0 of 25. A page that Cloudflare answers without running our code
  was dropped as often as the login page (4 of 25 each), so the app is not the
  cause. If a page does not open, reload it. The route changes by itself: on
  2026-12-16 the same PC went through Marseille and lost 0 of 60 loads.
  - Are customers affected? On a phone with mobile data, open
    https://rozana.rozana.workers.dev/cdn-cgi/trace: the letters after `colo=`
    name the city (CDG is Paris, DEL Delhi, BOM Mumbai).
  - Proposal for the slow part only: the app then also runs in Paris, far from the
    database in Mumbai, and a storefront takes 1 to 1.6 seconds to start
    answering. `"placement": { "region": "aws:ap-south-1" }` in wrangler.jsonc
    runs it next to the database. Measure again afterwards. It does not stop the
    dropped loads. To compare with (2026-12-16, one open connection, 15 loads each,
    middle value): static file 211 ms, login page 229 ms, storefront with one
    question to the database 369 ms. The screens after login ask several.
- Supabase's free plan pauses a project after a week without use. On 2026-12-14
  the database did not answer, most likely for that reason, so no login could
  work; on 2026-12-15 it answered again. Use the app every few days, or move to
  Supabase Pro (O4).
- Log in on the live site (https://rozana.rozana.workers.dev/login) with the
  super admin account and open /admin. Logins there are separate from
  localhost. The live site uses the development Supabase project for now.
- Friend's access: their GitHub username (for a write-access invite to the
  repo) and a Supabase organisation invite (CONTRIBUTING.md, "Access"). A login for
  the app is made in the app: a shop's People and logins.
- The repository is public, so docs/ (pricing, go-to-market, research,
  decisions) is readable by anyone. Make it private before it matters:
  `gh repo edit Sengrar/rozana --visibility private --accept-visibility-change-consequences`.
- Protect main on GitHub (pull request + green CI required) before inviting
  anyone: whatever reaches main now goes live by itself.
- Log in again at http://app.localhost:3000/login: logins are per address, so the
  old localhost:3000 login does not carry over.
- Both logins are super admin: Super admin > People shows it. Remove the second one if
  it should not be. To try the app as a shop's owner, staff or delivery boy, add a
  person with another mobile number.
- Open http://<your-shop>.localhost:3000 for a shop you created, to see its
  storefront placeholder.
- A domain on Cloudflare is needed for shop subdomains (docs/DEPLOY.md, "Adding
  the domain"). Workers Paid ($5/month) only if the live site starts showing
  Error 1102 (free plan: 10 ms CPU per request; not seen so far).
- Website add-on prices and the open points in D30 (domain renewal, what happens
  when a subscription lapses).
- The Supabase CLI is not set up yet; step 5 or 6 will need it for migrations
  and generated database types.
- The project folder name contains "&", which breaks npm's Windows shims (`npx`).
  package.json scripts work around it; renaming the folder would remove it.
- `next dev` may add a managed Next.js block to AGENTS.md when it detects a coding
  agent (set `agentRules: false` in next.config.ts to stop it).
- Pilot bakery facts not collected yet (docs/PILOT.md). Needed before M1 steps
  5-6, and to confirm the unit list in D35.
- Other PROPOSED items in docs/DECISIONS.md (D19-D26, D31-D36, D38-D43) need a
  yes or no.

## Session log (newest first)
- 2026-12-23: Pull request #11 merged (and #10 with it); live by itself (version
  b9e6a99d) and checked live.
- 2026-12-23: The owner found that one number can be the owner's and a customer's in one
  shop. Built 0006 (D43), pull request #11. The owner ran 0006; `npm test` 236/236.
- 2026-12-23: Pull request #9 merged (and #8 with it); live by itself (version
  09565363) and checked live.
- 2026-12-19: 0005 is on the Supabase project; `npm test` 219/219, the same rows
  before and after. Waiting for the owner's yes to merge pull request #9.
- 2026-12-17: Changing your own password now also works on a phone that logged in
  long ago; the local test database runs scripts with a hosted project's rights.
- 2026-12-16: The owner found that adding someone to a shop needs Supabase. Built
  people and logins (0005, D40, D41). Pull request opened.
- 2026-12-16: Pull request #7 merged (and #6 with it); live by itself (version
  f253b24d) and checked live.
- 2026-12-16: M1 step 4 built: customers and rate lists (0004, D38, D39). Pull
  request #7 opened. The owner ran 0004 on the Supabase project; `npm test` 139/139.
- 2026-12-15: Pull request #5 merged. The owner connected Cloudflare to GitHub, so
  that merge went live by itself (version eab111eb) and was checked live.
- 2026-12-15: The owner ran 0003 on the Supabase project; `npm test` 33/33. The
  table was still missing after two earlier tries (cause not known), so
  docs/DEPLOY.md now says how to run a migration and check that it arrived.
  Deploys now stop when the Supabase settings are missing or wrong.
- 2026-12-15: M1 step 3 built: products (0003, D35), rule tests that need no keys
  (D36), and a fix for super admin drop-downs that jumped back. Pull request
  opened. Found: the Supabase project did not answer for a while (free plan
  pause, most likely), and Windows now blocks the Cloudflare build on the owner's
  PC. 0002 is on the Supabase project.
- 2026-12-11: Pull requests #2 and #3 merged; deployed (version 19340fac) and
  checked live.
- 2026-12-11: M1 step 2 built: installable app (manifest per address, icons,
  install help; D34). Pull request opened on top of step 1.
- 2026-12-10: M1 step 1 built: shop app shell with tabs, Today screen, support
  mode, login routing (D33). Pull request opened.
- 2026-11-20: M0 step 6 done: deployed to https://rozana.rozana.workers.dev and
  checked live. wrangler.jsonc now sets workers_dev on and preview_urls off.
- 2026-11-20: Project put under git and pushed to a new public repo
  (Sengrar/rozana) with a contributor guide, PR template and CI, for a second
  developer joining.
- 2026-11-10: M0 step 6 prepared: Cloudflare build works and was tested
  locally; secret key moved to .env.secrets; docs/DEPLOY.md written (D31, D32).
  Waiting for the owner's Cloudflare login to go live.
- 2026-11-10: M0 step 5 done: tenant isolation test passes (11/11). Real shop
  storefront and switched-off shop checked for step 4.
- 2026-11-10: Owner asked for the full product (apps, website add-on, extras).
  Decisions D27-D30, roadmap expanded. M0 step 4 built (host routing, storefront
  placeholder, shop not-found).
- 2026-11-10: M0 step 3 built (shop list, new shop, plan/status/trial edit,
  people per shop via 0002, login shows current account).
- 2026-11-10: M0 step 2 built (login, role guard, /account, /admin shell; D25, O5).
- 2026-11-10: M0 step 1 done (app scaffold, Supabase helpers, versions D19-D24).
- 2026-11-10: Owner answered scope questions. M0 migration written.
- 2026-11-10: Research and planning session.
