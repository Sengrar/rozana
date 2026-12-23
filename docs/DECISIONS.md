# DECISIONS

Status key: PROPOSED = suggested, owner has not confirmed yet.
CONFIRMED = owner agreed. Change a confirmed decision only with the owner's say.
Add new entries at the bottom with a date and a one-line reason.

## Product
- D1 PROPOSED: Core feature is the daily repeat-order loop
  (standing order -> evening edits -> packing list -> route -> collection -> ledger).
  Reason: no competitor under ₹2,000/month combines these.
- D2 CONFIRMED: Launch vertical is daily-supply wholesalers (bakery, dairy, eggs,
  water, vegetables). Architecture stays multi-tenant and generic.
  Reason: a narrow pitch sells; a generic "for every shop" pitch does not.
- D3 PROPOSED: Four surfaces: super admin, merchant admin, delivery, customer.
- D4 PROPOSED: No per-order commission, ever. Flat subscription only.
  Reason: per-order fees are a top complaint against competitors.

## Tech
- D5 PROPOSED: Next.js (App Router) + TypeScript + Tailwind.
- D6 CONFIRMED: Supabase Postgres + Auth + Storage. tenant_id on every table,
  row-level security on every table.
- D7 PROPOSED: Host on Cloudflare, not Vercel.
  Reason: Vercel's free plan forbids commercial use; Cloudflare's allows it.
- D8 CONFIRMED (revised 2026-11-10): Installable web app (PWA) from day one.
  At M4, publish one Play Store app under our brand that wraps the same web app,
  for merchants and delivery staff. Customers use the merchant's storefront as
  an installable PWA. A separately branded Play Store app per merchant is a
  paid add-on later. Reason: one codebase; per-merchant listings each need
  their own build, review and updates.
- D9 PROPOSED: Tenant per subdomain. Custom domain is a Pro plan feature.
- D10 PROPOSED: Theming through per-tenant tokens only
  (colours, logo, font pair, layout preset).

## Money
- D11 PROPOSED: The platform never holds merchants' money.
  MVP: merchant's own UPI QR, cash on delivery, credit ledger.
  Later: merchant connects their own Razorpay account.
  Reason: only RBI-authorised payment aggregators may handle merchant funds.
- D12 PROPOSED: SaaS subscription collected manually by UPI for the first ~20
  merchants; plan switched in super admin. Razorpay Subscriptions after that.
- D13 PROPOSED: Trials (15 days), coupons and sales are created only in super admin.

## Messaging and automation
- D14 PROPOSED: WhatsApp click-to-chat links (free) in MVP. WhatsApp Cloud API
  later, with a message quota per plan and paid top-ups.
- D15 PROPOSED: Self-hosted n8n behind the scenes for automation add-ons.
  Customers never see or edit workflows.
  OPEN: email license@n8n.io to confirm storing client credentials on our
  instance is covered, before selling any automation.
- D16 CONFIRMED 2026-11-10: Three order types in one orders table: standing
  (generated nightly), one-time (any future date), same-day (accepted until a
  time the merchant sets). Every order records its source: standing, storefront,
  public link, or entered by merchant (phone orders).
- D17 CONFIRMED 2026-11-10: Each tenant has a public store link and a printable
  QR poster. New customers self-register with a phone number and see retail
  prices. Merchant approval is required for wholesale prices or credit; until
  then orders are prepaid or cash on delivery.
- D18 CONFIRMED 2026-11-10: Build tool is Claude Code in the project folder.

## Build setup (M0)
- D19 PROPOSED 2026-11-10: Versions: Next.js 16.4.6, React 19.3.1, TypeScript 5.9,
  Tailwind CSS 4.3.5, ESLint 10, Prettier 3.9, @supabase/ssr 0.12.7,
  @supabase/supabase-js 2.119.0. Deploy (step 6): @opennextjs/cloudflare 1.20.16,
  wrangler 4.159.0. Reason: latest stable on 2026-11-10; the Cloudflare adapter
  needs Next.js 16.4.5+ (Next.js security release of 3 Nov 2026).
- D20 PROPOSED 2026-11-10: Use `middleware.ts` (edge runtime), not Next.js 16's
  `proxy.ts`. Reason: the Cloudflare adapter marks `proxy.ts` as experimental;
  `middleware.ts` is deprecated but supported in 16.x. Revisit before Next.js 17.
- D21 PROPOSED 2026-11-10: Next.js Cache Components switched off. Reason: almost
  every page depends on the signed-in user or the shop; it adds Suspense rules
  without a speed gain. Revisit before Next.js 17, where it becomes the default.
- D22 PROPOSED 2026-11-10: Real Next.js + OpenNext adapter on Cloudflare, not
  Cloudflare's new "vinext". Reason: vinext is in beta; the adapter supports every
  Next.js 16 release and keeps us able to move hosts.
