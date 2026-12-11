import type { ReactNode } from "react";

import type { Message } from "@/lib/form-state";

import { Bi } from "./bi";

/**
 * What a list shows when it has nothing in it yet: what will appear, and why.
 * Inside a Sheet, put it in a SheetSection so it stays clear of the margin.
 */
export function EmptyState({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: Message;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      {icon && (
        <span className="mb-3 block h-10 w-10 text-rule-strong">{icon}</span>
      )}
      <p className="text-lg font-semibold">
        <Bi hi={title.hi} en={title.en} layout="stack" />
      </p>
      {children && (
        <div className="mt-2 max-w-sm text-ink-muted">{children}</div>
      )}
    </div>
  );
}
