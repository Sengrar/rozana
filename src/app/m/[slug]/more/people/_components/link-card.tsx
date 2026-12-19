"use client";

import { useState } from "react";

import { Bi } from "@/components/bi";
import { Button, buttonClass } from "@/components/ui";
import { roleLabels } from "@/lib/auth/roles";
import { linkMessage, type PersonLink } from "@/lib/people";

/**
 * A link that was just made, with the ways to send it. Only drawn after
 * someone pressed a button, so it always runs in the browser.
 */
export function LinkCard({ link }: { link: PersonLink }) {
  const [copied, setCopied] = useState(false);
  const url = new URL(link.url, window.location.href).toString();
  const text = linkMessage(link, url, roleLabels[link.role].hi);
  // Without a number, WhatsApp asks whom to send it to.
  const to = link.phone ? `91${link.phone}` : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Not allowed here: the link is in the box above, to copy by hand.
    }
  }

  return (
    <div className="space-y-3 border-2 border-ok bg-paper p-3">
      <label className="block">
        <span className="mb-1 block font-semibold">
          <Bi hi={`${link.name} का लिंक`} en={`Link for ${link.name}`} />
        </span>
        <input
          value={url}
          readOnly
          onFocus={(event) => event.target.select()}
          className="block min-h-12 w-full border-2 border-rule-strong bg-sheet px-3 text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/${to}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("primary", "flex-1")}
        >
          <Bi hi="WhatsApp पर भेजें" en="Send" />
        </a>
        <Button type="button" variant="secondary" onClick={copy}>
          {copied ? (
            <Bi hi="कॉपी हो गया" en="Copied" />
          ) : (
            <Bi hi="कॉपी करें" en="Copy" />
          )}
        </Button>
      </div>
      <p className="text-sm text-ink-muted">
        <Bi
          hi="यह लिंक दोबारा नहीं दिखेगा। खो जाए तो नया बना लें। जिसके पास लिंक है वही पासवर्ड बना सकता है, इसलिए सिर्फ़ उसी को भेजें।"
          en="This link is not shown again; if it gets lost, make a new one. Whoever has it can set the password, so send it only to that person."
          layout="stack"
        />
      </p>
    </div>
  );
}
