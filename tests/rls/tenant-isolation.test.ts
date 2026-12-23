/**
 * Tenant isolation (M0 step 5; products, customers and rates added in M1).
 *
 * Creates two shops, A and B, each with one merchant-admin login, in the
 * Supabase project named in .env.local. Then it logs in as each person with
 * the publishable key, exactly as the app does, and proves that row-level
 * security shows them their own shop and none of the other shop's rows in any
 * table. It also checks they cannot change the other shop, and that a visitor
 * who is not logged in sees nothing. tests/db covers the other roles, in a
 * local database.
 *
 * Setup and clean-up use SUPABASE_SECRET_KEY, which bypasses row-level
 * security. They only touch what this test creates: shop subdomains, login
 * emails and people's names that start with "rlstest-".
 */
import { randomBytes } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CUSTOMER_COLUMNS } from "@/lib/customers";
import { RATED_PRODUCT_COLUMNS } from "@/lib/rates";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;
type Label = "A" | "B";

type Person = {
  userId: string;
  tenantId: string;
  subscriptionId: string;
  membershipId: string;
  /** Logged in as this person, with the publishable key. */
  db: Client;
};

const PREFIX = "rlstest-";
const RUN = `${PREFIX}${randomBytes(4).toString("hex")}-`;

const noSession = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

function setting(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `${name} is missing. Add it to .env.local (see .env.local.example).`,
    );
  }
  return value;
}

const people = {} as Record<Label, Person>;
let admin: Client;
let visitor: Client;

/** Deletes test shops and logins whose names start with `prefix`. */
async function removeTestData(prefix: string) {
  // Deleting a shop also deletes its subscription and memberships (cascade).
  const shops = await admin.from("tenants").delete().like("slug", `${prefix}%`);
  if (shops.error) {
    throw new Error(`Could not delete test shops: ${shops.error.message}`);
  }

  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) throw new Error(`Could not list logins: ${error.message}`);
  for (const user of data.users) {
    // People who joined with a mobile number are known by their name.
    const name: unknown = user.user_metadata.name;
    if (
      (user.email?.startsWith(prefix) && user.email.endsWith("@example.com")) ||
      (typeof name === "string" &&
        name.startsWith(prefix) &&
        user.email?.endsWith("@mobile.invalid"))
    ) {
      const removed = await admin.auth.admin.deleteUser(user.id);
      if (removed.error) {
        throw new Error(
          `Could not delete test login: ${removed.error.message}`,
        );
      }
    }
  }
}

async function createPerson(
  label: Label,
  planId: string,
  url: string,
  publishableKey: string,
): Promise<Person> {
  const name = `${RUN}${label.toLowerCase()}`;
  const email = `${name}@example.com`;
  const password = randomBytes(24).toString("base64url");

  const user = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (user.error) throw new Error(`Login ${label}: ${user.error.message}`);

  const tenant = await admin
    .from("tenants")
    .insert({ slug: name, name: `RLS test shop ${label}` })
    .select("id")
    .single();
  if (tenant.error) throw new Error(`Shop ${label}: ${tenant.error.message}`);

  const subscription = await admin
    .from("subscriptions")
    .insert({
      tenant_id: tenant.data.id,
      plan_id: planId,
      status: "trialing",
      trial_ends_at: new Date(Date.now() + 15 * 86_400_000).toISOString(),
    })
    .select("id")
    .single();
  if (subscription.error) {
    throw new Error(`Subscription ${label}: ${subscription.error.message}`);
  }

  const membership = await admin
    .from("memberships")
    .insert({
      tenant_id: tenant.data.id,
      user_id: user.data.user.id,
      role: "merchant_admin",
    })
    .select("id")
    .single();
  if (membership.error) {
    throw new Error(`Membership ${label}: ${membership.error.message}`);
  }

  const db = createClient<Database>(url, publishableKey, noSession);
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`Log in ${label}: ${signIn.error.message}`);

  return {
    userId: user.data.user.id,
    tenantId: tenant.data.id,
    subscriptionId: subscription.data.id,
    membershipId: membership.data.id,
    db,
  };
}

