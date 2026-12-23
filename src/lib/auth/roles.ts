import type { Enums } from "@/lib/supabase/database.types";

export type MemberRole = Enums<"member_role">;

export const memberRoles: MemberRole[] = [
  "merchant_admin",
  "merchant_staff",
  "delivery",
  "customer",
];

export function isMemberRole(value: string): value is MemberRole {
  return (memberRoles as string[]).includes(value);
}

/** Hindi + English names for every role, including the platform's own. */
export const roleLabels: Record<
  MemberRole | "super_admin",
  { hi: string; en: string }
> = {
  super_admin: { hi: "सुपर एडमिन", en: "Super admin" },
  merchant_admin: { hi: "मालिक", en: "Owner (admin)" },
  merchant_staff: { hi: "स्टाफ़", en: "Staff" },
  delivery: { hi: "डिलीवरी", en: "Delivery" },
  customer: { hi: "ग्राहक", en: "Customer" },
};

/** Roles that use the shop app (app.<domain>/m/<shop>, D28). */
export type ShopAppMemberRole = Exclude<MemberRole, "customer">;

export function isShopAppRole(role: MemberRole): role is ShopAppMemberRole {
  return role !== "customer";
}

/**
 * Someone's role inside one shop's app. "support" is a super admin who is not
 * a member of the shop but opens its app to help.
 */
export type ShopRole = ShopAppMemberRole | "support";

export const shopRoleLabels: Record<ShopRole, { hi: string; en: string }> = {
  merchant_admin: roleLabels.merchant_admin,
  merchant_staff: roleLabels.merchant_staff,
  delivery: roleLabels.delivery,
  support: { hi: "सहायता (सुपर एडमिन)", en: "Support (super admin)" },
};

/** Roles that manage the shop: products, customers, orders. */
export const SHOP_MANAGER_ROLES: ShopRole[] = [
  "merchant_admin",
  "merchant_staff",
  "support",
];

/** Roles that manage the shop's people and their logins. */
export const PEOPLE_MANAGER_ROLES: ShopRole[] = ["merchant_admin", "support"];
