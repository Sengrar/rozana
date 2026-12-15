"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { Bi } from "@/components/bi";
import { Button, ChoiceField, Field, FormMessage } from "@/components/ui";
import {
  PRODUCT_NAME_MAX,
  productUnits,
  unitLabels,
  type Product,
} from "@/lib/products";
import { useFormAction } from "@/lib/use-form-action";

import { addProduct, saveProduct } from "../actions";

const unitChoices = productUnits.map((unit) => ({
  value: unit,
  ...unitLabels[unit],
}));

/** Adds a product, or changes `product` when one is given. */
export function ProductForm({
  shopSlug,
  product,
}: {
  shopSlug: string;
  product?: Product;
}) {
  const [state, formAction, pending] = useFormAction(
    product ? saveProduct : addProduct,
  );
  // After an error, show what was typed, not what is saved.
  const typed = state.status === "error" ? state.values : undefined;
  const firstField = useRef<HTMLInputElement>(null);

  // One added: go straight on to the next, with the keyboard ready.
  useEffect(() => {
    if (state.status !== "ok") return;
    window.scrollTo({ top: 0 });
    firstField.current?.focus({ preventScroll: true });
  }, [state]);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="shop" value={shopSlug} />
      {product && <input type="hidden" name="product_id" value={product.id} />}

      {state.status === "ok" && (
        <div>
          <FormMessage state={state} />
          <Link
            href={`/m/${shopSlug}/products`}
            className="inline-flex min-h-12 items-center text-action underline"
          >
            <Bi hi="पूरी सूची देखें" en="See the full list" />
          </Link>
        </div>
      )}

      <div className="space-y-3">
        <Field
          ref={firstField}
          id="name_hi"
          name="name_hi"
          lang="hi"
          label={<Bi hi="नाम हिंदी में" en="Name in Hindi" />}
          placeholder="जैसे: ब्रेड 400 ग्राम"
          defaultValue={typed ? typed.name_hi : (product?.name_hi ?? "")}
          maxLength={PRODUCT_NAME_MAX}
          autoComplete="off"
          enterKeyHint="next"
        />
        <Field
          id="name_en"
          name="name_en"
          lang="en"
          label={<Bi hi="नाम अंग्रेज़ी में" en="Name in English" />}
          hint={
            <Bi
              hi="एक ही भाषा में भी चलेगा।"
              en="One language is enough."
              layout="stack"
            />
          }
          placeholder="e.g. Bread 400 g"
          defaultValue={typed ? typed.name_en : (product?.name_en ?? "")}
          maxLength={PRODUCT_NAME_MAX}
          autoComplete="off"
        />
      </div>

      <ChoiceField
        name="unit"
        legend={<Bi hi="किस इकाई में बिकता है?" en="Sold by" />}
        choices={unitChoices}
        defaultValue={typed ? typed.unit : product?.unit}
        required
      />

      {product && (
        <ChoiceField
          name="is_active"
          legend={<Bi hi="चालू या बंद" en="On or off" />}
          hint={
            <Bi
              hi="जो माल अब नहीं बेचते, उसे बंद कर दें। पुराने हिसाब में वह बना रहेगा।"
              en="Switch off what you no longer sell. Old records keep it."
              layout="stack"
            />
          }
          choices={[
            { value: "on", hi: "चालू", en: "On" },
            { value: "off", hi: "बंद", en: "Off" },
          ]}
          defaultValue={
            typed ? typed.is_active : product.is_active ? "on" : "off"
          }
          required
          className="grid-cols-2"
        />
      )}

      {state.status === "error" && <FormMessage state={state} />}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="सेव हो रहा है…" en="Saving…" />
        ) : product ? (
          <Bi hi="सेव करें" en="Save" />
        ) : (
          <Bi hi="माल जोड़ें" en="Add product" />
        )}
      </Button>
    </form>
  );
}
