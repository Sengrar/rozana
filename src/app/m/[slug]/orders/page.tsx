import type { Metadata } from "next";

import { IconOrders } from "@/components/icons";
import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { requireShop } from "@/lib/shop-context";

import { TabPlaceholder } from "../_components/tab-placeholder";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage(props: PageProps<"/m/[slug]/orders">) {
  const { slug } = await props.params;
  await requireShop(slug, SHOP_MANAGER_ROLES);

  return (
    <TabPlaceholder
      title={{ hi: "ऑर्डर", en: "Orders" }}
      icon={<IconOrders />}
      empty={{ hi: "अभी कोई ऑर्डर नहीं", en: "No orders yet" }}
      detail={{
        hi: "यहाँ हर दिन के ऑर्डर दिखेंगे: फ़ोन से आए, रोज़ के फिक्स ऑर्डर, और जो आप ख़ुद लिखें।",
        en: "Every day's orders will show here: from phones, standing orders, and the ones you write in yourself.",
      }}
      when={{ hi: "जल्द, M1 में", en: "Coming in M1" }}
    />
  );
}
