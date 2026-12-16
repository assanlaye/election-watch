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
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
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
  const lower = message.toLowerCase();

  if (
    /push service not available|registration failed - push service/i.test(
      message,
    )
  ) {
    if (isIosWeb() && !isIosStandalonePwa()) {
      return "On iPhone, add Election Watch to your Home Screen first, then open it from there and turn alerts on.";
    }
    return "This browser can’t reach the push service. Try Chrome or Edge, or reinstall the app from the Home Screen.";
  }

  if (isIosWeb() && !isIosStandalonePwa() && /abort|not allowed|denied/i.test(lower)) {
    return "On iPhone, Share → Add to Home Screen, open the icon, then enable alerts.";
  }

  if (/securityerror|insecure|secure context/i.test(lower)) {
    return "Push requires HTTPS (or localhost). Open electionwatch.live directly.";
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

  if (/failed to save|subscription \(\d+\)/i.test(lower)) {
    return "Couldn’t save this browser’s subscription. Check your connection and retry.";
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
  );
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
  registration: ServiceWorkerRegistration,
  publicKey: string,
): Promise<PushSubscription> {
  if (!registration.pushManager) {
    throw new Error(
      "PushManager missing on this service worker (open in Chrome/Edge, not a simulator preview)",
    );
  }

  const keyBytes = decodeVapidPublicKey(publicKey);
  const existing = await registration.pushManager.getSubscription();
  if (existing && applicationServerKeysMatch(existing, keyBytes)) {
    return existing;
  }
  if (existing) {
    await existing.unsubscribe().catch(() => undefined);
  }

  try {
    return await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes as BufferSource,
    });
  } catch (err) {
    const raced = await registration.pushManager.getSubscription();
    if (raced && applicationServerKeysMatch(raced, keyBytes)) return raced;
    if (raced) await raced.unsubscribe().catch(() => undefined);

    return registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes as BufferSource,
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
    if (isIosWeb() && !isIosStandalonePwa()) {
      return {
        ok: false,
        reason:
          "On iPhone, add Election Watch to your Home Screen, open it from there, then enable alerts.",
      };
    }
    return {
      ok: false,
      reason:
        "Web Push needs Chrome/Edge on the live PWA. Not available in Expo’s web simulator.",
    };
  }

  if (isIosWeb() && !isIosStandalonePwa()) {
    return {
      ok: false,
      reason:
        "On iPhone, Share → Add to Home Screen, open the icon, then turn alerts on.",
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
