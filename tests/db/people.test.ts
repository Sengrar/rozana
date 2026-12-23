/**
 * The people of a shop and their logins: who may manage whom, and that nobody
 * can take over someone else's login
 * (supabase/migrations/0005_people_and_logins.sql).
 * Runs in a local Postgres: no keys needed. See two-shops.ts for the people.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { runAs, type Outcome, type Who } from "./local-db";
import {
  createTwoShops,
  customer,
  delivery,
  DUPLICATE,
  NOT_ALLOWED,
  owner,
  ownerOfB,
  RULE_BROKEN,
  setPlan,
  SHOP_A,
  SHOP_B,
  staff,
  superAdmin,
} from "./two-shops";

// The errors 0005 raises itself.
const PLAN_FULL = "RZ001";
const USED_ELSEWHERE = "RZ003";
const LINK_DEAD = "RZ004";
const ALREADY_HERE = "RZ005";
const BAD_PASSWORD = "RZ006";
const LOGIN_TAKEN = "RZ007";

const GOOD = "doodh-aur-bread";
const OTHER = "naya-password-9";
const RAJU = "9876543210@mobile.invalid";
const outsiders: Who[] = [staff, delivery, customer, ownerOfB, "visitor"];
const emails = new Map([
  [owner, "owner@a.test"],
  [staff, "staff@a.test"],
  [delivery, "delivery@a.test"],
  [customer, "customer@a.test"],
  [ownerOfB, "owner@b.test"],
  [superAdmin, "admin@us.test"],
]);

type Person = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: string;
  status: string;
  login: string | null;
  is_me: boolean;
  can_manage: boolean;
  can_reset: boolean;
};

let db: PGlite;

beforeAll(async () => {
  db = await createTwoShops();
}, 60_000);

afterAll(async () => {
  await db?.close();
});

// Every test starts with the same six people, each with the password "old",
// on a plan with 3 staff and 3 delivery logins.
beforeEach(async () => {
  const known = [...emails.keys()].map(({ userId }) => `'${userId}'`);
  await db.exec(`
    delete from public.people;
    delete from auth.sessions;
    delete from auth.users where id not in (${known.join(", ")});
    delete from public.platform_admins
      where user_id <> '${superAdmin.userId}';
    delete from public.memberships;
    insert into public.memberships (tenant_id, user_id, role) values
      ('${SHOP_A}', '${owner.userId}', 'merchant_admin'),
      ('${SHOP_A}', '${staff.userId}', 'merchant_staff'),
      ('${SHOP_A}', '${delivery.userId}', 'delivery'),
      ('${SHOP_A}', '${customer.userId}', 'customer'),
      ('${SHOP_B}', '${ownerOfB.userId}', 'merchant_admin');
  `);
  for (const [{ userId }, email] of emails) {
    await db.query(
      `update auth.users set email = $2, raw_user_meta_data = null,
         encrypted_password =
           extensions.crypt('old', extensions.gen_salt('bf', 4))
       where id = $1`,
      [userId, email],
    );
  }
  await setPlan(db, SHOP_A, "growth");
  await setPlan(db, SHOP_B, "growth");
});

// ---------- What the app calls ----------

function list(who: Who, shop = SHOP_A) {
  return runAs<Person>(db, who, "select * from public.list_people($1)", [shop]);
}

async function find(name: string, who: Who = superAdmin, shop = SHOP_A) {
  const { rows } = await list(who, shop);
  const person = rows.find((row) => row.name === name);
  if (!person) throw new Error(`${name} is not on the list`);
  return person;
}

type NewPerson = {
  name?: string;
  phone?: string | null;
  email?: string | null;
  role?: string;
  shop?: string;
};

/** Adds Raju, a delivery boy of shop A, unless told otherwise. */
function add(who: Who, person: NewPerson = {}) {
  const defaultPhone = person.email ? null : "9876543210";
  return runAs<{ person_id: string; token: string }>(
    db,
    who,
    "select * from public.add_person($1, $2, $3, $4, $5)",
    [
      person.shop ?? SHOP_A,
      person.name ?? "Raju",
      person.phone === undefined ? defaultPhone : person.phone,
      person.email ?? null,
      person.role ?? "delivery",
    ],
  );
}

