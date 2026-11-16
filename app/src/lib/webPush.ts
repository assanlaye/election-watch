import { Platform } from "react-native";

import { apiBaseUrl } from "@/lib/api";
import { getHomeUnit } from "@/lib/storage";

const SW_PATH = "/push-sw.js";

export type WebPushStatus =
  | "unsupported"
  | "denied"
  | "default"
  | "subscribed"
  | "unsubscribed";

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
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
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

async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register(SW_PATH);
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

export async function getWebPushStatus(): Promise<WebPushStatus> {
  if (!isWebPushSupported()) return "unsupported";
  const permission = Notification.permission;
  if (permission === "denied") return "denied";

  const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
  const sub = await reg?.pushManager.getSubscription();
  if (sub) return "subscribed";
  if (permission === "granted") return "unsubscribed";
  return "default";
}

/**
 * Request permission, subscribe with VAPID, and register with the backend.
 * Must be called from a user gesture (button click).
 */
export async function enableWebPushAlerts(opts?: {
  homeUnit?: string | null;
  clerkUserId?: string | null;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isWebPushSupported()) {
    return { ok: false, reason: "Web Push is not supported in this browser" };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, reason: "Notification permission was not granted" };
    }

    const publicKey = await fetchVapidPublicKey();
    const registration = await registerServiceWorker();
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          publicKey,
        ) as BufferSource,
      });
    }

    await saveSubscription(subscription, opts);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Web Push setup failed";
    console.warn("[web-push]", message);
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
    const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to disable Web Push";
    console.warn("[web-push]", message);
    return { ok: false, reason: message };
  }
}

/** Re-save subscription with an updated home unit (e.g. after vote picker). */
export async function syncWebPushHomeUnit(homeUnit: string) {
  if (!isWebPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  try {
    await saveSubscription(sub, { homeUnit });
  } catch (err) {
    console.warn("[web-push] Failed to sync home unit:", err);
  }
}
