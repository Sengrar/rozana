/**
 * In one shop a mobile number belongs to someone who works there or to a
 * customer, never to both (supabase/migrations/0006_one_number_one_role.sql).
 * Runs in a local Postgres: no keys needed. See two-shops.ts for the people.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { runAs, type Who } from "./local-db";
import {
  createTwoShops,
  customer,
  delivery,
  NOT_ALLOWED,
  owner,
  ownerOfB,
  setPlan,
  SHOP_A,
  SHOP_B,
  staff,
  superAdmin,
} from "./two-shops";

const ON_THE_OTHER_LIST = "RZ008";
const NUMBER = "9876543210";
const OTHER = "9812345678";
const LISTS: Record<string, string> = {
  [SHOP_A]: "aaaaaaaa-2222-4000-8000-000000000000",
  [SHOP_B]: "bbbbbbbb-2222-4000-8000-000000000000",
};

let db: PGlite;

beforeAll(async () => {
  db = await createTwoShops();
  await setPlan(db, SHOP_A, "growth");
  await db.exec(`
    insert into public.price_lists (id, tenant_id, kind) values
      ('${LISTS[SHOP_A]}', '${SHOP_A}', 'wholesale'),
      ('${LISTS[SHOP_B]}', '${SHOP_B}', 'wholesale');
  `);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

beforeEach(async () => {
  await db.exec(`
    delete from public.customers;
    delete from public.people;
    delete from auth.users where email like '%@mobile.invalid';
  `);
});

const addCustomer = (
  who: Who,
  phone: string | null,
  { shop = SHOP_A, name = "Sharma Store", active = true } = {},
) =>
  runAs<{ id: string }>(
    db,
    who,
    `insert into public.customers
       (tenant_id, name, phone, type, price_list_id, is_active)
     values ($1, $2, $3, 'household', $4, $5) returning id`,
    [shop, name, phone, LISTS[shop], active],
  );

const changeCustomer = (who: Who, id: string, set: string) =>
  runAs(db, who, `update public.customers set ${set} where id = $1`, [id]);

const addPerson = (
  who: Who,
  phone: string,
  { shop = SHOP_A, role = "delivery" } = {},
) =>
  runAs<{ person_id: string; token: string }>(
    db,
    who,
    "select * from public.add_person($1, 'Raju', $2, null, $3)",
    [shop, phone, role],
  );

const changePerson = (who: Who, id: string, phone: string) =>
  runAs(
    db,
    who,
    "select public.change_person($1, 'Raju', $2, null, 'delivery')",
    [id, phone],
  );

const setActive = (who: Who, id: string, active: boolean) =>
  runAs(db, who, "select public.set_person_active($1, $2)", [id, active]);

/** Raju joins shop A with his number, and gets a login. */
async function join(phone = NUMBER) {
  const { rows, code } = await addPerson(owner, phone);
  expect(code).toBeNull();
  const joined = await runAs(
    db,
    "visitor",
    "select public.use_person_link($1, 'doodh-aur-bread')",
    [rows[0].token],
  );
  expect(joined.code).toBeNull();
  return rows[0].person_id;
}

/** The same number on both lists, as it could happen before 0006. */
async function onBothLists() {
  await db.exec(
    "alter table public.customers disable trigger customers_number_rule",
  );
  const person = await join();
  const { rows, code } = await addCustomer(owner, NUMBER);
  await db.exec(
    "alter table public.customers enable trigger customers_number_rule",
  );
  expect(code).toBeNull();
  return { person, customer: rows[0].id };
}

describe("a new customer", () => {
  it("cannot have the number of someone who works in the shop", async () => {
    for (const role of ["merchant_admin", "merchant_staff", "delivery"]) {
      await db.exec("delete from public.people");
      expect((await addPerson(superAdmin, NUMBER, { role })).code).toBeNull();
      for (const who of [owner, staff, superAdmin]) {
        const result = await addCustomer(who, NUMBER);
        expect(result.code, role).toBe(ON_THE_OTHER_LIST);
        expect(result.detail).toBeUndefined(); // staff may not read people
      }
    }
    expect((await db.query("select 1 from public.customers")).rows).toEqual([]);
  });

  it("cannot have it once that person has joined, either", async () => {
    await join();
    expect((await addCustomer(owner, NUMBER)).code).toBe(ON_THE_OTHER_LIST);
  });

  it("is fine with another number, or none", async () => {
    await join();
    expect((await addCustomer(owner, OTHER)).code).toBeNull();
    expect((await addCustomer(owner, null)).code).toBeNull();
  });

  it("may work in another shop", async () => {
    await join();
    const inB = await addCustomer(ownerOfB, NUMBER, { shop: SHOP_B });
    expect(inB.code).toBeNull();
  });

  it("tells outsiders nothing about who works in the shop", async () => {
    await join();
    for (const who of [delivery, customer, ownerOfB, "visitor"] as Who[]) {
      for (const phone of [NUMBER, OTHER]) {
        expect((await addCustomer(who, phone)).code).toBe(NOT_ALLOWED);
      }
    }
  });
});