/** Adds someone and gives back their link, or fails the test. */
async function invite(who: Who, person: NewPerson = {}) {
  const { rows, code } = await add(who, person);
  expect(code).toBeNull();
  return rows[0];
}

function change(who: Who, person: Person, to: Partial<Person>) {
  const next = { ...person, ...to };
  return runAs<{ new_login: boolean }>(
    db,
    who,
    "select public.change_person($1, $2, $3, $4, $5) as new_login",
    [person.id, next.name, next.phone, next.email, next.role],
  );
}

const setActive = (who: Who, id: string, active: boolean) =>
  runAs(db, who, "select public.set_person_active($1, $2)", [id, active]);

const remove = (who: Who, id: string) =>
  runAs(db, who, "select public.remove_person($1)", [id]);

const makeLink = (who: Who, id: string) =>
  runAs<{ token: string }>(
    db,
    who,
    "select public.make_person_link($1) as token",
    [id],
  );

const read = (token: string) =>
  runAs<Record<string, unknown>>(
    db,
    "visitor",
    "select * from public.read_person_link($1)",
    [token],
  );

const choosePassword = (token: string, password: string) =>
  runAs<{ login: string }>(
    db,
    "visitor",
    "select public.use_person_link($1, $2) as login",
    [token, password],
  );

const joinWithLogin = (who: Who, token: string) =>
  runAs<{ slug: string }>(
    db,
    who,
    "select public.join_with_login($1) as slug",
    [token],
  );

// ---------- What is really stored ----------

/** Would this name and password open a login? */
async function canLogIn(login: string, password: string) {
  const { rows } = await db.query(
    `select id from auth.users
     where lower(email) = lower($1)
       and encrypted_password = extensions.crypt($2, encrypted_password)`,
    [login, password],
  );
  return rows.length === 1;
}

async function roleIn(shop: string, who: { userId: string }) {
  const { rows } = await db.query<{ role: string; is_active: boolean }>(
    `select role, is_active from public.memberships
     where tenant_id = $1 and user_id = $2`,
    [shop, who.userId],
  );
  return rows[0] ?? null;
}

async function userOf(login: string) {
  const { rows } = await db.query<{ id: string }>(
    "select id from auth.users where email = $1",
    [login],
  );
  return { userId: rows[0].id };
}

const giveRole = (shop: string, who: { userId: string }, role: string) =>
  db.query(
    "insert into public.memberships (tenant_id, user_id, role) values ($1, $2, $3)",
    [shop, who.userId, role],
  );

const codes = (results: Outcome<unknown>[]) => results.map((r) => r.code);

