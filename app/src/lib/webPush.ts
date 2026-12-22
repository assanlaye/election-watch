import { Platform } from "react-native";

import { apiBaseUrl, isSameOriginApiHost } from "@/lib/api";
import { getHomeUnit } from "@/lib/storage";

const PUSH_SW_PATH = "/push-sw.js";
const WORKBOX_SW_PATH = "/sw.js";

export type WebPushStatus =
  | "unsupported"
  | "denied"
  | "default"
  | "subscribed"
  | "unsubscribed";

type StatusListener = () => void;
const statusListeners = new Set<StatusListener>();

export function onWebPushStatusChange(listener: StatusListener) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

function emitWebPushStatusChange() {
  statusListeners.forEach((listener) => listener());
}

function isIosWeb(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** iOS Web Push only works from a Home Screen installed PWA (standalone). */
function isIosStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return window.matchMedia("(display-mode: standalone)").matches;
}

function decodeVapidPublicKey(input: string): Uint8Array {
  const key = input.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error("VAPID public key is not valid base64url");
  }
  const padding = "=".repeat((4 - (key.length % 4)) % 4);
  const base64 = (key + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const bytes = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    bytes[i] = rawData.charCodeAt(i);
  }
  if (bytes.length !== 65 || bytes[0] !== 0x04) {
    throw new Error(
      `Invalid VAPID public key (${bytes.length} bytes, prefix 0x${(
        bytes[0] ?? 0
      ).toString(16)})`,
    );
  }
  return bytes;
}

export function getWebPushUnavailableReason(): string | null {
  if (Platform.OS !== "web" || typeof window === "undefined") {
    return "Web push alerts are available in a browser.";
  }
  if (!window.isSecureContext) {
    return "Push alerts require HTTPS. Open Election Watch at an HTTPS address on this device.";
  }
  if (isIosWeb() && !isIosStandalonePwa()) {
    return "On an iPhone or iPad, use Share → Add to Home Screen, then open Election Watch from its icon.";
  }
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return isIosWeb()
      ? "Push alerts need iOS or iPadOS 16.4 or newer."
      : "This browser does not support push alerts.";
  }
  return null;
}

export function isWebPushSupported(): boolean {
  return getWebPushUnavailableReason() === null;
}

function friendlySwError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err ?? "");
  const lower = message.toLowerCase();

  if (
    /push service not available|registration failed - push service/i.test(
      message,
    )
  ) {
    return "This device couldn’t reach its push service. Try switching between Wi-Fi and mobile data, then turn alerts on again.";
  }

  if (/securityerror|insecure|secure context/i.test(lower)) {
    return "Push alerts require a trusted HTTPS connection on this device.";
  }

  if (/simulator|expo.*web|disabled by host/i.test(lower)) {
    return (
      "Push isn’t available in Expo’s web simulator. Use the live PWA " +
      "(electionwatch.live) or run: npm run web:push"
    );
  }

  if (/vapid|applicationServerKey|invalidaccesserror/i.test(lower)) {
    return "Push key setup failed. Refresh the page and try again.";
  }

  if (/user gesture/i.test(lower)) {
    return "Tap the alerts control again to turn on notifications.";
  }

  if (/failed to save|subscription \(\d+\)/i.test(lower)) {
    return "Election Watch couldn’t save your alert subscription. Check your connection and try again.";
  }

  return message || "Web Push setup failed";
}

async function fetchJsonSameOriginAware(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const primary = apiBaseUrl();
  try {
    const res = await fetch(`${primary.replace(/\/$/, "")}${path}`, init);
    // Opaque CORS failures throw; non-OK is returned for the caller.
    if (res.ok || res.type === "opaque") return res;
    // Retry same-origin when a baked Render base still fails on the PWA host.
    if (
      typeof window !== "undefined" &&
      isSameOriginApiHost(window.location.hostname) &&
      primary !== window.location.origin
    ) {
      return fetch(`${window.location.origin}${path}`, init);
    }
    return res;
  } catch (err) {
    if (
      typeof window !== "undefined" &&
      isSameOriginApiHost(window.location.hostname) &&
      primary !== window.location.origin
    ) {
      return fetch(`${window.location.origin}${path}`, init);
    }
    throw err;
  }
}

async function fetchVapidPublicKey(): Promise<string> {
  const fromEnv = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (fromEnv) return fromEnv;

  const res = await fetchJsonSameOriginAware(
    "/api/public/web-push-vapid-public-key",
    { headers: { Accept: "application/json" } },
  ).catch((err: unknown) => {
    throw new Error("Couldn’t connect to Election Watch to set up alerts.", {
      cause: err,
    });
  });
  if (!res.ok) {
    throw new Error(`VAPID public key unavailable (${res.status})`);
  }
  const json = (await res.json()) as { publicKey?: string };
  if (!json.publicKey) throw new Error("VAPID public key missing in response");
  return json.publicKey;
}

/**
 * Prefer the controlling Workbox SW (imports push-sw.js). Avoid SKIP_WAITING
 * mid-subscribe — that races and can abort PushManager.subscribe.
 */
