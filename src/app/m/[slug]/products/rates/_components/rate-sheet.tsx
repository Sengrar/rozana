"use client";

import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { Bi } from "@/components/bi";
import { MarginLines, Sheet } from "@/components/sheet";
import { Button, FormMessage } from "@/components/ui";
import { idleState, message, type FormState } from "@/lib/form-state";
import { productName, unitLabels } from "@/lib/products";
import {
  parseRate,
  priceListLabel,
  rateText,
  type PriceList,
  type RateChange,
  type RatedProduct,
} from "@/lib/rates";
import { saveOrExplain } from "@/lib/use-form-action";
import { useLeaveWarning } from "@/lib/use-leave-warning";

import { saveRates } from "../actions";

const notSavedYet = message(
  "बदले हुए रेट सेव नहीं हुए हैं। फिर भी जाएँ?",
  "The rates you changed are not saved. Leave anyway?",
);

// The headings stay in view below the app's header (h-16) on a long list, so a
// retail rate does not land in the wholesale column.
const headingClass =
  "sticky top-16 z-[1] border-b-4 border-double border-rule-strong bg-sheet py-2";

/** One box: an item's rate in one list. */
type Box = RateChange & { id: string; label: string };

function findBoxes(products: RatedProduct[], lists: PriceList[]) {
  const boxes = new Map<string, Box>();
  for (const product of products) {
    const name = productName(product);
    for (const list of lists) {
      const { hi, en } = priceListLabel(list, lists);
      const id = `rate-${list.id}-${product.id}`;
      const saved = product.rates.find((r) => r.price_list_id === list.id);
      boxes.set(id, {
        id,
        listId: list.id,
        productId: product.id,
        paise: saved?.rate_paise ?? null,
        label:
          lists.length > 1
            ? `${name.hi}, ${hi} रेट / ${name.en}, ${en} rate`
            : `${name.hi}, रेट / ${name.en}, rate`,
      });
    }
  }
  return boxes;
}

/**
 * The rate list as a page of the register: rates are written straight into the
 * columns. Nothing is saved until the button is pressed, and then only the
 * boxes that were changed.
 */
