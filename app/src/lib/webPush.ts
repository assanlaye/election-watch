import { Platform } from "react-native";

import { apiBaseUrl } from "@/lib/api";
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

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  if (Platform.OS !== "web") return false;
  if (typeof window === "undefined") return false;
  if (!window.isSecureContext && location.hostname !== "localhost") {
    return false;
  }
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function friendlySwError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err ?? "");
  if (/simulator|disabled|not supported|securityerror|aborterror/i.test(message)) {
    return (
      "Push needs Chrome/Edge on the live site (or a production web build). " +
      "Expo’s web simulator / in-app preview blocks service workers — " +
      "run: npm run export:web && npx serve dist"
    );
  }
  return message || "Web Push setup failed";
}

async function fetchVapidPublicKey(): Promise<string> {
  const fromEnv = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (fromEnv) return fromEnv;

  const res = await fetch(`${apiBaseUrl()}/api/public/web-push-vapid-public-key`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`VAPID public key unavailable (${res.status})`);
  }
  const json = (await res.json()) as { publicKey?: string };
  if (!json.publicKey) throw new Error("VAPID public key missing in response");
  return json.publicKey;
}

/**
 * Production uses Workbox `/sw.js` which must `importScripts('push-sw.js')`.
 * Always re-register that SW (or push-sw fallback) with updateViaCache: 'none'
 * so a freshly deployed worker with push handlers actually activates.
 */
async function getPushRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  const activeUrl = existing?.active?.scriptURL || "";

  // Prefer Workbox when present (PWA host); it should include push via importScripts.
  // Fall back to dedicated push-sw.js (older deploys / first paint before sw.js).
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
      // Pull the newly deployed script (with push handlers) if one is waiting.
      try {
        await registered.update();
      } catch {
        /* ignore */
      }
      await navigator.serviceWorker.ready;

      if (registered.waiting) {
        registered.waiting.postMessage({ type: "SKIP_WAITING" });
      }
      return registered;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Service worker registration failed");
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

  const res = await fetch(`${apiBaseUrl()}/api/public/web-push-subscription`, {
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
        typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 512) : "",
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to save Web Push subscription (${res.status})`);
  }
}

async function subscribeWithVapid(
  registration: ServiceWorkerRegistration,
  publicKey: string,
): Promise<PushSubscription> {
  if (!registration.pushManager) {
    throw new Error(
      "PushManager missing on this service worker (open in Chrome/Edge, not a simulator preview)",
    );
  }

  const existing = await registration.pushManager.getSubscription();
  if (existing) return existing;

  try {
    return await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  } catch (err) {
    const raced = await registration.pushManager.getSubscription();
    if (raced) return raced;

    const stale = await registration.pushManager.getSubscription();
    if (stale) await stale.unsubscribe();

    return registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }
}

export async function getWebPushStatus(): Promise<WebPushStatus> {
  if (!isWebPushSupported()) return "unsupported";
  const permission = Notification.permission;
  if (permission === "denied") return "denied";

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const ready = reg ? await navigator.serviceWorker.ready : null;
    const sub = await (ready ?? reg)?.pushManager?.getSubscription();
    if (sub) return "subscribed";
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
  if (!isWebPushSupported()) {
    return {
      ok: false,
      reason:
        "Web Push needs Chrome/Edge on the deployed PWA (or a local production build). Not available in Expo’s web simulator.",
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, reason: "Notification permission was not granted" };
    }

    const publicKey = await fetchVapidPublicKey();
    const registration = await getPushRegistration();
    const subscription = await subscribeWithVapid(registration, publicKey);
    await saveSubscription(subscription, opts);
    emitWebPushStatusChange();
    return { ok: true };
  } catch (err) {
    const message = friendlySwError(err);
    console.warn("[web-push]", message);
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
    const reg = await getPushRegistration();
    const sub = await reg.pushManager?.getSubscription();
    if (sub) await sub.unsubscribe();
    emitWebPushStatusChange();
    return { ok: true };
  } catch (err) {
    const message = friendlySwError(err);
    console.warn("[web-push]", message);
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
