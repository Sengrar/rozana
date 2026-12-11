/**
 * Keeps the browser's "install this app" offer (Chrome on Android and on
 * computers fires it once, early, on any page) so the install button can use
 * it later. Started on every page by <InstallPromptListener /> in the root
 * layout, so the offer is not missed before the More tab is opened.
 * Browser-only module; every function is safe to import on the server.
 */
export type InstallState =
  "unknown" | "installed" | "can-install" | "ios" | "other";

type InstallOfferEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let offer: InstallOfferEvent | null = null;
let installedHere = false;
let listening = false;
const subscribers = new Set<() => void>();

function notify() {
  for (const subscriber of subscribers) subscriber();
}

export function startListening() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  // Not calling preventDefault(): the browser may still show its own offer.
  window.addEventListener("beforeinstallprompt", (event) => {
    offer = event as InstallOfferEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installedHere = true;
    offer = null;
    notify();
  });
}

export function subscribe(subscriber: () => void) {
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
  };
}

/** What the install card should show on this phone, right now. */
export function getInstallState(): InstallState {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean })
    .standalone;
  if (
    installedHere ||
    iosStandalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  ) {
    return "installed";
  }
  if (offer) return "can-install";
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "other";
}

/** During server rendering nothing is known about the phone. */
export function getServerInstallState(): InstallState {
  return "unknown";
}

/** Shows the browser's own install dialog. It can be used only once. */
export async function askToInstall() {
  const current = offer;
  if (!current) return;
  offer = null;
  await current.prompt();
  const { outcome } = await current.userChoice;
  if (outcome === "accepted") installedHere = true;
  notify();
}