describe("who may manage whom", () => {
  it("only the shop's owner and super admin see the people", async () => {
    for (const who of [owner, superAdmin]) {
      const names = (await list(who)).rows.map((person) => person.name);
      expect(names).toEqual(["delivery", "owner", "staff"]);
    }
    for (const who of outsiders) {
      expect((await list(who)).code).toBe(NOT_ALLOWED);
    }
  });

  it("the list says what the person looking may do", async () => {
    const rights = async (who: Who) =>
      Object.fromEntries(
        (await list(who)).rows.map((person) => [
          person.name,
          [person.is_me, person.can_manage, person.can_reset],
        ]),
      );
    expect(await rights(owner)).toEqual({
      owner: [true, false, false],
      staff: [false, true, true],
      delivery: [false, true, true],
    });
    expect(await rights(superAdmin)).toEqual({
      owner: [false, true, true],
      staff: [false, true, true],
      delivery: [false, true, true],
    });
  });

  it("an owner adds staff and delivery boys, a super admin owners too", async () => {
    const addOneOfEach = async (who: Who) =>
      codes([
        await add(who, { phone: "9000000001", role: "delivery" }),
        await add(who, { phone: "9000000002", role: "merchant_staff" }),
        await add(who, { phone: "9000000003", role: "merchant_admin" }),
        await add(who, { phone: "9000000004", role: "customer" }),
      ]);
    expect(await addOneOfEach(owner)).toEqual([
      null,
      null,
      NOT_ALLOWED,
      NOT_ALLOWED,
    ]);
    await db.exec("delete from public.people");
    expect(await addOneOfEach(superAdmin)).toEqual([
      null,
      null,
      null,
      NOT_ALLOWED,
    ]);
  });

  it("nobody else can add, change, switch, remove or make a link", async () => {
    const waiting = await invite(owner);
    const boy = await find("delivery");
    for (const who of outsiders) {
      expect(
        codes([
          await add(who, { phone: "9000000001" }),
          await change(who, boy, { name: "Changed" }),
          await setActive(who, boy.id, false),
          await remove(who, waiting.person_id),
          await makeLink(who, boy.id),
          await makeLink(who, waiting.person_id),
        ]),
      ).toEqual(Array(6).fill(NOT_ALLOWED));
    }
    expect(await roleIn(SHOP_A, delivery)).toEqual({
      role: "delivery",
      is_active: true,
    });
  });

  it("an owner cannot touch another owner, or make one", async () => {
    await db.query(
      "update public.memberships set role = 'merchant_admin' where user_id = $1",
      [staff.userId],
    );
    const partner = await find("staff");
    expect(partner.role).toBe("merchant_admin");
    const boy = await find("delivery");
    expect(
      codes([
        await change(owner, partner, { role: "delivery" }),
        await setActive(owner, partner.id, false),
        await makeLink(owner, partner.id),
        await change(owner, boy, { role: "merchant_admin" }),
      ]),
    ).toEqual(Array(4).fill(NOT_ALLOWED));
    expect(
      (await change(superAdmin, partner, { role: "delivery" })).code,
    ).toBeNull();
  });

  it("someone who was made an owner another way counts as one at once", async () => {
    const boy = await find("delivery"); // the list now says "delivery"
    await db.query(
      "update public.memberships set role = 'merchant_admin' where user_id = $1",
      [delivery.userId],
    );
    expect(
      codes([
        await makeLink(owner, boy.id),
        await setActive(owner, boy.id, false),
      ]),
    ).toEqual([NOT_ALLOWED, NOT_ALLOWED]);
  });

  it("nobody changes their own role or switches themselves off", async () => {
    await giveRole(SHOP_A, superAdmin, "merchant_admin");
    for (const [who, name] of [
      [owner, "owner"],
      [superAdmin, "admin"],
    ] as const) {
      const me = await find(name);
      expect(
        codes([
          await change(who, me, { role: "delivery" }),
          await setActive(who, me.id, false),
          await makeLink(who, me.id),
        ]),
      ).toEqual(Array(3).fill(NOT_ALLOWED));
    }
  });

  it("the building blocks cannot be called from outside", async () => {
    const boy = await find("delivery");
    const blocks: [string, unknown[]][] = [
      ["login_name($1, null)", ["9876543210"]],
      ["link_fingerprint($1)", ["x"]],
      ["may_manage($1, 'delivery')", [SHOP_A]],
      ["may_change_login($1, $2)", [SHOP_A, delivery.userId]],
      ["sync_people($1)", [SHOP_A]],
      ["check_login_limit($1, 'delivery', null)", [SHOP_A]],
      ["person_to_manage($1)", [boy.id]],
      ["check_person_number($1, '9876543210')", [SHOP_A]],
    ];
    for (const who of [owner, superAdmin, "visitor"] as Who[]) {
      for (const [call, params] of blocks) {
        const result = await runAs(db, who, `select public.${call}`, params);
        expect(result.code, call).toBe(NOT_ALLOWED);
      }
    }
  });

  it("the table can only be read, and never the link's fingerprint", async () => {
    await invite(owner);
    const direct = (who: Who, sql: string) => runAs(db, who, sql);
    const names = "select name from public.people";
    for (const who of [owner, superAdmin]) {
      expect((await direct(who, names)).rows).toContainEqual({ name: "Raju" });
      for (const sql of [
        "select link_hash from public.people",
        "select link_made_by from public.people",
        `insert into public.people (tenant_id, name, phone, role)
           values ('${SHOP_A}', 'X', '9000000009', 'delivery')`,
        "update public.people set role = 'merchant_admin'",
        "delete from public.people",
      ]) {
        expect((await direct(who, sql)).code, sql).toBe(NOT_ALLOWED);
      }
    }
    for (const who of [ownerOfB, staff, delivery, customer]) {
      expect(await direct(who, names)).toMatchObject({ rows: [], code: null });
    }
    expect((await direct("visitor", names)).code).toBe(NOT_ALLOWED);
  });
});

