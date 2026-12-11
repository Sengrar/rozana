import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import { APP_NAME } from "@/lib/brand";
import { classifyHost } from "@/lib/hosts";
import { getShopBySlug } from "@/lib/shops";

const PAPER = "#f6f2e8";

const ICONS: MetadataRoute.Manifest["icons"] = [
  {
    src: "/icons/app-192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/app-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/app-maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
];

/**
 * The web app manifest: what a phone needs to install the app (D8). It
 * depends on the address (D28):
 * - app.<domain>, and one-address mode: the shop app, opening at /start
 * - <shop>.<domain>: that shop's storefront, under the shop's own name
 * - our website: not installable (display "browser")
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const host = classifyHost((await headers()).get("host"));

  if (host.kind === "app" || host.kind === "single") {
    return {
      id: "/start",
      name: APP_NAME,
      short_name: APP_NAME,
      description:
        "दुकान का ऐप: ऑर्डर, ग्राहक, माल, डिलीवरी और उधार खाता / Shop app: orders, customers, products, delivery and credit ledger",
      lang: "hi-IN",
      start_url: "/start",
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: PAPER,
      theme_color: PAPER,
      icons: ICONS,
    };
  }

  if (host.kind === "shop") {
    const shop = await getShopBySlug(host.slug);
    if (shop) {
      return {
        id: "/",
        name: shop.name,
        short_name: shop.name,
        description: `${shop.name}: फ़ोन से ऑर्डर करें / Order on your phone`,
        lang: "hi-IN",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: PAPER,
        theme_color: PAPER,
        icons: ICONS,
      };
    }
  }

  return {
    name: APP_NAME,
    short_name: APP_NAME,
    start_url: "/",
    display: "browser",
    icons: ICONS,
  };
}
