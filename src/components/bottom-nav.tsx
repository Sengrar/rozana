"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type NavItem = {
  href: string;
  hi: string;
  en: string;
  icon: ReactNode;
  /** Only this exact path counts as this tab (used for the shop's home). */
  exact?: boolean;
};

/**
 * The tab bar at the bottom of the shop app: big targets for a thumb on a
 * small phone, with Hindi and English under each icon.
 */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="मुख्य / Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t-4 border-double border-rule-strong bg-sheet pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-2xl">
        {items.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-[3px] px-1 pt-1.5 pb-1 ${
                  active
                    ? "border-action text-action"
                    : "border-transparent text-ink-muted"
                }`}
              >
                <span className="block h-6 w-6">{item.icon}</span>
                <span
                  lang="hi"
                  className="text-sm leading-tight font-semibold whitespace-nowrap"
                >
                  {item.hi}
                </span>
                <span
                  lang="en"
                  className="text-[11px] leading-tight whitespace-nowrap"
                >
                  {item.en}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