describe("joining with a link", () => {
  it("creates the login and the place in the shop", async () => {
    const { token } = await invite(owner);
    expect((await find("Raju")).status).toBe("waiting");
    expect((await read(token)).rows).toEqual([
      {
        kind: "join",
        shop_name: "Shop A",
        person_name: "Raju",
        role: "delivery",
        login: RAJU,
        has_login: false,
      },
    ]);

    expect((await choosePassword(token, GOOD)).rows).toEqual([{ login: RAJU }]);
    expect(await canLogIn(RAJU, GOOD)).toBe(true);
    expect(await canLogIn(RAJU, OTHER)).toBe(false);
    expect(await roleIn(SHOP_A, await userOf(RAJU))).toEqual({
      role: "delivery",
      is_active: true,
    });
    expect(await find("Raju", owner)).toMatchObject({
      status: "active",
      login: RAJU,
      can_reset: true,
    });
  });

  it("writes the login the way Supabase's login server needs it", async () => {
    const { token } = await invite(owner);
    await choosePassword(token, GOOD);
    const { rows } = await db.query<Record<string, unknown>>(
      "select * from auth.users where email = $1",
      [RAJU],
    );
    const user = rows[0];
    expect(user).toMatchObject({
      instance_id: "00000000-0000-0000-0000-000000000000",
      aud: "authenticated",
      role: "authenticated",
      is_sso_user: false,
      is_anonymous: false,
      raw_app_meta_data: { provider: "email", providers: ["email"] },
      raw_user_meta_data: { name: "Raju" },
    });
    expect(user.email_confirmed_at).not.toBeNull();
    // The login server reads these as text and fails on a missing value.
    for (const column of [
      "confirmation_token",
      "recovery_token",
      "email_change",
      "email_change_token_new",
      "email_change_token_current",
      "phone_change",
      "phone_change_token",
      "reauthentication_token",
    ]) {
      expect(user[column], column).toBe("");
    }
    const identities = await db.query(
      `select provider_id, provider, email, identity_data
       from auth.identities where user_id = $1`,
      [user.id],
    );
    expect(identities.rows).toEqual([
      {
        provider_id: user.id,
        provider: "email",
        email: RAJU,
        identity_data: {
          sub: user.id,
          email: RAJU,
          email_verified: true,
          phone_verified: false,
        },
      },
    ]);
  });

  it("uses the email when there is no mobile number", async () => {
    const { token } = await invite(owner, { email: "Raju@Example.com" });
    expect((await choosePassword(token, GOOD)).rows).toEqual([
      { login: "raju@example.com" },
    ]);
    expect(await canLogIn("raju@example.com", GOOD)).toBe(true);
  });

  it("works once", async () => {
    const { token } = await invite(owner);
    expect((await choosePassword(token, GOOD)).code).toBeNull();
    expect((await choosePassword(token, OTHER)).code).toBe(LINK_DEAD);
    expect((await read(token)).rows).toEqual([]);
    expect(await canLogIn(RAJU, GOOD)).toBe(true);
  });

  it("wants 8 to 72 characters, and a refused try keeps the link", async () => {
    const { token } = await invite(owner);
    for (const password of ["", "seven77", "x".repeat(73), "प".repeat(25)]) {
      expect((await choosePassword(token, password)).code).toBe(BAD_PASSWORD);
    }
    expect((await choosePassword(token, "x".repeat(72))).code).toBeNull();
  });

  it("stops when a new link is made or the number is corrected", async () => {
    const first = await invite(owner);
    const second = (await makeLink(owner, first.person_id)).rows[0].token;
    expect((await choosePassword(first.token, GOOD)).code).toBe(LINK_DEAD);
    expect((await read(second)).rows).toHaveLength(1);

    const raju = await find("Raju");
    expect((await change(owner, raju, { name: "Raju K" })).code).toBeNull();
    expect((await read(second)).rows).toHaveLength(1);
    const corrected = await change(owner, raju, { phone: "9876543211" });
    expect(corrected.code).toBeNull();
    expect((await choosePassword(second, GOOD)).code).toBe(LINK_DEAD);
  });

  it("stops after 7 days", async () => {
    const { token, person_id } = await invite(owner);
    const waitDays = (days: number) =>
      db.query(
        `update public.people
         set link_expires_at = link_expires_at - make_interval(days => $2)
         where id = $1`,
        [person_id, days],
      );
    await waitDays(6);
    expect((await read(token)).rows).toHaveLength(1);
    await waitDays(1);
    expect((await read(token)).rows).toEqual([]);
    expect((await choosePassword(token, GOOD)).code).toBe(LINK_DEAD);
    expect((await joinWithLogin(customer, token)).code).toBe(LINK_DEAD);
  });

  it("cannot be guessed, and the database does not keep the link", async () => {
    const { token, person_id } = await invite(owner);
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    const { rows } = await db.query<{ link_hash: string }>(
      "select link_hash from public.people where id = $1",
      [person_id],
    );
    expect(rows[0].link_hash).not.toContain(token);
    for (const guess of [rows[0].link_hash, "", "0".repeat(32), person_id]) {
      expect((await choosePassword(guess, GOOD)).code).toBe(LINK_DEAD);
    }
  });
});

