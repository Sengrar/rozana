/**
 * Who can do what with customers, rate lists and rates
 * (supabase/migrations/0004_customers_and_rates.sql).
 * Runs in a local Postgres: no keys needed. See two-shops.ts for the people.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { runAs, type Who } from "./local-db";
import {
  createTwoShops,
  customer,
  delivery,
  DUPLICATE,
  NO_SUCH_ROW,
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

const BREAD_A = "aaaaaaaa-1111-4000-8000-000000000000";
const MILK_B = "bbbbbbbb-1111-4000-8000-000000000000";
const LIST_A = "aaaaaaaa-2222-4000-8000-000000000000";
const LIST_B = "bbbbbbbb-2222-4000-8000-000000000000";
const SHARMA_A = "aaaaaaaa-3333-4000-8000-000000000000";
const GUPTA_B = "bbbbbbbb-3333-4000-8000-000000000000";

const managers = [owner, staff, superAdmin];
const outsiders: Who[] = [delivery, customer, ownerOfB, "visitor"];

let db: PGlite;

beforeAll(async () => {
  db = await createTwoShops();
}, 60_000);

afterAll(async () => {
  await db?.close();
});

// Each test starts with both shops on the Starter plan, and one product, one
// rate list, one rate and one customer in each.
beforeEach(async () => {
  await db.exec(`
    update public.subscriptions
      set plan_id = (select id from public.plans where code = 'starter');
    delete from public.customers;
    delete from public.price_lists;
    delete from public.products;
    insert into public.products (id, tenant_id, name_en, unit) values
      ('${BREAD_A}', '${SHOP_A}', 'Bread', 'packet'),
      ('${MILK_B}', '${SHOP_B}', 'Milk', 'litre');
    insert into public.price_lists (id, tenant_id, kind) values
      ('${LIST_A}', '${SHOP_A}', 'wholesale'),
      ('${LIST_B}', '${SHOP_B}', 'wholesale');
    insert into public.price_list_items
      (tenant_id, price_list_id, product_id, rate_paise, updated_at) values
      ('${SHOP_A}', '${LIST_A}', '${BREAD_A}', 4000, '2020-01-01'),
      ('${SHOP_B}', '${LIST_B}', '${MILK_B}', 5600, '2020-01-01');
    insert into public.customers
      (id, tenant_id, name, phone, type, price_list_id, updated_at) values
      ('${SHARMA_A}', '${SHOP_A}', 'Sharma Store', '9876543210', 'retailer', '${LIST_A}', '2020-01-01'),
      ('${GUPTA_B}', '${SHOP_B}', 'Gupta Store', '9876543210', 'retailer', '${LIST_B}', '2020-01-01');
  `);
});

/** The ids (or products, for rates) `who` can see in a table. */
async function seenBy(who: Who, table: string, column = "id") {
  const result = await runAs<{ value: string }>(
    db,
    who,
    `select ${column} as value from public.${table} order by 1`,
  );
  return { seen: result.rows.map((row) => row.value), code: result.code };
}

/** Looks at a table without any rules, to check what is really stored. */
async function stored<Row>(sql: string, params: unknown[] = []) {
  return (await db.query<Row>(sql, params)).rows;
}

