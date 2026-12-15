/**
 * Who can do what with products (supabase/migrations/0003_products.sql).
 *
 * Two shops, A and B. Shop A has an owner, a staff member, a delivery person
 * and a customer; shop B has an owner. Runs in a local Postgres: no keys needed.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createLocalDb, runAs, type Who } from "./local-db";

const SHOP_A = "aaaaaaaa-0000-4000-8000-000000000000";
const SHOP_B = "bbbbbbbb-0000-4000-8000-000000000000";
const BREAD_A = "aaaaaaaa-1111-4000-8000-000000000000";
const MILK_B = "bbbbbbbb-1111-4000-8000-000000000000";

const owner = { userId: "00000000-0000-4000-8000-000000000001" };
const staff = { userId: "00000000-0000-4000-8000-000000000002" };
const delivery = { userId: "00000000-0000-4000-8000-000000000003" };
const customer = { userId: "00000000-0000-4000-8000-000000000004" };
const ownerOfB = { userId: "00000000-0000-4000-8000-000000000005" };
const superAdmin = { userId: "00000000-0000-4000-8000-000000000006" };

const NOT_ALLOWED = "42501";
const DUPLICATE = "23505";
const RULE_BROKEN = "23514";

let db: PGlite;

beforeAll(async () => {
  db = await createLocalDb();
  const people = [owner, staff, delivery, customer, ownerOfB, superAdmin];
  for (const { userId } of people) {
    await db.query("insert into auth.users (id) values ($1)", [userId]);
  }
  await db.exec(`
    insert into public.platform_admins (user_id)
      values ('${superAdmin.userId}');
    insert into public.tenants (id, slug, name)
      values ('${SHOP_A}', 'shop-a', 'Shop A'), ('${SHOP_B}', 'shop-b', 'Shop B');
    insert into public.memberships (tenant_id, user_id, role) values
      ('${SHOP_A}', '${owner.userId}', 'merchant_admin'),
      ('${SHOP_A}', '${staff.userId}', 'merchant_staff'),
      ('${SHOP_A}', '${delivery.userId}', 'delivery'),
      ('${SHOP_A}', '${customer.userId}', 'customer'),
      ('${SHOP_B}', '${ownerOfB.userId}', 'merchant_admin');
  `);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

// Each test starts with one product in each shop.
beforeEach(async () => {
  await db.exec(`
    delete from public.products;
    insert into public.products (id, tenant_id, name_hi, name_en, unit, updated_at)
    values ('${BREAD_A}', '${SHOP_A}', 'ब्रेड', 'Bread', 'packet', '2020-01-01'),
           ('${MILK_B}', '${SHOP_B}', 'दूध', 'Milk', 'litre', '2020-01-01');
  `);
});

async function productsSeenBy(who: Who) {
  const result = await runAs<{ id: string }>(
    db,
    who,
    "select id from public.products order by id",
  );
  return { ids: result.rows.map((row) => row.id), code: result.code };
}

function add(
  who: Who,
  shop: string,
  names: { hi?: string; en?: string },
  unit = "piece",
) {
  return runAs(
    db,
    who,
    `insert into public.products (tenant_id, name_hi, name_en, unit)
     values ($1, $2, $3, $4)`,
    [shop, names.hi ?? null, names.en ?? null, unit],
  );
}

describe("reading products", () => {
  it("shows owner, staff and delivery their own shop's products only", async () => {
    for (const who of [owner, staff, delivery]) {
      expect(await productsSeenBy(who)).toEqual({ ids: [BREAD_A], code: null });
    }
    expect((await productsSeenBy(ownerOfB)).ids).toEqual([MILK_B]);
  });

  it("shows a super admin every shop's products", async () => {
    expect((await productsSeenBy(superAdmin)).ids).toEqual([BREAD_A, MILK_B]);
  });

  it("shows customers and visitors nothing", async () => {
    expect((await productsSeenBy(customer)).ids).toEqual([]);
    expect(await productsSeenBy("visitor")).toEqual({
      ids: [],
      code: NOT_ALLOWED,
    });
  });
});

describe("adding products", () => {
  it("lets owner, staff and super admin add to the shop", async () => {
    expect((await add(owner, SHOP_A, { en: "Bun" })).code).toBeNull();
    expect((await add(staff, SHOP_A, { en: "Cake" })).code).toBeNull();
    expect((await add(superAdmin, SHOP_A, { en: "Rusk" })).code).toBeNull();
  });

  it("blocks delivery, customers, visitors and other shops' owners", async () => {
    for (const who of [delivery, customer, "visitor", ownerOfB] as Who[]) {
      expect((await add(who, SHOP_A, { en: "Bun" })).code).toBe(NOT_ALLOWED);
    }
  });

  it("needs a name in at least one language", async () => {
    expect((await add(owner, SHOP_A, { hi: "लस्सी" })).code).toBeNull();
    expect((await add(owner, SHOP_A, { en: "Lassi" })).code).toBeNull();
    expect((await add(owner, SHOP_A, {})).code).toBe(RULE_BROKEN);
    expect((await add(owner, SHOP_A, { en: "" })).code).toBe(RULE_BROKEN);
  });

  it("refuses the same name and unit twice in one shop, in any case", async () => {
    const sameEnglish = await add(owner, SHOP_A, { en: "BREAD" }, "packet");
    expect(sameEnglish.code).toBe(DUPLICATE);
    const sameHindi = await add(owner, SHOP_A, { hi: "ब्रेड" }, "packet");
    expect(sameHindi.code).toBe(DUPLICATE);
  });

  it("allows the same name in another unit, or in another shop", async () => {
    const names = { hi: "ब्रेड", en: "Bread" };
    expect((await add(owner, SHOP_A, names, "crate")).code).toBeNull();
    expect((await add(ownerOfB, SHOP_B, names, "packet")).code).toBeNull();
  });
});

describe("changing products", () => {
  const switchOff = (who: Who, id: string) =>
    runAs(
      db,
      who,
      "update public.products set is_active = false where id = $1",
      [id],
    );

  it("lets owner, staff and super admin change the shop's products", async () => {
    for (const who of [owner, staff, superAdmin]) {
      expect((await switchOff(who, BREAD_A)).changed).toBe(1);
    }
    const { rows } = await runAs<{ fresh: boolean }>(
      db,
      "secret",
      "select updated_at > '2025-01-01' as fresh from public.products where id = $1",
      [BREAD_A],
    );
    expect(rows).toEqual([{ fresh: true }]);
  });

  it("changes nothing for delivery, customers and other shops' owners", async () => {
    for (const who of [delivery, customer, ownerOfB]) {
      expect((await switchOff(who, BREAD_A)).changed).toBe(0);
    }
    expect((await switchOff("visitor", BREAD_A)).code).toBe(NOT_ALLOWED);
  });

  it("never moves a product to another shop", async () => {
    for (const who of [owner, superAdmin]) {
      const move = await runAs(
        db,
        who,
        "update public.products set tenant_id = $1 where id = $2",
        [SHOP_B, BREAD_A],
      );
      expect(move.code).toBe(NOT_ALLOWED);
    }
  });
});

describe("deleting products", () => {
  it("is not possible for anyone who uses the app", async () => {
    for (const who of [owner, staff, delivery, customer, superAdmin]) {
      const result = await runAs(db, who, "delete from public.products");
      expect(result.code).toBe(NOT_ALLOWED);
    }
  });

  it("happens only together with the whole shop", async () => {
    await db.exec("begin");
    await db.query("delete from public.tenants where id = $1", [SHOP_B]);
    const { rows } = await db.query("select id from public.products");
    await db.exec("rollback");
    expect(rows).toEqual([{ id: BREAD_A }]);
  });
});
