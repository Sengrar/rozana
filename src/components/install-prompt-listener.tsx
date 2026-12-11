"use client";

import { startListening } from "@/lib/install-prompt";

// Start as soon as this file loads in the browser (before React effects run),
// so the browser's one-time install offer is never missed.
startListening();

/** Renders nothing; it only makes sure the install offer is kept. */
export function InstallPromptListener() {
  return null;
}