describe("rate lists", () => {
  const ensure = (who: Who, shop = SHOP_A) =>
    runAs<{ id: string; kind: string }>(
      db,
      who,
      "select id, kind from public.ensure_price_lists($1)",
      [shop],
    );
  const kinds = (result: { rows: { kind: string }[] }) =>
    result.rows.map((row) => row.kind);

  it("are created on the first call and reused after that", async () => {
    await db.exec("delete from public.customers");
    await db.query("delete from public.price_lists where tenant_id = $1", [
      SHOP_A,
    ]);
    const first = await ensure(owner);
    expect(kinds(first)).toEqual(["wholesale"]);
    expect((await ensure(staff)).rows).toEqual(first.rows);
    expect((await ensure(superAdmin)).rows).toEqual(first.rows);
  });

  it("are two once the plan has separate rates, and stay two", async () => {
    expect(kinds(await ensure(owner))).toEqual(["wholesale"]);

    await setPlan(db, SHOP_A, "growth");
    const two = await ensure(owner);
    expect(kinds(two)).toEqual(["wholesale", "retail"]);
    expect(two.rows[0].id).toBe(LIST_A);
    expect(kinds(await ensure(ownerOfB, SHOP_B))).toEqual(["wholesale"]);

    await setPlan(db, SHOP_A, "starter");
    expect((await ensure(owner)).rows).toEqual(two.rows);
  });

  it("cannot be added around the plan", async () => {
    const addRetail = (who: Who) =>
      runAs(
        db,
        who,
        "insert into public.price_lists (tenant_id, kind) values ($1, 'retail')",
        [SHOP_A],
      );
    for (const who of managers) {
      expect((await addRetail(who)).code).toBe(NOT_ALLOWED);
    }
    await setPlan(db, SHOP_A, "growth");
    expect((await addRetail(owner)).code).toBeNull();
  });

  it("are closed to everyone else", async () => {
    for (const who of outsiders) {
      expect((await ensure(who)).code).toBe(NOT_ALLOWED);
    }
    for (const who of [delivery, customer]) {
      expect((await seenBy(who, "price_lists")).seen).toEqual([]);
    }
    expect((await seenBy("visitor", "price_lists")).code).toBe(NOT_ALLOWED);
  });

  it("show each shop its own only", async () => {
    expect((await seenBy(owner, "price_lists")).seen).toEqual([LIST_A]);
    expect((await seenBy(staff, "price_lists")).seen).toEqual([LIST_A]);
    expect((await seenBy(ownerOfB, "price_lists")).seen).toEqual([LIST_B]);
    expect((await seenBy(superAdmin, "price_lists")).seen).toEqual([
      LIST_A,
      LIST_B,
    ]);
  });

  it("cannot be changed or deleted", async () => {
    for (const who of managers) {
      const change = await runAs(
        db,
        who,
        "update public.price_lists set tenant_id = $1",
        [SHOP_B],
      );
      expect(change.code).toBe(NOT_ALLOWED);
      const gone = await runAs(db, who, "delete from public.price_lists");
      expect(gone.code).toBe(NOT_ALLOWED);
    }
  });
});

describe("plan features", () => {
  const hasRates = (who: Who, shop: string) =>
    runAs<{ yes: boolean }>(
      db,
      who,
      "select public.tenant_has_feature($1, 'price_lists') as yes",
      [shop],
    );

  it("come from the shop's plan", async () => {
    expect((await hasRates(owner, SHOP_A)).rows).toEqual([{ yes: false }]);
    await setPlan(db, SHOP_A, "growth");
    expect((await hasRates(owner, SHOP_A)).rows).toEqual([{ yes: true }]);
    expect((await hasRates(superAdmin, SHOP_A)).rows).toEqual([{ yes: true }]);
  });

  it("are not told to people of other shops or visitors", async () => {
    await setPlan(db, SHOP_A, "growth");
    expect((await hasRates(ownerOfB, SHOP_A)).rows).toEqual([{ yes: false }]);
    expect((await hasRates("visitor", SHOP_A)).code).toBe(NOT_ALLOWED);
  });
});