- D23 PROPOSED 2026-11-10: Supabase publishable and secret keys, not the legacy
  anon/service_role keys (Supabase retires those by end of 2026). The deployed app
  gets only the publishable key; the secret key is for tests and scripts only.
- D24 PROPOSED 2026-11-10: System fonts only; no web-font download. Reason: Android
  ships Noto Sans Devanagari, so Hindi renders well with zero bytes on slow data.
- D25 PROPOSED 2026-11-10: Staff login is email + password for now; accounts are
  created by us and public sign-up is off in Supabase. Reason: Supabase's built-in
  mailer sends only ~2 emails/hour, so emailed login links need our own SMTP first.
  Customer login (O3) is decided separately in M1.
  Changed 2026-12-16: how people get a login is now D40. Public sign-up turned out
  to be still on in the Supabase project; nothing in the app needs it, so the owner
  switches it off.
- D26 PROPOSED 2026-11-10: Migration 0002 adds two super-admin functions:
  admin_list_members (a shop's people with emails) and admin_set_member (give an
  existing login a role in a shop). Functions only; no table or policy changes.
  Reason: the app cannot read auth.users, and the secret key stays out of the app.
  Since D40 the app no longer uses them; a later migration can remove them.

## Product scope (owner's answers, 2026-11-10)
- D27 CONFIRMED 2026-11-10 (closes O3): Customers log in by opening the shop's
  link or a personal link the shop sends on WhatsApp; that phone stays logged in.
  No OTP, no SMS cost. New customers give name and phone; credit and wholesale
  prices still need the shop's approval (D17). Reason: GTM promise "it opens from
  a WhatsApp link, nothing to install".
- D28 CONFIRMED 2026-11-10 (closes O5): One app for all shops at app.<domain>,
  used by owners, staff and delivery boys (one install; matches the Play Store
  wrapper in D8). Customers use <shop>.<domain>. The main domain is our own
  website; login and super admin move to app.<domain>.
- D29 CONFIRMED 2026-11-10: Finish M0 (subdomains, isolation test, Cloudflare
  deploy) before M1. Then build milestone by milestone, showing the owner each step.
  The "mobile app" is the installable web app of D8, for owners and customers.
- D30 CONFIRMED 2026-11-10: Website add-on, sold for a one-time fee in three tiers;
  offers can apply. Mini: one page on the shop's address (about, timings, map,
  rate list, photos, WhatsApp/call buttons). Pro website: Mini + custom domain +
  enquiry form. Mini and Pro website on any plan. Ultra: website joined to the
  platform; needs the Pro plan or higher. Prices to be set in PRICING.md.
  Claude's reading of the owner's words; correct it if wrong.
  Open: who pays the custom domain's yearly renewal; what happens to a website
  when the subscription lapses or the plan drops below Pro.

## Deploy (M0 step 6)
- D31 PROPOSED 2026-11-10: Until the domain exists, the live site runs on
  workers.dev with everything on one address (shops at /shop/<shop>); the domain
  is switched on later with routes and package.json "rootDomain" (docs/DEPLOY.md).
  No page cache (pages render on request). Deploys go through
  scripts/cloudflare.mjs. Reason: the adapter copies all .env files into the
  uploaded site, so the script blocks secrets, and the "&" in the folder name
  breaks the adapter's way of starting wrangler on Windows.
- D32 PROPOSED 2026-11-10: The Supabase secret key lives only in .env.secrets
  (tests), never in .env.local. Reason: .env.local is copied into the live site.
- D37 CONFIRMED 2026-12-15: The live site deploys itself. Cloudflare builds and
  uploads every merge to `main`; the owner connected the repository. New
  migrations are run before merging. `npm run cf:deploy` stays as a fallback and
  stops when the Supabase settings are missing or wrong.
  Reason: Windows blocks the build on the owner's PC, and nobody needs Cloudflare
  access to ship a change.

## Shop app (M1)
- D33 PROPOSED 2026-12-10: Each shop's app lives at app.<domain>/m/<shop>.
  Owners and staff get five tabs (Today, Orders, Customers, Products, More);
  delivery boys get Route and More. After login, a person with one shop goes
  straight into it; with several, to a shop list. A super admin can open any
  shop's app in "support" mode to help a merchant, without being a member.
  Customers never enter it; they are sent to the shop's storefront.
  Reason: one installable app for all shops (D28), and support in Hindi means
  seeing exactly what the merchant sees.
- D34 PROPOSED 2026-12-11: The app installs from a web app manifest made per
  address: app.<domain> installs the shop app (opens at /start); each
  <shop>.<domain> installs that shop's storefront under its own name; our main
  website is not installable. No service worker (offline cache) yet: browsers
  no longer need one to install, and a wrong cache can show people stale
  orders. Offline comes with the delivery screen (M2). Icons are drawn in
  scripts/make-icons.mjs.