describe("someone who already has a login", () => {
  it("keeps their password, whoever invites them", async () => {
    // A shop's owner types the super admin's, or another owner's, email and
    // opens the link themselves.
    for (const email of ["admin@us.test", "owner@b.test"]) {
      const { token } = await invite(owner, { name: email, email });
      expect((await read(token)).rows[0]).toMatchObject({ has_login: true });
      expect((await choosePassword(token, GOOD)).code).toBe(LOGIN_TAKEN);
      expect(await canLogIn(email, "old")).toBe(true);
      expect(await canLogIn(email, GOOD)).toBe(false);
    }
  });

  it("joins by logging in", async () => {
    const { token } = await invite(owner, {
      email: "owner@b.test",
      role: "merchant_staff",
    });
    for (const nobody of ["visitor", "secret"] as const) {
      expect((await joinWithLogin(nobody, token)).code).toBe(NOT_ALLOWED);
    }
    expect((await joinWithLogin(ownerOfB, token)).rows).toEqual([
      { slug: "shop-a" },
    ]);
    expect(await roleIn(SHOP_A, ownerOfB)).toEqual({
      role: "merchant_staff",
      is_active: true,
    });
    expect(await roleIn(SHOP_B, ownerOfB)).toEqual({
      role: "merchant_admin",
      is_active: true,
    });
    expect((await joinWithLogin(superAdmin, token)).code).toBe(LINK_DEAD);
  });

  it("may have been a customer of the shop until now", async () => {
    const { token } = await invite(owner);
    expect((await joinWithLogin(customer, token)).code).toBeNull();
    expect(await roleIn(SHOP_A, customer)).toEqual({
      role: "delivery",
      is_active: true,
    });
  });

  it("an owner who opens a link they made stays the owner", async () => {
    const { token } = await invite(owner);
    expect((await joinWithLogin(owner, token)).code).toBe(ALREADY_HERE);
    expect(await roleIn(SHOP_A, owner)).toEqual({
      role: "merchant_admin",
      is_active: true,
    });
    expect((await read(token)).rows).toHaveLength(1);
  });

  it("who was switched off does not come back through another link", async () => {
    await setActive(owner, (await find("delivery")).id, false);
    const { token } = await invite(owner);
    expect((await joinWithLogin(delivery, token)).code).toBe(ALREADY_HERE);
    expect(await roleIn(SHOP_A, delivery)).toEqual({
      role: "delivery",
      is_active: false,
    });
  });
});

