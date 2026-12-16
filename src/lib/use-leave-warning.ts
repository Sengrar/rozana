"use client";

import { useEffect } from "react";

import type { Message } from "./form-state";

/**
 * While something is typed but not saved (`active`), asks before a tap on a
 * link, or closing the page, throws it away.
 */
export function useLeaveWarning(active: boolean, question: Message) {
  const text = `${question.hi}\n${question.en}`;

  useEffect(() => {
    if (!active) return;

    function askBeforeLink(event: MouseEvent) {
      const link =
        event.target instanceof Element && event.target.closest("a[href]");
      if (!link || window.confirm(text)) return;
      event.preventDefault();
      event.stopPropagation();
    }
    function askBeforeClosing(event: BeforeUnloadEvent) {
      event.preventDefault(); // the browser then asks in its own words
    }

    // "true": before the link itself gets to see the tap.
    document.addEventListener("click", askBeforeLink, true);
    window.addEventListener("beforeunload", askBeforeClosing);
    return () => {
      document.removeEventListener("click", askBeforeLink, true);
      window.removeEventListener("beforeunload", askBeforeClosing);
    };
  }, [active, text]);
}
