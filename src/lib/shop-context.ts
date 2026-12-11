import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { isShopAppRole, type ShopRole } from "@/lib/auth/roles";
import { getViewer, type Viewer } from "@/lib/auth/viewer";
import { shopUrl } from "@/lib/hosts";
import { createClient } from "@/lib/supabase/server";

/** Who is using a shop's app, in which shop, and as what. */
export type ShopContext = {
  viewer: Viewer;
  shop: { id: string; slug: string; name: string; isActive: boolean };
  role: ShopRole;
};

type Lookup = ShopContext | "signed-out" | "customer" | "denied";

const lookUpShop = cache(async (slug: string): Promise<Lookup> => {
  const viewer = await getViewer();
  if (!viewer) return "signed-out";

  const membership = viewer.memberships.find((m) => m.tenantSlug === slug);
  if (membership && isShopAppRole(membership.role)) {
    return {
      viewer,
      shop: {
        id: membership.tenantId,
        slug: membership.tenantSlug,
        name: membership.tenantName,
        isActive: membership.tenantActive,
      },
      role: membership.role,
    };
  }

  // A super admin may open any shop's app to help (support). Row-level
  // security already lets platform admins read every shop.
  if (viewer.isPlatformAdmin) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tenants")
      .select("id, slug, name, is_active")
      .eq("slug", slug)
      .maybeSingle();
    if (error) throw new Error(`Could not load shop: ${error.message}`);
    if (!data) return "denied";
    return {
      viewer,
      shop: {
        id: data.id,
        slug: data.slug,
        name: data.name,
        isActive: data.is_active,
      },
      role: "support",
    };
  }

  if (membership?.role === "customer") return "customer";
  return "denied";
});

/**
 * Guard for every layout, page and action under /m/<shop>. Cached for one
 * request. Customers are sent to the shop's storefront; people with no role
 * in the shop to their account page. `allowed` narrows the roles further;
 * a delivery boy outside his pages lands on his route.
 */
export async function requireShop(
  slug: string,
  allowed?: ShopRole[],
): Promise<ShopContext> {
  const result = await lookUpShop(slug);
  if (result === "signed-out") {
    redirect(`/login?next=${encodeURIComponent(`/m/${slug}`)}`);
  }
  if (result === "customer") redirect(shopUrl(slug));
  if (result === "denied") redirect("/account?denied=shop");

  if (allowed && !allowed.includes(result.role)) {
    redirect(result.role === "delivery" ? `/m/${slug}/route` : `/m/${slug}`);
  }
  return result;
}
