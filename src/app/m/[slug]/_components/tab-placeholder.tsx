import type { ReactNode } from "react";

import { Bi } from "@/components/bi";
import { EmptyState } from "@/components/empty-state";
import { Sheet, SheetSection } from "@/components/sheet";
import type { Message } from "@/lib/form-state";

/** A tab whose screens come in a later step: says what will be here, and when. */
export function TabPlaceholder({
  title,
  icon,
  empty,
  detail,
  when,
}: {
  title: Message;
  icon: ReactNode;
  empty: Message;
  detail: Message;
  when: Message;
}) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        <Bi hi={title.hi} en={title.en} />
      </h1>
      <Sheet>
        <SheetSection>
          <EmptyState icon={icon} title={empty}>
            <Bi hi={detail.hi} en={detail.en} layout="stack" />
            <p className="mt-3 text-sm font-semibold text-action">
              <Bi hi={when.hi} en={when.en} />
            </p>
          </EmptyState>
        </SheetSection>
      </Sheet>
    </div>
  );
}
