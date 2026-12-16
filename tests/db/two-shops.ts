/**
 * The people and shops the rule tests use. Shop A has an owner, a staff
 * member, a delivery person and a customer; shop B has an owner. The super
 * admin belongs to neither.
 */
import type { PGlite } from "@electric-sql/pglite";

import { createLocalDb } from "./local-db";

export const SHOP_A = "aaaaaaaa-0000-4000-8000-000000000000";
export const SHOP_B = "bbbbbbbb-0000-4000-8000-000000000000";

export const owner = { userId: "00000000-0000-4000-8000-000000000001" };
export const staff = { userId: "00000000-0000-4000-8000-000000000002" };
export const delivery = { userId: "00000000-0000-4000-8000-000000000003" };
export const customer = { userId: "00000000-0000-4000-8000-000000000004" };
export const ownerOfB = { userId: "00000000-0000-4000-8000-000000000005" };
export const superAdmin = { userId: "00000000-0000-4000-8000-000000000006" };

// Postgres error codes.
export const NOT_ALLOWED = "42501";
export const DUPLICATE = "23505";
export const RULE_BROKEN = "23514";
export const NO_SUCH_ROW = "23503";

/** A fresh local database with the people and both shops, on the Starter plan. */
export async function createTwoShops(): Promise<PGlite> {
  const db = await createLocalDb();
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
    insert into public.subscriptions (tenant_id, plan_id)
      select t.id, p.id from public.tenants t, public.plans p
      where p.code = 'starter';
  `);
  return db;
}

/** Moves a shop to another plan, as the super admin does. */
export async function setPlan(db: PGlite, shop: string, code: string) {
  await db.query(
    `update public.subscriptions
     set plan_id = (select id from public.plans where code = $2)
     where tenant_id = $1`,
    [shop, code],
  );
}