describe("a new password", () => {
  const linkFor = async (who: Who, name: string) =>
    makeLink(who, (await find(name)).id);

  it("replaces the old one and logs the person out everywhere", async () => {
    await db.query("insert into auth.sessions (user_id) values ($1), ($2)", [
      delivery.userId,
      staff.userId,
    ]);
    const { token } = (await linkFor(owner, "delivery")).rows[0];
    expect((await read(token)).rows[0]).toMatchObject({
      kind: "password",
      login: "delivery@a.test",
      has_login: false,
    });
    expect((await choosePassword(token, GOOD)).rows).toEqual([
      { login: "delivery@a.test" },
    ]);
    expect(await canLogIn("delivery@a.test", GOOD)).toBe(true);
    expect(await canLogIn("delivery@a.test", "old")).toBe(false);
    expect(await roleIn(SHOP_A, delivery)).toEqual({
      role: "delivery",
      is_active: true,
    });
    const sessions = await db.query("select user_id from auth.sessions");
    expect(sessions.rows).toEqual([{ user_id: staff.userId }]);
    expect((await choosePassword(token, OTHER)).code).toBe(LINK_DEAD);
  });

  it("link works for one day, and not as a way to join", async () => {
    const { token } = (await linkFor(owner, "delivery")).rows[0];
    const { rows } = await db.query(
      `select link_expires_at between now() + interval '23 hours'
                                  and now() + interval '25 hours' as one_day
       from public.people where link_hash is not null`,
    );
    expect(rows).toEqual([{ one_day: true }]);
    expect((await joinWithLogin(ownerOfB, token)).code).toBe(LINK_DEAD);
  });

  it("an owner cannot get one for someone who also works elsewhere", async () => {
    await giveRole(SHOP_B, delivery, "delivery");
    expect(await find("delivery", owner)).toMatchObject({
      can_manage: true,
      can_reset: false,
    });
    expect((await linkFor(owner, "delivery")).code).toBe(USED_ELSEWHERE);

    const fromUs = (await linkFor(superAdmin, "delivery")).rows[0].token;
    expect((await choosePassword(fromUs, GOOD)).code).toBeNull();
  });

  it("nobody gets one for a super admin's login", async () => {
    await giveRole(SHOP_A, superAdmin, "merchant_staff");
    expect((await linkFor(owner, "admin")).code).toBe(USED_ELSEWHERE);
    await db.query("insert into public.platform_admins (user_id) values ($1)", [
      staff.userId,
    ]);
    expect((await linkFor(superAdmin, "staff")).code).toBe(USED_ELSEWHERE);
  });

  it("a link made earlier dies when the person joins another shop", async () => {
    const trap = (await linkFor(owner, "delivery")).rows[0].token;
    const { token } = await invite(ownerOfB, { shop: SHOP_B });
    expect((await joinWithLogin(delivery, token)).code).toBeNull();
    expect((await read(trap)).rows).toEqual([]);
    expect((await choosePassword(trap, GOOD)).code).toBe(LINK_DEAD);
    expect(await canLogIn("delivery@a.test", "old")).toBe(true);
  });

  it("the rules are asked again when the link is opened", async () => {
    const id = `'${delivery.userId}'`;
    for (const sinceThen of [
      `insert into public.memberships (tenant_id, user_id, role)
         values ('${SHOP_B}', ${id}, 'customer')`,
      `insert into public.platform_admins (user_id) values (${id})`,
    ]) {
      const trap = (await linkFor(owner, "delivery")).rows[0].token;
      await db.exec(sinceThen);
      expect((await choosePassword(trap, GOOD)).code).toBe(LINK_DEAD);
      expect(await canLogIn("delivery@a.test", "old")).toBe(true);
      await db.exec(`
        delete from public.memberships
          where tenant_id = '${SHOP_B}' and user_id = ${id};
        delete from public.platform_admins where user_id = ${id};`);
    }
  });
});

