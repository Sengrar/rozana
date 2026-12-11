import type { Metadata } from "next";

import { IconRoute } from "@/components/icons";
import { requireShop } from "@/lib/shop-context";

import { TabPlaceholder } from "../_components/tab-placeholder";

export const metadata: Metadata = { title: "Route" };

/** The delivery boy's home. Owners and staff may open it too. */
export default async function RoutePage(props: PageProps<"/m/[slug]/route">) {
  const { slug } = await props.params;
  await requireShop(slug);

  return (
    <TabPlaceholder
      title={{ hi: "आज का रूट", en: "Today's route" }}
      icon={<IconRoute />}
      empty={{ hi: "आज कोई डिलीवरी नहीं", en: "No deliveries today" }}
      detail={{
        hi: "दुकानें क्रम से, डिलीवर हुआ या नहीं, और नकद या UPI वसूली।",
        en: "Stops in order, delivered or not, and cash or UPI collected.",
      }}
      when={{ hi: "M2 में", en: "Coming in M2" }}
    />
  );
}