beforeAll(async () => {
  const url = setting("NEXT_PUBLIC_SUPABASE_URL");
  const publishableKey = setting("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const secretKey = setting("SUPABASE_SECRET_KEY");

  admin = createClient<Database>(url, secretKey, noSession);
  visitor = createClient<Database>(url, publishableKey, noSession);

  // Leftovers from an earlier run that stopped before cleaning up.
  await removeTestData(PREFIX);

  const plan = await admin
    .from("plans")
    .select("id")
    .eq("code", "starter")
    .single();
  if (plan.error) throw new Error(`Plan: ${plan.error.message}`);

  people.A = await createPerson("A", plan.data.id, url, publishableKey);
  people.B = await createPerson("B", plan.data.id, url, publishableKey);
});

afterAll(async () => {
  if (!admin) return;
  for (const person of Object.values(people)) {
    await person.db.auth.signOut({ scope: "local" });
  }
  await removeTestData(RUN);
});

const pairs: [Label, Label][] = [
  ["A", "B"],
  ["B", "A"],
];

describe.each(pairs)("a merchant admin of shop %s", (me, other) => {
  it("can read its own shop, subscription and membership", async () => {
    const self = people[me];

    const tenants = await self.db
      .from("tenants")
      .select("id")
      .eq("id", self.tenantId);
    expect(tenants.error).toBeNull();
    expect(tenants.data).toHaveLength(1);

    const subscriptions = await self.db
      .from("subscriptions")
      .select("id")
      .eq("tenant_id", self.tenantId);
    expect(subscriptions.error).toBeNull();
    expect(subscriptions.data?.map((row) => row.id)).toEqual([
      self.subscriptionId,
    ]);

    const memberships = await self.db
      .from("memberships")
      .select("id")
      .eq("tenant_id", self.tenantId);
    expect(memberships.error).toBeNull();
    expect(memberships.data?.map((row) => row.id)).toContain(self.membershipId);
  });

  it(`cannot read shop ${other}'s tenants row`, async () => {
    const self = people[me];
    const them = people[other];

    // The row exists: the secret key, which bypasses RLS, can see it.
    const exists = await admin
      .from("tenants")
      .select("id")
      .eq("id", them.tenantId);
    expect(exists.data).toHaveLength(1);

    const byId = await self.db
      .from("tenants")
      .select("id")
      .eq("id", them.tenantId);
    expect(byId.error).toBeNull();
    expect(byId.data).toEqual([]);

    const all = await self.db.from("tenants").select("id");
    expect(all.error).toBeNull();
    expect(all.data?.map((row) => row.id)).not.toContain(them.tenantId);
  });

  it(`cannot read shop ${other}'s subscriptions row`, async () => {
    const self = people[me];
    const them = people[other];

    // The row exists: the secret key, which bypasses RLS, can see it.
    const exists = await admin
      .from("subscriptions")
      .select("id")
      .eq("tenant_id", them.tenantId);
    expect(exists.data).toHaveLength(1);

    const byShop = await self.db
      .from("subscriptions")
      .select("id")
      .eq("tenant_id", them.tenantId);
    expect(byShop.error).toBeNull();
    expect(byShop.data).toEqual([]);

    const all = await self.db.from("subscriptions").select("id");
    expect(all.error).toBeNull();
    expect(all.data?.map((row) => row.id)).not.toContain(them.subscriptionId);
  });

  it(`cannot read shop ${other}'s memberships rows`, async () => {
    const self = people[me];
    const them = people[other];

    // The row exists: the secret key, which bypasses RLS, can see it.
    const exists = await admin
      .from("memberships")
      .select("id")
      .eq("tenant_id", them.tenantId);
    expect(exists.data?.map((row) => row.id)).toContain(them.membershipId);

    const byShop = await self.db
      .from("memberships")
      .select("id")
      .eq("tenant_id", them.tenantId);
    expect(byShop.error).toBeNull();
    expect(byShop.data).toEqual([]);

    const byPerson = await self.db
      .from("memberships")
      .select("id")
      .eq("user_id", them.userId);
    expect(byPerson.error).toBeNull();
    expect(byPerson.data).toEqual([]);

    const all = await self.db.from("memberships").select("id");
    expect(all.error).toBeNull();
    expect(all.data?.map((row) => row.id)).not.toContain(them.membershipId);
  });

  it(`cannot rename shop ${other} or join it`, async () => {
    const self = people[me];
    const them = people[other];

    const rename = await self.db
      .from("tenants")
      .update({ name: "changed by another shop" })
      .eq("id", them.tenantId)
      .select("id");
    expect(rename.error).toBeNull();
    expect(rename.data).toEqual([]);

    const unchanged = await admin
      .from("tenants")
      .select("name")
      .eq("id", them.tenantId)
      .single();
    expect(unchanged.data?.name).toBe(`RLS test shop ${other}`);

    const join = await self.db.from("memberships").insert({
      tenant_id: them.tenantId,
      user_id: self.userId,
      role: "merchant_admin",
    });
    expect(join.error?.code).toBe("42501");
  });
});

describe("products", () => {
  const products = {} as Record<Label, string>;

  beforeAll(async () => {
    for (const label of ["A", "B"] as const) {
      const added = await admin
        .from("products")
        .insert({
          tenant_id: people[label].tenantId,
          name_en: `RLS test item ${label}`,
          unit: "piece",
        })
        .select("id")
        .single();
      if (added.error?.code === "PGRST205") {
        throw new Error(
          "The products table is missing: run supabase/migrations/0003_products.sql in Supabase's SQL Editor.",
        );
      }
      if (added.error) {
        throw new Error(`Product ${label}: ${added.error.message}`);
      }
      products[label] = added.data.id;
    }
  });

  describe.each(pairs)("of shop %s's merchant admin", (me, other) => {
    it("can be added, read and changed in its own shop", async () => {
      const self = people[me];

      const added = await self.db
        .from("products")
        .insert({
          tenant_id: self.tenantId,
          name_hi: "जाँच का माल",
          unit: "packet",
        })
        .select("id")
        .single();
      expect(added.error).toBeNull();

      const all = await self.db.from("products").select("id");
      expect(all.error).toBeNull();
      expect(all.data?.map((row) => row.id).sort()).toEqual(
        [products[me], added.data?.id].sort(),
      );

      const switchedOff = await self.db
        .from("products")
        .update({ is_active: false })
        .eq("id", products[me])
        .select("is_active");
      expect(switchedOff.error).toBeNull();
      expect(switchedOff.data).toEqual([{ is_active: false }]);
    });

    it(`cannot be read in shop ${other}`, async () => {
      // The row exists: the secret key, which bypasses RLS, can see it.
      const exists = await admin
        .from("products")
        .select("id")
        .eq("id", products[other]);
      expect(exists.data).toHaveLength(1);

      const byShop = await people[me].db
        .from("products")
        .select("id")
        .eq("tenant_id", people[other].tenantId);
      expect(byShop.error).toBeNull();
      expect(byShop.data).toEqual([]);
    });

    it(`cannot be added, changed or moved to shop ${other}`, async () => {
      const self = people[me];
      const them = people[other];

      const add = await self.db
        .from("products")
        .insert({ tenant_id: them.tenantId, name_en: "Planted", unit: "kg" });
      expect(add.error?.code).toBe("42501");

      const rename = await self.db
        .from("products")
        .update({ name_en: "changed by another shop" })
        .eq("id", products[other])
        .select("id");
      expect(rename.error).toBeNull();
      expect(rename.data).toEqual([]);

      const move = await self.db
        .from("products")
        .update({ tenant_id: them.tenantId })
        .eq("id", products[me]);
      expect(move.error?.code).toBe("42501");

      const unchanged = await admin
        .from("products")
        .select("name_en")
        .eq("tenant_id", them.tenantId)
        .not("name_en", "is", null);
      expect(unchanged.data).toEqual([{ name_en: `RLS test item ${other}` }]);
    });

    it("cannot be deleted, only switched off", async () => {
      const gone = await people[me].db
        .from("products")
        .delete()
        .eq("id", products[me]);
      expect(gone.error?.code).toBe("42501");
    });
  });

  it("are hidden from a visitor who is not logged in", async () => {
    const { data } = await visitor.from("products").select("id");
    expect(data ?? []).toEqual([]);
  });
});

describe("customers and rates", () => {
  type Stock = {
    listId: string;
    productId: string;
    customerId: string;
    phone: string;
  };
  const stock = {} as Record<Label, Stock>;

  /** Adds a rate, or changes it if it is there, as the rate list does. */
  const saveRate = (
    { db, tenantId }: Person,
    listId: string,
    productId: string,
    paise: number,
  ) =>
    db.from("price_list_items").upsert(
      [
        {
          tenant_id: tenantId,
          price_list_id: listId,
          product_id: productId,
          rate_paise: paise,
        },
      ],
      { onConflict: "price_list_id,product_id" },
    );

  beforeAll(async () => {
    for (const label of ["A", "B"] as const) {
      const self = people[label];
      const lists = await self.db.rpc("ensure_price_lists", {
        p_tenant: self.tenantId,
      });
      if (lists.error?.code === "PGRST202") {
        throw new Error(
          "The customers and rates tables are missing: run supabase/migrations/0004_customers_and_rates.sql in Supabase's SQL Editor.",
        );
      }
      if (lists.error) throw new Error(`Lists: ${lists.error.message}`);

      const product = await self.db
        .from("products")
        .insert({
          tenant_id: self.tenantId,
          name_en: `RLS rated item ${label}`,
          unit: "kg",
        })
        .select("id")
        .single();
      if (product.error) throw new Error(`Item: ${product.error.message}`);

      const rate = await saveRate(
        self,
        lists.data[0].id,
        product.data.id,
        5000,
      );
      if (rate.error) throw new Error(`Rate: ${rate.error.message}`);

      const phone = label === "A" ? "9000000001" : "9000000002";
      const customer = await self.db
        .from("customers")
        .insert({
          tenant_id: self.tenantId,
          name: `RLS test customer ${label}`,
          phone,
          type: "retailer",
          price_list_id: lists.data[0].id,
        })
        .select("id")
        .single();
      if (customer.error) {
        throw new Error(`Customer: ${customer.error.message}`);
      }
      stock[label] = {
        listId: lists.data[0].id,
        productId: product.data.id,
        customerId: customer.data.id,
        phone,
      };
    }
  });

  describe.each(pairs)("of shop %s's merchant admin", (me, other) => {
    it("have one rate list on the Starter plan, always the same", async () => {
      const self = people[me];
      const again = await self.db.rpc("ensure_price_lists", {
        p_tenant: self.tenantId,
      });
      expect(again.error).toBeNull();
      expect(again.data?.map(({ id, kind }) => ({ id, kind }))).toEqual([
        { id: stock[me].listId, kind: "wholesale" },
      ]);

      const second = await self.db
        .from("price_lists")
        .insert({ tenant_id: self.tenantId, kind: "retail" });
      expect(second.error?.code).toBe("42501");
    });

    it("can be saved and read the way the app does it", async () => {
      const self = people[me];
      const { listId, productId, customerId } = stock[me];

      const changed = await saveRate(self, listId, productId, 5250);
      expect(changed.error).toBeNull();
      const rated = await self.db
        .from("products")
        .select(RATED_PRODUCT_COLUMNS)
        .eq("id", productId)
        .single();
      expect(rated.error).toBeNull();
      expect(rated.data?.rates).toEqual([
        { price_list_id: listId, rate_paise: 5250 },
      ]);

      const moved = await self.db
        .from("customers")
        .update({ address: "Gali 4", type: "household" })
        .eq("id", customerId)
        .select(CUSTOMER_COLUMNS);
      expect(moved.error).toBeNull();
      expect(moved.data).toEqual([
        {
          id: customerId,
          name: `RLS test customer ${me}`,
          phone: stock[me].phone,
          address: "Gali 4",
          type: "household",
          price_list_id: listId,
          is_active: true,
        },
      ]);
    });

    it("say which rule stopped a second copy", async () => {
      // The app's save action acts on these names.
      const self = people[me];
      const again = (id: string) =>
        self.db.from("customers").insert({
          id,
          tenant_id: self.tenantId,
          name: `RLS test customer ${me}`,
          phone: stock[me].phone,
          type: "retailer",
          price_list_id: stock[me].listId,
        });
      const sameForm = await again(stock[me].customerId);
      expect(sameForm.error?.code).toBe("23505");
      expect(sameForm.error?.message).toContain("customers_pkey");
      const samePhone = await again(crypto.randomUUID());
      expect(samePhone.error?.code).toBe("23505");
      expect(samePhone.error?.message).toContain("customers_tenant_phone_key");
    });

    it(`cannot be read in shop ${other}`, async () => {
      for (const table of [
        "customers",
        "price_lists",
        "price_list_items",
      ] as const) {
        // The rows exist: the secret key, which bypasses RLS, can see them.
        const theirs = people[other].tenantId;
        const exists = await admin
          .from(table)
          .select("tenant_id")
          .eq("tenant_id", theirs);
        expect(exists.data?.length, table).toBeGreaterThan(0);

        const seen = await people[me].db.from(table).select("tenant_id");
        expect(seen.error, table).toBeNull();
        expect(seen.data?.length, table).toBeGreaterThan(0);
        expect(
          seen.data?.map((row) => row.tenant_id),
          table,
        ).not.toContain(theirs);
      }
    });

    it(`cannot be added to, changed in or mixed with shop ${other}`, async () => {
      const self = people[me];
      const them = people[other];

      const planted = await self.db.from("customers").insert({
        tenant_id: them.tenantId,
        name: "Planted",
        type: "retailer",
        price_list_id: stock[other].listId,
      });
      expect(planted.error?.code).toBe("42501");

      const renamed = await self.db
        .from("customers")
        .update({ name: "changed by another shop" })
        .eq("id", stock[other].customerId)
        .select("id");
      expect(renamed.error).toBeNull();
      expect(renamed.data).toEqual([]);

      const theirList = await self.db
        .from("customers")
        .update({ price_list_id: stock[other].listId })
        .eq("id", stock[me].customerId);
      expect(theirList.error?.code).toBe("23503");

      const theirProduct = await self.db.from("price_list_items").insert({
        tenant_id: self.tenantId,
        price_list_id: stock[me].listId,
        product_id: stock[other].productId,
        rate_paise: 100,
      });
      expect(theirProduct.error?.code).toBe("42501");

      const theirLists = await self.db.rpc("ensure_price_lists", {
        p_tenant: them.tenantId,
      });
      expect(theirLists.error?.code).toBe("42501");
    });

    it("cannot be deleted", async () => {
      const { db } = people[me];
      const customer = await db
        .from("customers")
        .delete()
        .eq("id", stock[me].customerId);
      expect(customer.error?.code).toBe("42501");
      const rate = await db
        .from("price_list_items")
        .delete()
        .eq("product_id", stock[me].productId);
      expect(rate.error?.code).toBe("42501");
    });
  });

  it("are hidden from a visitor who is not logged in", async () => {
    for (const table of [
      "customers",
      "price_lists",
      "price_list_items",
    ] as const) {
      const { data } = await visitor.from(table).select("tenant_id");
      expect(data ?? [], table).toEqual([]);
    }
  });
});

describe("people and their logins", () => {
  // Someone who joins shop A with a mobile number and a link.
  const raju = {
    name: `${RUN}raju`,
    phone: `6000${randomBytes(3).readUIntBE(0, 3).toString().padStart(8, "0").slice(-6)}`,
    password: randomBytes(12).toString("base64url"),
  };
  const login = `${raju.phone}@mobile.invalid`;
  let personId: string;
  /** Raju's phone: logs in with the publishable key, as the app does. */
  let phone: Client;

  const logIn = (password: string) =>
    phone.auth.signInWithPassword({ email: login, password });
  const readLink = (token: string) =>
    visitor.rpc("read_person_link", { p_token: token });
  const choosePassword = (token: string, password: string) =>
    visitor.rpc("use_person_link", { p_token: token, p_password: password });

  beforeAll(async () => {
    phone = createClient<Database>(
      setting("NEXT_PUBLIC_SUPABASE_URL"),
      setting("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
      noSession,
    );
    const added = await people.A.db.rpc("add_person", {
      p_tenant: people.A.tenantId,
      p_name: raju.name,
      p_phone: raju.phone,
      p_email: null,
      p_role: "delivery",
    });
    if (added.error?.code === "PGRST202") {
      throw new Error(
        "The people functions are missing: run supabase/migrations/0005_people_and_logins.sql in Supabase's SQL Editor.",
      );
    }
    if (added.error) throw new Error(`Person: ${added.error.message}`);
    personId = added.data[0].person_id;

    const { token } = added.data[0];
    const link = await readLink(token);
    expect(link.error).toBeNull();
    expect(link.data).toEqual([
      {
        kind: "join",
        shop_name: "RLS test shop A",
        person_name: raju.name,
        role: "delivery",
        login,
        has_login: false,
      },
    ]);
    const joined = await choosePassword(token, raju.password);
    expect(joined).toMatchObject({ error: null, data: login });
    expect((await choosePassword(token, raju.password)).error?.code).toBe(
      "RZ004",
    );
  });

  it("Supabase's login server accepts a login made with a link", async () => {
    expect((await logIn("not the password")).error?.status).toBe(400);
    const signIn = await logIn(raju.password);
    expect(signIn.error).toBeNull();
    expect(signIn.data.user).toMatchObject({
      email: login,
      role: "authenticated",
      user_metadata: { name: raju.name },
    });

    // It can read the record back, and change the password.
    expect((await phone.auth.getUser()).data.user?.email).toBe(login);
    const before = raju.password;
    raju.password = randomBytes(12).toString("base64url");
    const changed = await phone.auth.updateUser({
      password: raju.password,
      current_password: before,
    });
    expect(changed.error).toBeNull();
    expect((await logIn(raju.password)).error).toBeNull();

    // So can the dashboard's list of users.
    const all = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    expect(all.error).toBeNull();
    expect(all.data.users.map((user) => user.email)).toContain(login);
  });

  it("opens only that shop, with only that role", async () => {
    expect((await logIn(raju.password)).error).toBeNull();
    const shops = await phone.from("tenants").select("id");
    expect(shops.data).toEqual([{ id: people.A.tenantId }]);
    const roles = await phone.from("memberships").select("role, is_active");
    expect(roles.data).toEqual([{ role: "delivery", is_active: true }]);
    const products = await phone.from("products").select("tenant_id");
    expect(products.data?.length).toBeGreaterThan(0);
    for (const { tenant_id } of products.data ?? []) {
      expect(tenant_id).toBe(people.A.tenantId);
    }
    const list = await phone.rpc("list_people", {
      p_tenant: people.A.tenantId,
    });
    expect(list.error?.code).toBe("42501");
  });

  it("cannot be seen or touched from shop B", async () => {
    const { db, tenantId } = people.B;
    const theirs = await db.rpc("list_people", {
      p_tenant: people.A.tenantId,
    });
    expect(theirs.error?.code).toBe("42501");
    const seen = await db.from("people").select("tenant_id");
    for (const row of seen.data ?? []) expect(row.tenant_id).toBe(tenantId);

    const tries = [
      await db.rpc("make_person_link", { p_person: personId }),
      await db.rpc("set_person_active", {
        p_person: personId,
        p_active: false,
      }),
      await db.rpc("remove_person", { p_person: personId }),
      await db.rpc("change_person", {
        p_person: personId,
        p_name: "Taken",
        p_phone: "6000000000",
        p_email: null,
        p_role: "delivery",
      }),
      await db.rpc("add_person", {
        p_tenant: people.A.tenantId,
        p_name: "Planted",
        p_phone: "6000000000",
        p_email: null,
        p_role: "delivery",
      }),
      await db.rpc("find_people", { p_search: null }),
    ];
    expect(tries.map((result) => result.error?.code)).toEqual(
      Array(tries.length).fill("42501"),
    );
  });

  it("an invitation never opens a login that exists already", async () => {
    const email = `${RUN}b@example.com`; // shop B's merchant admin
    const invited = await people.A.db.rpc("add_person", {
      p_tenant: people.A.tenantId,
      p_name: `${RUN}someone`,
      p_phone: null,
      p_email: email,
      p_role: "delivery",
    });
    // The Starter plan has one delivery login, and Raju has it.
    expect(invited.error).toMatchObject({ code: "RZ001", details: "1" });

    const asStaff = await people.A.db.rpc("add_person", {
      p_tenant: people.A.tenantId,
      p_name: `${RUN}someone`,
      p_phone: null,
      p_email: email,
      p_role: "merchant_staff",
    });
    expect(asStaff.error).toBeNull();
    const token = asStaff.data?.[0].token ?? "";
    expect((await readLink(token)).data?.[0].has_login).toBe(true);
    const taken = await choosePassword(token, "a-new-password-1");
    expect(taken.error?.code).toBe("RZ007");
  });

  it("a new password ends the old one and every open session", async () => {
    expect((await logIn(raju.password)).error).toBeNull();
    const link = await people.A.db.rpc("make_person_link", {
      p_person: personId,
    });
    expect(link.error).toBeNull();
    const next = randomBytes(12).toString("base64url");
    const changed = await choosePassword(link.data ?? "", next);
    expect(changed).toMatchObject({ error: null, data: login });

    expect((await phone.auth.getUser()).error).not.toBeNull();
    expect((await logIn(raju.password)).error?.status).toBe(400);
    expect((await logIn(next)).error).toBeNull();
    raju.password = next;
  });

  it("switched off, the shop is closed to them", async () => {
    expect((await logIn(raju.password)).error).toBeNull();
    const off = await people.A.db.rpc("set_person_active", {
      p_person: personId,
      p_active: false,
    });
    expect(off.error).toBeNull();
    expect((await phone.from("tenants").select("id")).data).toEqual([]);
    expect((await phone.from("products").select("id")).data).toEqual([]);
  });

  it("cannot also be a customer of the shop with the same number", async () => {
    const { db, tenantId } = people.A;
    const lists = await db.rpc("ensure_price_lists", { p_tenant: tenantId });
    const newCustomer = (phone: string) =>
      db.from("customers").insert({
        tenant_id: tenantId,
        name: `${RUN}customer ${phone}`,
        phone,
        type: "household",
        price_list_id: lists.data?.[0].id ?? "",
      });
    const newPerson = (phone: string) =>
      db.rpc("add_person", {
        p_tenant: tenantId,
        p_name: `${RUN}sonu`,
        p_phone: phone,
        p_email: null,
        p_role: "delivery",
      });

    // Shop A's own customer, from the tests above.
    const taken = await newPerson("9000000001");
    expect(
      taken.error,
      "Run supabase/migrations/0006_one_number_one_role.sql in Supabase's SQL Editor.",
    ).toMatchObject({ code: "RZ008", details: "RLS test customer A" });

    // Both at the same moment, from two phones: only one gets the number.
    const both = await Promise.all([
      newCustomer("9000000003"),
      newPerson("9000000003"),
    ]);
    expect(both.map(({ error }) => error?.code ?? "saved").sort()).toEqual([
      "RZ008",
      "saved",
    ]);

    // Raju is switched off by now, so his number is free for a customer. Then
    // he cannot be switched on again.
    expect((await newCustomer(raju.phone)).error).toBeNull();
    const on = await db.rpc("set_person_active", {
      p_person: personId,
      p_active: true,
    });
    expect(on.error?.code).toBe(both[1].error ? "RZ008" : "RZ001");
  });

  it("are hidden from a visitor who is not logged in", async () => {
    expect((await visitor.from("people").select("id")).data ?? []).toEqual([]);
    const list = await visitor.rpc("list_people", {
      p_tenant: people.A.tenantId,
    });
    expect(list.error?.code).toBe("42501");
    expect((await readLink("0".repeat(32))).data).toEqual([]);
  });
});

describe("a visitor who is not logged in", () => {
  it("sees no tenants, subscriptions or memberships rows", async () => {
    for (const table of ["tenants", "subscriptions", "memberships"] as const) {
      const { data } = await visitor.from(table).select("id");
      // Either "permission denied" (no data) or zero rows: nothing leaks.
      expect(data ?? []).toEqual([]);
    }
  });
});
