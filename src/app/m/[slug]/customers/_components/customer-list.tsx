"use client";

import Link from "next/link";
import { memo, useDeferredValue, useState } from "react";

import { Bi } from "@/components/bi";
import { EmptyState } from "@/components/empty-state";
import { IconChevronRight, IconCustomers } from "@/components/icons";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass, Field, Notice } from "@/components/ui";
import { customerMatches, type Customer } from "@/lib/customers";
import { message, type Message } from "@/lib/form-state";
import { formatPhone } from "@/lib/phones";
import { priceListLabel, type PriceList } from "@/lib/rates";

/** With fewer customers than this, looking is quicker than searching. */
const SEARCH_FROM = 8;

/** The shop's customers, shops first. Tap one to change it. */
export function CustomerList({
  shopSlug,
  customers,
  lists,
  savedId,
}: {
  shopSlug: string;
  customers: Customer[];
  lists: PriceList[];
  /** The customer just changed, to say so on top. */
  savedId?: string;
}) {
  const [typed, setTyped] = useState("");
  // On a slow phone the box keeps up with the typing and the list follows.
  const query = useDeferredValue(typed);
  const base = `/m/${shopSlug}/customers`;
  const saved = customers.find((customer) => customer.id === savedId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold">
          <Bi hi="ग्राहक" en="Customers" />
        </h1>
        {customers.length > 0 && (
          <Link href={`${base}/new`} className={buttonClass()}>
            <Bi hi="ग्राहक जोड़ें" en="Add" />
          </Link>
        )}
      </div>

      {saved && (
        <Notice tone="ok">
          <Bi
            hi={`“${saved.name}” सेव हो गया।`}
            en={`“${saved.name}” saved.`}
            layout="stack"
          />
        </Notice>
      )}

      {customers.length === 0 && (
        <Sheet>
          <SheetSection>
            <EmptyState
              icon={<IconCustomers />}
              title={{ hi: "अभी कोई ग्राहक नहीं", en: "No customers yet" }}
            >
              <Bi
                hi="जो आपसे रोज़ माल लेते हैं, उन्हें एक-एक करके जोड़ें।"
                en="Add the people who buy from you, one by one."
                layout="stack"
              />
              <p className="mt-4">
                <Link href={`${base}/new`} className={buttonClass()}>
                  <Bi hi="पहला ग्राहक जोड़ें" en="Add one" />
                </Link>
              </p>
            </EmptyState>
          </SheetSection>
        </Sheet>
      )}

      {customers.length >= SEARCH_FROM && (
        <Field
          id="search"
          type="search"
          label={<Bi hi="ढूँढें" en="Search" />}
          placeholder="नाम, नंबर या पता"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
      )}
      {customers.length > 0 && (
        <CustomerGroups
          customers={customers}
          query={query}
          lists={lists}
          base={base}
        />
      )}
    </div>
  );
}

/** The customers that match what was typed, in their groups. */
const CustomerGroups = memo(function CustomerGroups({
  customers,
  query,
  lists,
  base,
}: {
  customers: Customer[];
  query: string;
  lists: PriceList[];
  base: string;
}) {
  const found = customers.filter((customer) =>
    customerMatches(customer, query),
  );
  const on = found.filter((customer) => customer.is_active);
  const groups: [Message, Customer[]][] = [
    [
      message("दुकानदार", "Shops"),
      on.filter((customer) => customer.type === "retailer"),
    ],
    [
      message("घर", "Households"),
      on.filter((customer) => customer.type === "household"),
    ],
    [
      message("बंद ग्राहक", "Switched off"),
      found.filter((customer) => !customer.is_active),
    ],
  ];

  if (found.length === 0) {
    return (
      <p role="status" className="text-ink-muted">
        <Bi
          hi={`“${query.trim()}” से कोई ग्राहक नहीं मिला।`}
          en={`No customer matches “${query.trim()}”.`}
          layout="stack"
        />
      </p>
    );
  }
  return groups.map(
    ([title, rows]) =>
      rows.length > 0 && (
        <Sheet key={title.en}>
          <SheetSection
            as="header"
            className="flex items-baseline justify-between gap-3 border-b-4 border-double border-rule-strong"
          >
            <h2 className="text-lg font-bold">
              <Bi hi={title.hi} en={title.en} />
            </h2>
            <span className="font-semibold tabular-nums">{rows.length}</span>
          </SheetSection>
          <ul>
            {rows.map((customer) => (
              <li
                key={customer.id}
                className="border-b border-rule last:border-b-0"
              >
                <CustomerRow customer={customer} lists={lists} base={base} />
              </li>
            ))}
          </ul>
        </Sheet>
      ),
  );
});

function CustomerRow({
  customer,
  lists,
  base,
}: {
  customer: Customer;
  lists: PriceList[];
  base: string;
}) {
  const list = lists.find((each) => each.id === customer.price_list_id);
  // With a single rate list, "the rate" says nothing about this customer.
  const rate = list && lists.length > 1 ? priceListLabel(list, lists) : null;

  return (
    // No prefetch: a long list would load every customer's page in the
    // background, which is wasted data on a slow connection.
    <Link
      href={`${base}/${customer.id}`}
      prefetch={false}
      className="flex min-h-16 items-stretch pl-9 hover:bg-paper sm:pl-14"
    >
      <span className="flex min-w-0 flex-1 flex-col justify-center py-2 pr-3">
        <span
          className={`font-semibold break-words ${customer.is_active ? "" : "text-ink-muted"}`}
        >
          {customer.name}
        </span>
        {customer.address && (
          <span className="text-sm leading-snug break-words text-ink-muted">
            {customer.address}
          </span>
        )}
        {customer.phone && (
          <span className="text-sm text-ink-muted tabular-nums">
            {formatPhone(customer.phone)}
          </span>
        )}
      </span>
      <span
        className={`flex shrink-0 items-center justify-between gap-1 pr-3 ${rate ? "w-28 border-l border-rule pl-3" : ""}`}
      >
        {rate && <Bi hi={rate.hi} en={rate.en} layout="stack" />}
        <span className="block h-5 w-5 shrink-0 text-ink-muted">
          <IconChevronRight />
        </span>
      </span>
    </Link>
  );
}