describe("changing a person", () => {
  /** Adds Raju to shop A and lets him choose his password. */
  const rajuJoins = async (person: NewPerson = {}) => {
    const { token } = await invite(owner, person);
    expect((await choosePassword(token, GOOD)).code).toBeNull();
    return find("Raju");
  };

  it("a new mobile number is also the new way to log in", async () => {
    const raju = await rajuJoins();
    expect((await change(owner, raju, { phone: "9123456780" })).rows).toEqual([
      { new_login: true },
    ]);
    const login = "9123456780@mobile.invalid";
    expect(await canLogIn(login, GOOD)).toBe(true);
    expect(await canLogIn(RAJU, GOOD)).toBe(false);
    const { rows } = await db.query("select email from auth.identities");
    expect(rows).toEqual([{ email: login }]);
    expect(await find("Raju")).toMatchObject({ phone: "9123456780", login });
  });

  it("someone who logs in by email keeps doing so when a number is added", async () => {
    const raju = await rajuJoins({ email: "raju@example.com" });
    expect((await change(owner, raju, { phone: "9123456780" })).rows).toEqual([
      { new_login: false },
    ]);
    expect(await canLogIn("raju@example.com", GOOD)).toBe(true);

    const now = await find("Raju");
    expect((await change(owner, now, { email: null })).rows).toEqual([
      { new_login: true },
    ]);
    expect(await canLogIn("9123456780@mobile.invalid", GOOD)).toBe(true);
  });

  it("cannot take a number or email someone else logs in with", async () => {
    const raju = await rajuJoins();
    const inB = await invite(ownerOfB, { shop: SHOP_B, phone: "9123456780" });
    await choosePassword(inB.token, OTHER);
    expect(
      codes([
        await change(owner, raju, { phone: "9123456780" }),
        await change(owner, raju, { phone: null, email: "admin@us.test" }),
      ]),
    ).toEqual([LOGIN_TAKEN, LOGIN_TAKEN]);
    expect(await canLogIn(RAJU, GOOD)).toBe(true);
    expect(await canLogIn("9123456780@mobile.invalid", OTHER)).toBe(true);
    expect((await find("Raju")).phone).toBe("9876543210");
  });

  it("a login used in two shops stays as it is, the name can change", async () => {
    const raju = await rajuJoins();
    await giveRole(SHOP_B, await userOf(RAJU), "delivery");
    const number = await change(owner, raju, { phone: "9123456780" });
    expect(number.code).toBe(USED_ELSEWHERE);
    expect((await change(owner, raju, { name: "Raju K" })).code).toBeNull();
    expect(await canLogIn(RAJU, GOOD)).toBe(true);
  });

  it("changes the role at once", async () => {
    const boy = await find("delivery");
    const promoted = await change(owner, boy, { role: "merchant_staff" });
    expect(promoted.code).toBeNull();
    expect(await roleIn(SHOP_A, delivery)).toEqual({
      role: "merchant_staff",
      is_active: true,
    });
  });

  it("needs a number or an email, and each only once per shop", async () => {
    const raju = await rajuJoins();
    expect((await change(owner, raju, { phone: null })).code).toBe(RULE_BROKEN);
    const sameNumber = await add(owner, { name: "Raju 2" });
    expect(sameNumber).toMatchObject({
      code: DUPLICATE,
      rule: "people_tenant_phone_key",
    });
    const sameEmail = await add(owner, { email: "STAFF@a.test" });
    expect(sameEmail).toMatchObject({
      code: DUPLICATE,
      rule: "people_tenant_email_key",
    });
    expect((await add(ownerOfB, { shop: SHOP_B })).code).toBeNull();
    for (const wrong of [
      { phone: "12345" },
      { phone: null, email: "not an email" },
      { phone: null, email: "9000000001@mobile.invalid" },
      { phone: "9000000001", name: "" },
    ]) {
      expect((await add(owner, wrong)).code).toBe(RULE_BROKEN);
    }
  });
});

describe("switching off", () => {
  const seesProducts = async (who: Who) =>
    (await runAs(db, who, "select id from public.products")).rows.length > 0;

  it("shuts the shop for that person, and on opens it again", async () => {
    await db.exec(`
      delete from public.products;
      insert into public.products (tenant_id, name_en, unit)
        values ('${SHOP_A}', 'Bread', 'packet')`);
    const boy = await find("delivery");
    expect(await seesProducts(delivery)).toBe(true);
    expect((await setActive(owner, boy.id, false)).code).toBeNull();
    expect(await seesProducts(delivery)).toBe(false);
    expect((await find("delivery")).status).toBe("off");
    expect((await setActive(owner, boy.id, true)).code).toBeNull();
    expect(await seesProducts(delivery)).toBe(true);
  });

  it("is for people who joined; the others come off the list", async () => {
    const { person_id, token } = await invite(owner);
    expect((await setActive(owner, person_id, false)).code).toBe(NOT_ALLOWED);
    const boy = await find("delivery");
    expect((await remove(owner, boy.id)).code).toBe(NOT_ALLOWED);
    expect((await remove(owner, person_id)).code).toBeNull();
    expect((await choosePassword(token, GOOD)).code).toBe(LINK_DEAD);
  });
});

