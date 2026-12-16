"use client";

import Link from "next/link";
import { useEffect, useRef, type FormEvent } from "react";

import { Bi } from "@/components/bi";
import {
  Button,
  ChoiceField,
  Field,
  FormMessage,
  TextAreaField,
} from "@/components/ui";
import {
  CUSTOMER_ADDRESS_MAX,
  CUSTOMER_NAME_MAX,
  customerTypeLabels,
  customerTypes,
  isCustomerType,
  usualPriceList,
  type Customer,
} from "@/lib/customers";
import { formatPhone } from "@/lib/phones";
import { priceListLabel, type PriceList } from "@/lib/rates";
import { useFormAction } from "@/lib/use-form-action";

import { addCustomer, saveCustomer } from "../actions";

const typeChoices = customerTypes.map((type) => ({
  value: type,
  ...customerTypeLabels[type],
}));

/** Adds a customer, or changes `customer` when one is given. */
export function CustomerForm({
  shopSlug,
  lists,
  customer,
}: {
  shopSlug: string;
  /** The shop's rate lists. With only one there is nothing to choose. */
  lists: PriceList[];
  customer?: Customer;
}) {
  const [state, formAction, pending] = useFormAction(
    customer ? saveCustomer : addCustomer,
  );
  // After an error, show what was typed, not what is saved.
  const typed = state.status === "error" ? state.values : undefined;
  const firstField = useRef<HTMLInputElement>(null);
  const rateChosen = useRef(customer !== undefined);
  // A new customer keeps one id until they are saved. If a save gets through
  // but its answer is lost, trying again then does not add them twice.
  const newId = useRef<string>(undefined);

  function save(formData: FormData) {
    if (!customer) {
      newId.current ??= crypto.randomUUID();
      formData.set("new_id", newId.current);
    }
    formAction(formData);
  }

  // One added: go straight on to the next, with the keyboard ready.
  useEffect(() => {
    if (state.status !== "ok") return;
    newId.current = undefined;
    rateChosen.current = false;
    window.scrollTo({ top: 0 });
    firstField.current?.focus({ preventScroll: true });
  }, [state]);

  /**
   * Saying "shop" or "household" also picks that kind's usual rate. It stops
   * as soon as someone picks the rate themselves.
   *
   * Keep this on onInput. After a save React empties the form but still thinks
   * the old box is ticked, so onChange stays silent when the next customer is
   * of the same kind.
   */
  function pickUsualRate(event: FormEvent<HTMLFormElement>) {
    const { name, value } = event.target as HTMLInputElement;
    if (name === "price_list_id") rateChosen.current = true;
    if (name !== "type" || rateChosen.current || !isCustomerType(value)) return;

    const usual = lists.find((list) => list.kind === usualPriceList[value]);
    const boxes = event.currentTarget.elements.namedItem("price_list_id");
    if (usual && boxes instanceof RadioNodeList) boxes.value = usual.id;
  }

  return (
    <form action={save} onInput={pickUsualRate} className="space-y-5">
      <input type="hidden" name="shop" value={shopSlug} />
      {customer && (
        <input type="hidden" name="customer_id" value={customer.id} />
      )}

      {state.status === "ok" && (
        <div>
          <FormMessage state={state} />
          <Link
            href={`/m/${shopSlug}/customers`}
            className="inline-flex min-h-12 items-center text-action underline"
          >
            <Bi hi="पूरी सूची देखें" en="See the full list" />
          </Link>
        </div>
      )}

      <div className="space-y-3">
        <Field
          ref={firstField}
          id="name"
          name="name"
          label={<Bi hi="नाम" en="Name" />}
          placeholder="जैसे: शर्मा किराना स्टोर"
          defaultValue={typed ? typed.name : (customer?.name ?? "")}
          maxLength={CUSTOMER_NAME_MAX}
          autoComplete="off"
          enterKeyHint="next"
        />
        <Field
          id="phone"
          name="phone"
          type="tel"
          label={<Bi hi="मोबाइल नंबर" en="Mobile number" />}
          hint={
            <Bi
              hi="न हो तो ख़ाली छोड़ दें।"
              en="Leave it empty if you don't have it."
              layout="stack"
            />
          }
          placeholder="98765 43210"
          defaultValue={
            typed
              ? typed.phone
              : customer?.phone
                ? formatPhone(customer.phone)
                : ""
          }
          maxLength={20}
          autoComplete="off"
          enterKeyHint="next"
        />
        <TextAreaField
          id="address"
          name="address"
          label={<Bi hi="पता" en="Address" />}
          placeholder="गली, मोहल्ला, पास की पहचान"
          defaultValue={typed ? typed.address : (customer?.address ?? "")}
          maxLength={CUSTOMER_ADDRESS_MAX}
          autoComplete="off"
        />
      </div>

      <ChoiceField
        name="type"
        legend={<Bi hi="दुकानदार है या घर?" en="Shop or household?" />}
        choices={typeChoices}
        defaultValue={typed ? typed.type : customer?.type}
        required
        className="grid-cols-2"
      />

      {lists.length > 1 ? (
        <ChoiceField
          name="price_list_id"
          legend={<Bi hi="कौन सा रेट लगेगा?" en="Which rate?" />}
          choices={lists.map((list) => ({
            value: list.id,
            ...priceListLabel(list, lists),
          }))}
          defaultValue={typed ? typed.price_list_id : customer?.price_list_id}
          required
          className="grid-cols-2"
        />
      ) : (
        <input type="hidden" name="price_list_id" value={lists[0]?.id} />
      )}

      {customer && (
        <ChoiceField
          name="is_active"
          legend={<Bi hi="चालू या बंद" en="On or off" />}
          hint={
            <Bi
              hi="जो अब माल नहीं लेते, उन्हें बंद कर दें। पुराने हिसाब में उनका नाम बना रहेगा।"
              en="Switch off customers who have stopped buying. Old records keep them."
              layout="stack"
            />
          }
          choices={[
            { value: "on", hi: "चालू", en: "On" },
            { value: "off", hi: "बंद", en: "Off" },
          ]}
          defaultValue={
            typed ? typed.is_active : customer.is_active ? "on" : "off"
          }
          required
          className="grid-cols-2"
        />
      )}

      {state.status === "error" && <FormMessage state={state} />}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="सेव हो रहा है…" en="Saving…" />
        ) : customer ? (
          <Bi hi="सेव करें" en="Save" />
        ) : (
          <Bi hi="ग्राहक जोड़ें" en="Add customer" />
        )}
      </Button>
    </form>
  );
}