async function getPushRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing?.active) {
    try {
      await navigator.serviceWorker.ready;
      if (existing.pushManager) return existing;
    } catch {
      /* fall through and re-register */
    }
  }

  const activeUrl = existing?.active?.scriptURL || "";
  const preferWorkbox = activeUrl.includes("/sw.js") || activeUrl === "";
  const primary = preferWorkbox ? WORKBOX_SW_PATH : PUSH_SW_PATH;
  const secondary = primary === WORKBOX_SW_PATH ? PUSH_SW_PATH : WORKBOX_SW_PATH;

  let lastError: unknown;
  for (const path of [primary, secondary]) {
    try {
      const probe = await fetch(path, { method: "GET", cache: "no-store" });
      if (!probe.ok) continue;
      const contentType = probe.headers.get("content-type") || "";
      if (contentType.includes("text/html")) continue;

      const registered = await navigator.serviceWorker.register(path, {
        scope: "/",
        updateViaCache: "none",
      });
      await navigator.serviceWorker.ready;
      return registered;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Service worker registration failed");
}

type WebPushSetup = {
  manager: PushManager;
  key: Uint8Array;
};

let setup: WebPushSetup | undefined;
let preparing: Promise<void> | undefined;
let unsavedEndpoint: string | undefined;

function preparePushSetup(): Promise<void> {
  if (setup) return Promise.resolve();
  preparing ??= Promise.all([getPushRegistration(), fetchVapidPublicKey()])
    .then(([registration, publicKey]) => {
      if (!registration.pushManager) {
        throw new Error("This browser does not support push alerts.");
      }
      setup = {
        manager: registration.pushManager,
        key: decodeVapidPublicKey(publicKey),
      };
    })
    .finally(() => {
      preparing = undefined;
    });
  return preparing;
}

/** Prepare without prompting, so subscribe can start directly on the tap. */
export function prepareWebPushAlerts() {
  if (isWebPushSupported() && Notification.permission !== "denied") {
    void preparePushSetup().catch(() => {
      // The enable action retries preparation and can show the failure.
    });
  }
}

async function saveSubscription(
  subscription: PushSubscription,
  opts?: { homeUnit?: string | null; clerkUserId?: string | null },
) {
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Incomplete PushSubscription");
  }

  const homeUnit =
    opts?.homeUnit !== undefined ? opts.homeUnit : await getHomeUnit();

  const res = await fetchJsonSameOriginAware(
    "/api/public/web-push-subscription",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
        homeUnit: homeUnit || null,
        clerkUserId: opts?.clerkUserId ?? null,
        userAgent:
          typeof navigator !== "undefined"
            ? navigator.userAgent.slice(0, 512)
            : "",
      }),
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to save Web Push subscription (${res.status})`);
  }
}

function applicationServerKeysMatch(
  subscription: PushSubscription,
  expected: Uint8Array,
): boolean {
  try {
    const current = subscription.options?.applicationServerKey;
    if (!current) return true;
    const bytes =
      current instanceof ArrayBuffer
        ? new Uint8Array(current)
        : new Uint8Array(current as ArrayBufferLike);
    if (bytes.length !== expected.length) return false;
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] !== expected[i]) return false;
    }
    return true;
  } catch {
    return true;
  }
}

async function subscribeWithVapid(
  { manager, key }: WebPushSetup,
): Promise<PushSubscription> {
  const options: PushSubscriptionOptionsInit = {
    userVisibleOnly: true,
    applicationServerKey: key as BufferSource,
  };
  try {
    return await manager.subscribe(options);
  } catch (err) {
    if (!(err instanceof DOMException) || err.name !== "InvalidStateError") {
      throw err;
    }

    const existing = await manager.getSubscription();
    if (!existing) throw err;
    if (applicationServerKeysMatch(existing, key)) return existing;
    await existing.unsubscribe();
    return manager.subscribe(options);
  }
}

export async function getWebPushStatus(): Promise<WebPushStatus> {
  if (!isWebPushSupported()) return "unsupported";
  const permission = Notification.permission;
  if (permission === "denied") return "denied";

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg?.active ? await reg.pushManager?.getSubscription() : null;
    if (sub && sub.endpoint !== unsavedEndpoint) return "subscribed";
  } catch {
    /* ignore */
  }

  if (permission === "granted") return "unsubscribed";
  return "default";
}

/**
 * Request permission, subscribe with VAPID, and register with the backend.
 * Must be called from a user gesture (button / toggle).
 */
export async function enableWebPushAlerts(opts?: {
  homeUnit?: string | null;
  clerkUserId?: string | null;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const unavailable = getWebPushUnavailableReason();
  if (unavailable) return { ok: false, reason: unavailable };

  try {
    if (!setup) {
      await preparePushSetup();
      return { ok: false, reason: "Alerts are ready. Tap again to turn them on." };
    }
    const subscription = await subscribeWithVapid(setup);
    unsavedEndpoint = subscription.endpoint;
    await saveSubscription(subscription, opts).catch((err: unknown) => {
      throw new Error("Failed to save Web Push subscription", { cause: err });
    });
    unsavedEndpoint = undefined;
    emitWebPushStatusChange();
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === "NotAllowedError" &&
      Notification.permission !== "granted"
        ? "Notification permission was not granted. Check notification settings for Election Watch."
        : friendlySwError(err);
    console.warn("[web-push]", err);
    emitWebPushStatusChange();
    return { ok: false, reason: message };
  }
}

/** Unsubscribe this browser from Web Push (local only; server cleans up on 410). */
export async function disableWebPushAlerts(): Promise<
  { ok: true } | { ok: false; reason: string }
> {
  if (!isWebPushSupported()) {
    return { ok: false, reason: "Web Push is not supported in this browser" };
  }
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration()) ??
      (await getPushRegistration());
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager?.getSubscription();
    if (sub) await sub.unsubscribe();
    emitWebPushStatusChange();
    return { ok: true };
  } catch (err) {
    const message = friendlySwError(err);
    console.warn("[web-push]", err);
    emitWebPushStatusChange();
    return { ok: false, reason: message };
  }
}

/** Re-save subscription with an updated home unit (e.g. after vote picker). */
export async function syncWebPushHomeUnit(homeUnit: string) {
  if (!isWebPushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager?.getSubscription();
    if (!sub) return;
    await saveSubscription(sub, { homeUnit });
  } catch (err) {
    console.warn("[web-push] Failed to sync home unit:", err);
  }
}
