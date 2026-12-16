import Link from "next/link";
import type { ReactNode } from "react";

import { Bi } from "@/components/bi";
import { BottomNav, type NavItem } from "@/components/bottom-nav";
import {
  IconCustomers,
  IconMore,
  IconOrders,
  IconProducts,
  IconRoute,
  IconToday,
} from "@/components/icons";
import { shopRoleLabels, type ShopRole } from "@/lib/auth/roles";

/** The bottom tabs for a role: delivery boys see only their route. */
export function shopNavItems(slug: string, role: ShopRole): NavItem[] {
  const base = `/m/${slug}`;
  const more: NavItem = {
    href: `${base}/more`,
    hi: "और",
    en: "More",
    icon: <IconMore />,
  };

  if (role === "delivery") {
    return [
      { href: `${base}/route`, hi: "रूट", en: "Route", icon: <IconRoute /> },
      more,
    ];
  }

  return [
    { href: base, hi: "आज", en: "Today", icon: <IconToday />, exact: true },
    {
      href: `${base}/orders`,
      hi: "ऑर्डर",
      en: "Orders",
      icon: <IconOrders />,
    },
    {
      href: `${base}/customers`,
      hi: "ग्राहक",
      en: "Customers",
      icon: <IconCustomers />,
    },
    {
      href: `${base}/products`,
      hi: "माल",
      en: "Products",
      icon: <IconProducts />,
    },
    more,
  ];
}

/**
 * The frame of the shop app: shop name on top, tabs at the bottom, the page
 * in between. Kept free of data loading so the preview page can show it too.
 */
export function ShopAppShell({
  shopName,
  role,
  isActive,
  navItems,
  children,
}: {
  shopName: string;
  role: ShopRole;
  isActive: boolean;
  navItems: NavItem[];
  children: ReactNode;
}) {
  const roleLabel = shopRoleLabels[role];

  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-10 border-b-4 border-double border-rule-strong bg-sheet">
        {/* 60 px, and 4 for the rule: sticky headings below use top-16. */}
        <div className="mx-auto flex h-15 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate text-lg leading-snug font-bold">
              {shopName}
            </p>
            <p className="truncate text-xs text-ink-muted">
              <Bi hi={roleLabel.hi} en={roleLabel.en} />
            </p>
          </div>
          {role === "support" && (
            <Link
              href="/admin"
              className="inline-flex min-h-12 shrink-0 items-center text-sm text-action underline"
            >
              <Bi hi="सुपर एडमिन" en="Super admin" />
            </Link>
          )}
        </div>
        {!isActive && (
          <p
            role="status"
            className="border-t border-rule bg-paper px-4 py-1.5 text-center text-sm text-margin"
          >
            <Bi
              hi="यह दुकान अभी बंद है, ग्राहक ऑर्डर नहीं कर सकते।"
              en="This shop is switched off. Customers cannot order."
            />
          </p>
        )}
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-4">{children}</main>

      <BottomNav items={navItems} />
    </div>
  );
}