export function RateSheet({
  shopSlug,
  lists,
  products,
}: {
  shopSlug: string;
  lists: PriceList[];
  products: RatedProduct[];
}) {
  // What was typed, only for boxes that differ from what is saved.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [state, setState] = useState<FormState>(idleState);
  const [pending, startSaving] = useTransition();
  const boxes = findBoxes(products, lists);
  const changed = Object.keys(typed).length;
  useLeaveWarning(changed > 0, notSavedYet);

  const write = useCallback((id: string, text: string, savedText: string) => {
    setState(idleState);
    setTyped((before) => {
      const after = { ...before, [id]: text };
      if (text === savedText) delete after[id];
      return after;
    });
  }, []);

  // On a slow connection people start typing before this script has arrived.
  // Without this, those rates would stay on screen looking saved, but not be.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    for (const box of form.current?.querySelectorAll("input") ?? []) {
      if (box.value !== box.defaultValue) {
        write(box.id, box.value, box.defaultValue);
      }
    }
  }, [write]);

  function save(event: FormEvent) {
    event.preventDefault();
    const changes: RateChange[] = [];
    for (const [id, text] of Object.entries(typed)) {
      const box = boxes.get(id);
      if (!box) continue;
      const paise = parseRate(text);
      if (paise === "invalid") {
        setState({
          status: "error",
          message: message(
            "यह रेट समझ नहीं आया। ऐसे लिखें: 52 या 52.50",
            "This rate is not clear. Write it like 52 or 52.50.",
          ),
        });
        document.getElementById(id)?.focus();
        return;
      }
      changes.push({ listId: box.listId, productId: box.productId, paise });
    }
    if (changes.length === 0) return;

    startSaving(async () => {
      const result = await saveOrExplain(() => saveRates(shopSlug, changes));
      startSaving(() => {
        setState(result);
        if (result.status === "ok") setTyped({});
      });
    });
  }

  /** Enter goes on to the next box, and from the last one to the button. */
  function goToNext(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) {
      return;
    }
    event.preventDefault();
    const stops = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        "input, button[type=submit]",
      ),
    ];
    stops[stops.indexOf(event.target) + 1]?.focus();
  }

  return (
    <form ref={form} onSubmit={save} onKeyDown={goToNext} noValidate>
      <fieldset disabled={pending} className="contents">
        <Sheet>
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                <th
                  scope="col"
                  className={`${headingClass} pr-2 pl-9 text-left sm:pl-14`}
                >
                  <MarginLines />
                  <Bi hi="माल" en="Item" layout="stack" />
                </th>
                {lists.map((list) => {
                  const { hi, en } = priceListLabel(list, lists);
                  return (
                    <th
                      key={list.id}
                      scope="col"
                      className={`${headingClass} border-l px-2 text-right ${lists.length > 1 ? "w-20 sm:w-32" : "w-28 sm:w-40"}`}
                    >
                      <Bi hi={hi} en={en} layout="stack" />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const unit = unitLabels[product.unit];
                return (
                  <tr key={product.id} className="group">
                    <th
                      scope="row"
                      className="border-b border-rule py-2 pr-2 pl-9 text-left leading-snug font-normal group-last:border-b-0 sm:pl-14"
                    >
                      <span
                        lang={product.name_hi ? "hi" : "en"}
                        className="block font-semibold break-words"
                      >
                        {product.name_hi ?? product.name_en}
                      </span>
                      <span className="text-sm text-ink-muted">
                        <Bi hi={unit.hi} en={unit.en} />
                      </span>
                    </th>
                    {lists.map((list) => {
                      const box = boxes.get(`rate-${list.id}-${product.id}`);
                      return (
                        box && (
                          <RateBox
                            key={box.id}
                            id={box.id}
                            label={box.label}
                            savedText={rateText(box.paise)}
                            typed={typed[box.id]}
                            onWrite={write}
                          />
                        )
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Sheet>

        {(changed > 0 || state.status !== "idle") && (
          <div className="sticky bottom-20 mt-3 space-y-2 border border-rule-strong bg-sheet p-3">
            <FormMessage state={state} />
            {changed > 0 && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setTyped({});
                    setState(idleState);
                  }}
                >
                  <Bi hi="रहने दें" en="Undo" layout="stack" />
                </Button>
                <Button type="submit" className="flex-1">
                  {pending ? (
                    <Bi hi="सेव हो रहा है…" en="Saving…" layout="stack" />
                  ) : (
                    <Bi
                      hi={`${changed} रेट सेव करें`}
                      en={
                        changed === 1 ? "Save 1 rate" : `Save ${changed} rates`
                      }
                      layout="stack"
                    />
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </fieldset>
    </form>
  );
}

/** Drawn again only when its own text changes, so typing stays quick. */
const RateBox = memo(function RateBox({
  id,
  label,
  savedText,
  typed,
  onWrite,
}: {
  id: string;
  label: string;
  savedText: string;
  /** What was typed here, if it differs from what is saved. */
  typed: string | undefined;
  onWrite: (id: string, text: string, savedText: string) => void;
}) {
  const isChanged = typed !== undefined;
  const isWrong = isChanged && parseRate(typed) === "invalid";

  return (
    <td className="relative border-b border-l border-rule p-0 group-last:border-b-0">
      <input
        id={id}
        aria-label={label}
        aria-invalid={isWrong || undefined}
        inputMode="decimal"
        enterKeyHint="next"
        autoComplete="off"
        maxLength={12}
        placeholder="—"
        value={typed ?? savedText}
        onChange={(event) => onWrite(id, event.target.value, savedText)}
        onFocus={(event) => event.target.select()}
        className={`absolute inset-0 h-full w-full scroll-mt-36 scroll-mb-48 bg-transparent px-2 text-right text-lg tabular-nums focus-visible:-outline-offset-2 ${isWrong ? "font-bold text-margin" : isChanged ? "font-bold text-action" : ""}`}
      />
    </td>
  );
});
