type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Listener = () => void;

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

export function isPwaStandalone() {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const iosStandalone =
    "standalone" in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || iosStandalone);
}

export function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent || "");
}

export function captureBeforeInstallPrompt(event: Event) {
  event.preventDefault();
  deferred = event as BeforeInstallPromptEvent;
  notify();
}

export function getDeferredInstallPrompt() {
  return deferred;
}

export function clearDeferredInstallPrompt() {
  deferred = null;
  notify();
}

export function hasDeferredInstallPrompt() {
  return deferred != null;
}

export function subscribePwaInstall(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Runs the browser install sheet. Returns the outcome, or null if unavailable. */
export async function promptPwaInstall(): Promise<
  "accepted" | "dismissed" | null
> {
  const event = deferred;
  if (!event) return null;
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    clearDeferredInstallPrompt();
    return outcome;
  } catch {
    clearDeferredInstallPrompt();
    return "dismissed";
  }
}