- D35 PROPOSED 2026-12-15: Products (migration 0003). A name in Hindi or in
  English is enough. Units come from a fixed list: piece, packet, dozen, kg,
  litre, crate, tray, can, box, bag. The same name may be used once per unit
  (milk by the packet and milk by the crate are two products). A product is
  never deleted, only switched off, so old orders and bills keep it. Owners,
  staff and super admin can add and change; delivery can only read; customers
  see nothing until the storefront step. Rates come with the price lists;
  photos are their own step. The unit list is to be checked with the pilot
  bakery (docs/PILOT.md).
  Reason: quick to fill in on a phone, and a fixed unit list lets the packing
  list add up quantities.
- D36 PROPOSED 2026-12-15: Who-can-do-what is also tested in a local Postgres
  inside the test run (`npm run test:db`, PGlite 0.6.3, development only).
  Reason: it needs no keys, so it runs on every pull request and covers every
  role. `npm test` still proves the isolation on the real Supabase project.
- D38 PROPOSED 2026-12-16: Customers (migration 0004). One name, in any language;
  mobile number and address can be left empty. Each customer is a shop or a
  household, and is on one rate list. Within a shop a mobile number belongs to one
  customer; two customers without a number must differ in name or address. Like
  products they are switched off, never deleted. Only owners, staff and super
  admin see them; the delivery screen and the storefront will open just what those
  people need.
  Reason: quick to copy from a register, and the same person entered twice would
  split the khata.
- D39 PROPOSED 2026-12-16: Rates (migration 0004). A rate is for one unit of a
  product and can be left empty. Every shop has one rate list; plans with the
  "price_lists" feature (Growth, Pro) have two, wholesale and retail. A new shop
  customer starts on wholesale and a household on retail, and the merchant can
  change it. A list stays when the plan changes. The rate list saves only the boxes
  that were changed, and refuses an unclear rate such as "52,50" instead of
  guessing. Special rates for single customers are not built: ask the pilot bakery
  first (docs/PILOT.md). The tables allow more lists later.
  Reason: PRICING.md sells separate lists from Growth up, and rates change often, so
  they must be quick and hard to get wrong.

## People and logins (M1)
- D40 PROPOSED 2026-12-16: People and their logins are managed in the app
  (migration 0005); nobody opens Supabase for it. The owner asked for this on
  2026-12-16.
  Who manages whom: super admin everyone in every shop, a shop's owner the staff
  and delivery boys of that shop, everyone else nobody. Nobody changes their own
  role. A shop's owner cannot give a new password to someone whose login also
  works in another shop.
  How: the admin enters a name, a mobile number (or an email) and the role. The app
  makes a secret link to send on WhatsApp; the person opens it and chooses a
  password that nobody else knows. A link works once, for 7 days (1 day for a new
  password), and a new link ends the old one. They log in with the mobile number.
  Password forgotten: the same way, a new link. People who leave are switched off,
  not deleted. Staff and delivery logins count against the plan, invited people too.
  Good to know: switching someone off works at once (a lost phone, for example). A
  new password logs the other phones out within an hour. One login can work in two
  shops, and then whoever knows its password can open both.
  Reason: it works like the customers' WhatsApp link (D27), costs no SMS, and many
  delivery boys have no email.
- D41 PROPOSED 2026-12-16: Logins are made by functions inside the database that
  check who is asking, not by the app with Supabase's secret key.
  Reason: that key opens every shop's data, so it stays out of the app and out of
  Cloudflare (D23, D32). Supabase's own login by phone needs a paid SMS service, so
  a number is kept as the login `<number>@mobile.invalid`, an address that cannot
  exist; people only ever see the number.
  Risk: the functions write to Supabase's own login tables, which Supabase may
  change one day. `npm test` makes such a login and uses it on the real project, so
  it shows; logins that exist already would keep working.
- D42 PROPOSED 2026-12-16, NOT DONE, needs the owner's yes because it changes a rule
  of 0001: only super admin may write to `memberships` directly. Today a shop's
  owner may too, so somebody with programming skills could give themselves more
  logins than the plan allows, or make a second owner, in their own shop. They
  cannot reach another shop. The app does not need the rule since D40.
- D43 DECIDED by the owner 2026-12-23: in one shop, a mobile number cannot be both the
  owner's and a customer's (migration 0006, checked in the database).
  PROPOSED with it: the same for staff and delivery boys, because a number is also the
  login, and a login has one role per shop.
  Who is switched off does not count, so a delivery boy who left can become a customer.
  Someone who works in the shop and also buys there: enter them as a customer without a
  number. The same number may be a customer in one shop and work in another.

## Open decisions
- O1 Brand name (short, Hindi, easy to say on the phone)
- O2 Final plan prices after testing with the first five merchants
- O3 Login method for customers: decided 2026-11-10, see D27
- O4 When to move Supabase from Free to Pro (proposal: before first paying merchant)
- O5 Where merchant and delivery screens live: decided 2026-11-10, see D28