describe("the plan's number of logins", () => {
  it("counts who joined or was invited, not who is switched off", async () => {
    await setPlan(db, SHOP_A, "starter"); // 1 staff and 1 delivery login
    expect(await add(owner)).toMatchObject({ code: PLAN_FULL, detail: "1" });

    const boy = await find("delivery");
    await setActive(owner, boy.id, false);
    const { person_id } = await invite(owner);
    expect(
      codes([
        await add(owner, { phone: "9000000001" }),
        await setActive(owner, boy.id, true),
        await change(owner, await find("staff"), { role: "delivery" }),
      ]),
    ).toEqual(Array(3).fill(PLAN_FULL));

    await remove(owner, person_id);
    expect((await setActive(owner, boy.id, true)).code).toBeNull();
  });

  it("does not limit owners, nor anyone on a plan without a limit", async () => {
    await setPlan(db, SHOP_A, "starter");
    const partner = { phone: "9000000001", role: "merchant_admin" };
    expect((await add(superAdmin, partner)).code).toBeNull();
    await setPlan(db, SHOP_A, "pro");
    for (let n = 1; n <= 5; n++) {
      const { code } = await add(owner, { phone: `900000010${n}` });
      expect(code).toBeNull();
    }
  });
});

describe("super admin's list of everyone", () => {
  type Found = {
    user_id: string | null;
    login: string;
    name: string;
    is_super_admin: boolean;
    last_sign_in_at: string | null;
    shops: {
      slug: string;
      role: string;
      is_active: boolean;
      person_id: string | null;
    }[];
  };
  const search = (who: Who, text: string | null) =>
    runAs<Found>(db, who, "select * from public.find_people($1)", [text]);

  it("finds people by name, number, email or shop", async () => {
    const { token } = await invite(owner, { name: "Raju Kumar" });
    await choosePassword(token, GOOD);
    const logins = async (text: string | null) =>
      (await search(superAdmin, text)).rows.map((row) => row.login);
    expect(await logins(null)).toHaveLength(7);
    expect(await logins("raju")).toEqual([RAJU]);
    expect(await logins("98765")).toEqual([RAJU]);
    expect(await logins("STAFF@")).toEqual(["staff@a.test"]);
    expect(await logins("shop b")).toEqual(["owner@b.test"]);
    expect(await logins("%")).toEqual([]);

    const [found] = (await search(superAdmin, "raju")).rows;
    expect(found).toMatchObject({ name: "Raju Kumar", is_super_admin: false });
    expect(found.shops).toMatchObject([
      { slug: "shop-a", role: "delivery", is_active: true },
    ]);
    const [us] = (await search(superAdmin, "admin@us")).rows;
    expect(us).toMatchObject({ is_super_admin: true, shops: [] });
  });

  it("shows people who were invited and have not joined yet", async () => {
    const { token, person_id } = await invite(superAdmin, {
      name: "Naya Malik",
      role: "merchant_admin",
    });
    for (const text of ["naya", "98765", "shop a"]) {
      const found = (await search(superAdmin, text)).rows;
      const waiting = found.filter((row) => row.user_id === null);
      expect(waiting, text).toMatchObject([
        {
          login: RAJU,
          name: "Naya Malik",
          is_super_admin: false,
          last_sign_in_at: null,
          shops: [{ slug: "shop-a", role: "merchant_admin", person_id }],
        },
      ]);
    }
    expect((await search(superAdmin, "shop b")).rows).toHaveLength(1);

    // Once joined, they are there once, with their login.
    await choosePassword(token, GOOD);
    const joined = (await search(superAdmin, "naya")).rows;
    expect(joined).toMatchObject([{ login: RAJU, name: "Naya Malik" }]);
    expect(joined[0].user_id).not.toBeNull();
  });

  it("is closed to everyone else", async () => {
    for (const who of [owner, ...outsiders]) {
      expect((await search(who, null)).code).toBe(NOT_ALLOWED);
    }
  });
});

describe("deleting a whole shop", () => {
  it("takes its list of people along, not their logins", async () => {
    await invite(owner);
    await invite(ownerOfB, { shop: SHOP_B });
    await db.exec("begin");
    await db.query("delete from public.tenants where id = $1", [SHOP_A]);
    const left = await db.query("select distinct tenant_id from public.people");
    const logins = await db.query("select id from auth.users");
    await db.exec("rollback");
    expect(left.rows).toEqual([{ tenant_id: SHOP_B }]);
    expect(logins.rows).toHaveLength(6);
  });
});