describe("rates", () => {
  // The same statement Supabase's API makes of an "upsert".
  const save = (
    who: Who,
    rate: number | null,
    { shop = SHOP_A, list = LIST_A, product = BREAD_A } = {},
  ) =>
    runAs(
      db,
      who,
      `insert into public.price_list_items
         (tenant_id, price_list_id, product_id, rate_paise)
       values ($1, $2, $3, $4)
       on conflict (price_list_id, product_id) do update set
         tenant_id = excluded.tenant_id,
         price_list_id = excluded.price_list_id,
         product_id = excluded.product_id,
         rate_paise = excluded.rate_paise`,
      [shop, list, product, rate],
    );
  const breadRate = () =>
    stored<{ rate_paise: number | null; fresh: boolean }>(
      `select rate_paise, updated_at > '2025-01-01' as fresh
       from public.price_list_items where product_id = $1`,
      [BREAD_A],
    );

  it("can be added, changed and emptied by owner, staff and super admin", async () => {
    for (const who of managers) {
      expect((await save(who, 4250)).code).toBeNull();
      expect(await breadRate()).toEqual([{ rate_paise: 4250, fresh: true }]);
      expect((await save(who, null)).code).toBeNull();
      expect(await breadRate()).toEqual([{ rate_paise: null, fresh: true }]);
    }
    await db.exec("delete from public.price_list_items");
    expect((await save(owner, 4000)).code).toBeNull();
    expect(await breadRate()).toEqual([{ rate_paise: 4000, fresh: true }]);
  });

  it("are closed to everyone else", async () => {
    for (const who of outsiders) {
      expect((await save(who, 1)).code).toBe(NOT_ALLOWED);
    }
    for (const who of [delivery, customer]) {
      const { seen } = await seenBy(who, "price_list_items", "product_id");
      expect(seen).toEqual([]);
    }
    expect(
      (await seenBy("visitor", "price_list_items", "rate_paise")).code,
    ).toBe(NOT_ALLOWED);
    expect(await breadRate()).toEqual([{ rate_paise: 4000, fresh: false }]);
  });

  it("cannot be changed blindly by everyone else", async () => {
    // No "where": the reading rule does not help here, only the changing rule.
    const allToOnePaisa = (who: Who) =>
      runAs(db, who, "update public.price_list_items set rate_paise = 1");
    expect((await allToOnePaisa(delivery)).changed).toBe(0);
    expect((await allToOnePaisa(customer)).changed).toBe(0);
    expect((await allToOnePaisa("visitor")).code).toBe(NOT_ALLOWED);
    expect((await allToOnePaisa(ownerOfB)).changed).toBe(1); // B's own rate
    expect(await breadRate()).toEqual([{ rate_paise: 4000, fresh: false }]);
  });

  it("show each shop its own only", async () => {
    const products = async (who: Who) =>
      (await seenBy(who, "price_list_items", "product_id")).seen;
    expect(await products(owner)).toEqual([BREAD_A]);
    expect(await products(ownerOfB)).toEqual([MILK_B]);
    expect(await products(superAdmin)).toEqual([BREAD_A, MILK_B]);
  });

  it("never mix two shops, not even for a super admin", async () => {
    // Another shop's product in my list, and my product in another shop's.
    for (const who of managers) {
      expect((await save(who, 1, { product: MILK_B })).code).toBe(NOT_ALLOWED);
      expect((await save(who, 1, { list: LIST_B })).code).not.toBeNull();
    }
    // Turning a rate I have into one for another shop's product.
    for (const who of managers) {
      const swapped = await runAs(
        db,
        who,
        "update public.price_list_items set product_id = $1 where product_id = $2",
        [MILK_B, BREAD_A],
      );
      expect(swapped.code).toBe(NOT_ALLOWED);
    }
    // Pretending to be the other shop.
    expect(
      (await save(owner, 1, { shop: SHOP_B, list: LIST_B, product: MILK_B }))
        .code,
    ).toBe(NOT_ALLOWED);

    const move = await runAs(
      db,
      superAdmin,
      "update public.price_list_items set tenant_id = $1 where product_id = $2",
      [SHOP_B, BREAD_A],
    );
    expect(move.code).not.toBeNull();
    expect(
      await stored(
        "select tenant_id, product_id, rate_paise from public.price_list_items order by 1",
      ),
    ).toEqual([
      { tenant_id: SHOP_A, product_id: BREAD_A, rate_paise: 4000 },
      { tenant_id: SHOP_B, product_id: MILK_B, rate_paise: 5600 },
    ]);
  });

  it("must be more than zero and at most ₹10 lakh", async () => {
    for (const rate of [0, -100, 100_000_001]) {
      expect((await save(owner, rate)).code).toBe(RULE_BROKEN);
    }
    for (const rate of [1, 100_000_000]) {
      expect((await save(owner, rate)).code).toBeNull();
    }
  });

  it("cannot be deleted", async () => {
    for (const who of managers) {
      const gone = await runAs(db, who, "delete from public.price_list_items");
      expect(gone.code).toBe(NOT_ALLOWED);
    }
  });
});

