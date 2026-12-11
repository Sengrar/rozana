"use client";

import { useSyncExternalStore } from "react";

import {
  askToInstall,
  getInstallState,
  getServerInstallState,
  subscribe,
} from "@/lib/install-prompt";

import { Bi } from "./bi";
import { Button } from "./ui";

function useInstallState() {
  return useSyncExternalStore(
    subscribe,
    getInstallState,
    getServerInstallState,
  );
}

/**
 * A banner for the Today screen. Shows only when the browser is ready to
 * install the app with one tap (Chrome on Android), otherwise nothing.
 */
export function InstallBanner() {
  const state = useInstallState();
  if (state !== "can-install") return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-action bg-sheet px-4 py-3">
      <span className="font-semibold">
        <Bi
          hi="ऐप को फ़ोन की होम स्क्रीन पर लगाएँ"
          en="Put the app on your phone's home screen"
          layout="stack"
        />
      </span>
      <Button type="button" onClick={askToInstall}>
        <Bi hi="इंस्टॉल करें" en="Install" />
      </Button>
    </div>
  );
}

/** Numbered steps; each number sits beside its Hindi line. */
function Steps({ steps }: { steps: { hi: string; en: string }[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li key={step.en} className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-rule-strong text-sm font-bold tabular-nums">
            {index + 1}
          </span>
          <span className="leading-tight">
            <span lang="hi" className="block">
              {step.hi}
            </span>
            <span lang="en" className="block text-[0.85em] opacity-80">
              {step.en}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * "Install on this phone" for the More tab: a one-tap button where the
 * browser allows it, otherwise the steps for iPhone or for Chrome.
 */
export function InstallApp() {
  const state = useInstallState();

  switch (state) {
    case "unknown":
      return null;
    case "installed":
      return (
        <p className="font-semibold text-ok">
          <Bi
            hi="यह ऐप इस फ़ोन पर लगा हुआ है।"
            en="The app is installed on this phone."
            layout="stack"
          />
        </p>
      );
    case "can-install":
      return (
        <div className="space-y-3">
          <p className="text-ink-muted">
            <Bi
              hi="फिर यह होम स्क्रीन के आइकन से सीधे खुलेगा।"
              en="Then it opens straight from an icon on your home screen."
              layout="stack"
            />
          </p>
          <Button type="button" onClick={askToInstall}>
            <Bi hi="इंस्टॉल करें" en="Install" />
          </Button>
        </div>
      );
    case "ios":
      return (
        <Steps
          steps={[
            { hi: "यह पेज Safari में खोलें", en: "Open this page in Safari" },
            { hi: "नीचे शेयर बटन दबाएँ", en: "Tap the Share button" },
            {
              hi: "“होम स्क्रीन पर जोड़ें” चुनें",
              en: "Choose “Add to Home Screen”",
            },
          ]}
        />
      );
    default:
      return (
        <Steps
          steps={[
            { hi: "यह पेज Chrome में खोलें", en: "Open this page in Chrome" },
            { hi: "ऊपर ⋮ मेन्यू दबाएँ", en: "Tap the ⋮ menu at the top" },
            {
              hi: "“ऐप इंस्टॉल करें” या “होम स्क्रीन पर जोड़ें” चुनें",
              en: "Choose “Install app” or “Add to Home screen”",
            },
          ]}
        />
      );
  }
}