describe("changing a customer", () => {
  it("cannot give them a worker's number", async () => {
    await join();
    const { rows } = await addCustomer(staff, OTHER);
    const change = (set: string) => changeCustomer(staff, rows[0].id, set);
    expect((await change(`phone = '${NUMBER}'`)).code).toBe(ON_THE_OTHER_LIST);
    expect((await change("name = 'Sharma ji'")).code).toBeNull();
    expect((await change("phone = null")).code).toBeNull();
  });

  it("cannot switch one on whose number now belongs to a worker", async () => {
    const { rows } = await addCustomer(owner, NUMBER, { active: false });
    await join();
    const change = (set: string) => changeCustomer(owner, rows[0].id, set);
    expect((await change("is_active = true")).code).toBe(ON_THE_OTHER_LIST);
    expect((await change("is_active = true, phone = null")).code).toBeNull();
  });
});

describe("a new person", () => {
  it("cannot have a customer's number, and the owner hears whose it is", async () => {
    await addCustomer(owner, NUMBER);
    for (const role of ["merchant_admin", "merchant_staff", "delivery"]) {
      expect(await addPerson(superAdmin, NUMBER, { role })).toMatchObject({
        code: ON_THE_OTHER_LIST,
        detail: "Sharma Store",
      });
    }
    expect((await db.query("select 1 from public.people")).rows).toEqual([]);
    expect((await addPerson(owner, OTHER)).code).toBeNull();
  });

  it("may be a customer of another shop, or have been one of this shop", async () => {
    await addCustomer(ownerOfB, NUMBER, { shop: SHOP_B });
    await addCustomer(owner, NUMBER, { active: false });
    expect((await addPerson(owner, NUMBER)).code).toBeNull();
  });

  it("tells outsiders nothing about the customers", async () => {
    await addCustomer(owner, NUMBER);
    for (const who of [staff, delivery, customer, ownerOfB] as Who[]) {
      expect((await addPerson(who, NUMBER)).code).toBe(NOT_ALLOWED);
    }
  });
});

describe("changing a person", () => {
  it("cannot give them a customer's number", async () => {
    await addCustomer(owner, OTHER);
    const joined = await join();
    expect((await changePerson(owner, joined, OTHER)).code).toBe(
      ON_THE_OTHER_LIST,
    );
    // Nothing was changed halfway: they still log in with the old number.
    const { rows } = await db.query(
      `select x.phone, u.email from public.people x
       join auth.users u on u.id = x.user_id where x.id = $1`,
      [joined],
    );
    expect(rows).toEqual([
      { phone: NUMBER, email: `${NUMBER}@mobile.invalid` },
    ]);
  });

  it("who left may become a customer, and then cannot be switched on", async () => {
    const raju = await join();
    expect((await setActive(owner, raju, false)).code).toBeNull();
    const { rows, code } = await addCustomer(owner, NUMBER);
    expect(code).toBeNull();
    expect((await changePerson(owner, raju, NUMBER)).code).toBeNull();

    expect(await setActive(owner, raju, true)).toMatchObject({
      code: ON_THE_OTHER_LIST,
      detail: "Sharma Store",
    });
    await changeCustomer(owner, rows[0].id, "is_active = false");
    expect((await setActive(owner, raju, true)).code).toBeNull();
  });

  it("is switched on only by who may, and within the plan", async () => {
    const raju = await join();
    await setActive(owner, raju, false);
    for (const who of [staff, delivery, ownerOfB, "visitor"] as Who[]) {
      expect((await setActive(who, raju, true)).code).toBe(NOT_ALLOWED);
    }
    // Starter has one delivery login, and Raju's place is given to someone else.
    await setPlan(db, SHOP_A, "starter");
    expect((await addPerson(owner, OTHER)).code).toBeNull();
    expect((await setActive(owner, raju, true)).code).toBe("RZ001");
    await setPlan(db, SHOP_A, "growth");
    expect((await setActive(owner, raju, true)).code).toBeNull();
  });
});

describe("a number that was on both lists before", () => {
  it("does not get in the way of logging in or the list", async () => {
    const both = await onBothLists();
    const people = await runAs(db, owner, "select * from list_people($1)", [
      SHOP_A,
    ]);
    expect(people.code).toBeNull();
    const link = await runAs<{ token: string }>(
      db,
      owner,
      "select public.make_person_link($1) as token",
      [both.person],
    );
    const changed = await runAs(
      db,
      "visitor",
      "select public.use_person_link($1, 'naya-password-9')",
      [link.rows[0].token],
    );
    expect(changed.code).toBeNull();
  });

  it("is asked about when either one is saved, until one of them gives way", async () => {
    const both = await onBothLists();
    const save = (phone: string | null, on = true) =>
      changeCustomer(
        owner,
        both.customer,
        `name = 'Sharma', phone = ${phone ? `'${phone}'` : "null"}, is_active = ${on}`,
      );
    expect((await save(NUMBER)).code).toBe(ON_THE_OTHER_LIST);
    expect((await changePerson(owner, both.person, NUMBER)).code).toBe(
      ON_THE_OTHER_LIST,
    );
    expect((await save(NUMBER, false)).code).toBeNull();
    expect((await save(null)).code).toBeNull();
    expect((await changePerson(owner, both.person, NUMBER)).code).toBeNull();
  });

  it("someone who got their role another way still shows on the list", async () => {
    const raju = await join();
    await db.query("delete from public.people where id = $1", [raju]);
    expect((await addCustomer(owner, NUMBER)).code).toBeNull();
    const { rows, code } = await runAs<{ phone: string }>(
      db,
      owner,
      "select phone from public.list_people($1)",
      [SHOP_A],
    );
    expect(code).toBeNull();
    expect(rows.map((row) => row.phone)).toContain(NUMBER);
  });
});
