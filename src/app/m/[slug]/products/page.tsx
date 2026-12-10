import type { Metadata } from "next";

import { IconProducts } from "@/components/icons";
import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { requireShop } from "@/lib/shop-context";

import { TabPlaceholder } from "../_components/tab-placeholder";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage(
  props: PageProps<"/m/[slug]/products">,
) {
  const { slug } = await props.params;
  await requireShop(slug, SHOP_MANAGER_ROLES);

  return (
    <TabPlaceholder
      title={{ hi: "माल", en: "Products" }}
      icon={<IconProducts />}
      empty={{ hi: "अभी कोई माल नहीं", en: "No products yet" }}
      detail={{
        hi: "नाम हिंदी और अंग्रेज़ी में, इकाई (पीस, पैकेट, किलो, लीटर, क्रेट), फ़ोटो, और चालू या बंद।",
        en: "Names in Hindi and English, unit (piece, packet, kg, litre, crate), photo, and on or off.",
      }}
      when={{ hi: "जल्द, M1 में", en: "Coming in M1" }}
    />
  );
}