describe("customers", () => {
  type Details = {
    phone?: string | null;
    address?: string | null;
    shop?: string;
    list?: string;
    type?: string;
  };
  const add = (who: Who, name: string | null, details: Details = {}) =>
    runAs(
      db,
      who,
      `insert into public.customers
         (tenant_id, name, phone, address, type, price_list_id)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        details.shop ?? SHOP_A,
        name,
        details.phone ?? null,
        details.address ?? null,
        details.type ?? "household",
        details.list ?? LIST_A,
      ],
    );

  it("can be added by owner, staff and super admin", async () => {
    expect((await add(owner, "Ramesh")).code).toBeNull();
    expect((await add(staff, "Suresh")).code).toBeNull();
    expect((await add(superAdmin, "Mahesh")).code).toBeNull();
  });

  it("cannot be added or seen by anyone else", async () => {
    for (const who of outsiders) {
      expect((await add(who, "Planted")).code).toBe(NOT_ALLOWED);
    }
    for (const who of [delivery, customer]) {
      expect((await seenBy(who, "customers")).seen).toEqual([]);
    }
    expect((await seenBy("visitor", "customers")).code).toBe(NOT_ALLOWED);
  });

  it("show each shop its own only", async () => {
    expect((await seenBy(owner, "customers")).seen).toEqual([SHARMA_A]);
    expect((await seenBy(staff, "customers")).seen).toEqual([SHARMA_A]);
    expect((await seenBy(ownerOfB, "customers")).seen).toEqual([GUPTA_B]);
    expect((await seenBy(superAdmin, "customers")).seen).toEqual([
      SHARMA_A,
      GUPTA_B,
    ]);
  });

  it("need a name, and a mobile number only if one is given", async () => {
    expect((await add(owner, null)).code).toBe("23502");
    expect((await add(owner, "")).code).toBe(RULE_BROKEN);
    expect((await add(owner, "x".repeat(81))).code).toBe(RULE_BROKEN);
    for (const phone of ["", "12345", "1234567890", "+919812345678"]) {
      expect((await add(owner, "Ramesh", { phone })).code).toBe(RULE_BROKEN);
    }
    expect(
      (await add(owner, "Ramesh", { phone: "9812345678" })).code,
    ).toBeNull();
  });

  it("cannot share a mobile number within one shop", async () => {
    const again = await add(owner, "Sharma ji", { phone: "9876543210" });
    expect(again.code).toBe(DUPLICATE);
    // Shop B's customer has the same number: each shop keeps its own list.
    expect((await seenBy(ownerOfB, "customers")).seen).toEqual([GUPTA_B]);
  });

  it("need a number or an address to share a name", async () => {
    expect((await add(owner, "Ramesh")).code).toBeNull();
    expect((await add(owner, "RAMESH")).code).toBe(DUPLICATE);
    expect((await add(owner, "Ramesh", { address: "Gali 4" })).code).toBeNull();
    expect((await add(owner, "ramesh", { address: "gali 4" })).code).toBe(
      DUPLICATE,
    );
    expect(
      (await add(owner, "Ramesh", { phone: "9812345678" })).code,
    ).toBeNull();
  });

  it("say which rule stopped a second copy", async () => {
    // The app's save action acts on these names. A repeated save of one form
    // carries the same id, number and name: the id must be reported first.
    const again = (id: string | null, phone: string | null) =>
      runAs(
        db,
        owner,
        `insert into public.customers
           (id, tenant_id, name, phone, type, price_list_id)
         values (coalesce($1, gen_random_uuid()), $2, 'Sharma Store', $3, 'retailer', $4)`,
        [id, SHOP_A, phone, LIST_A],
      );
    expect((await again(SHARMA_A, "9876543210")).rule).toBe("customers_pkey");
    expect((await again(null, "9876543210")).rule).toBe(
      "customers_tenant_phone_key",
    );
    expect((await again(null, null)).code).toBeNull();
    expect((await again(null, null)).rule).toBe(
      "customers_tenant_name_address_key",
    );
  });

  it("can only use a rate list of their own shop", async () => {
    for (const who of managers) {
      expect((await add(who, "Ramesh", { list: LIST_B })).code).toBe(
        NO_SUCH_ROW,
      );
    }
    const move = await runAs(
      db,
      owner,
      "update public.customers set price_list_id = $1 where id = $2",
      [LIST_B, SHARMA_A],
    );
    expect(move.code).toBe(NO_SUCH_ROW);
  });

  it("can be changed and switched off by owner, staff and super admin", async () => {
    const switchOff = (who: Who) =>
      runAs(
        db,
        who,
        "update public.customers set is_active = false where id = $1",
        [SHARMA_A],
      );
    for (const who of [delivery, customer, ownerOfB]) {
      expect((await switchOff(who)).changed).toBe(0);
    }
    expect((await switchOff("visitor")).code).toBe(NOT_ALLOWED);
    for (const who of managers) {
      expect((await switchOff(who)).changed).toBe(1);
    }
    expect(
      await stored(
        "select is_active, updated_at > '2025-01-01' as fresh from public.customers where id = $1",
        [SHARMA_A],
      ),
    ).toEqual([{ is_active: false, fresh: true }]);
  });

  it("cannot be changed blindly by everyone else", async () => {
    const renameAll = (who: Who) =>
      runAs(db, who, "update public.customers set name = 'Changed'");
    expect((await renameAll(delivery)).changed).toBe(0);
    expect((await renameAll(customer)).changed).toBe(0);
    expect((await renameAll("visitor")).code).toBe(NOT_ALLOWED);
    expect((await renameAll(ownerOfB)).changed).toBe(1); // B's own customer
    expect(
      await stored("select name from public.customers where id = $1", [
        SHARMA_A,
      ]),
    ).toEqual([{ name: "Sharma Store" }]);
  });

  it("can never be moved to another shop or deleted", async () => {
    for (const who of managers) {
      const move = await runAs(
        db,
        who,
        "update public.customers set tenant_id = $1 where id = $2",
        [SHOP_B, SHARMA_A],
      );
      expect(move.code).toBe(NOT_ALLOWED);
      const gone = await runAs(db, who, "delete from public.customers");
      expect(gone.code).toBe(NOT_ALLOWED);
    }
  });
});

describe("deleting a whole shop", () => {
  it("takes its customers, rate lists and rates along, and no others", async () => {
    await db.exec("begin");
    await db.query("delete from public.tenants where id = $1", [SHOP_B]);
    const left = await stored<{ what: string; tenant_id: string }>(`
      select 'customer' as what, tenant_id from public.customers
      union all select 'list', tenant_id from public.price_lists
      union all select 'rate', tenant_id from public.price_list_items
      order by what`);
    await db.exec("rollback");
    expect(left).toEqual([
      { what: "customer", tenant_id: SHOP_A },
      { what: "list", tenant_id: SHOP_A },
      { what: "rate", tenant_id: SHOP_A },
    ]);
  });
});
