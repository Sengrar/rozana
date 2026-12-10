import { Bi } from "@/components/bi";

/** Shown inside the shop app while a tab loads on a slow connection. */
export default function ShopAppLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-3">
      <p className="text-ink-muted">
        <Bi hi="रुकिए…" en="Loading…" />
      </p>
      <div className="border border-rule-strong bg-sheet">
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="h-14 animate-pulse border-b border-rule last:border-b-0"
          />
        ))}
      </div>
    </div>
  );
}
