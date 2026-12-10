import type { Metadata } from "next";

import { IconCustomers } from "@/components/icons";
import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { requireShop } from "@/lib/shop-context";

import { TabPlaceholder } from "../_components/tab-placeholder";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage(
  props: PageProps<"/m/[slug]/customers">,
) {
  const { slug } = await props.params;
  await requireShop(slug, SHOP_MANAGER_ROLES);

  return (
    <TabPlaceholder
      title={{ hi: "ग्राहक", en: "Customers" }}
      icon={<IconCustomers />}
      empty={{ hi: "अभी कोई ग्राहक नहीं", en: "No customers yet" }}
      detail={{
        hi: "नाम, फ़ोन, पता, और दुकानदार हैं या घर वाले। हर ग्राहक का अपना रेट और उधार खाता।",
        en: "Name, phone, address, and whether they are a shop or a household. Each customer gets their own rates and credit account.",
      }}
      when={{ hi: "जल्द, M1 में", en: "Coming in M1" }}
    />
  );
}
