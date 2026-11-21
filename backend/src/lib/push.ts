import webpush from "web-push";

import { prisma } from "@/lib/prisma";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK_SIZE = 100;

export type AnnouncementPushInput = {
  electionType: string;
  electionId: string;
  announcementId: string;
  title: string;
  body: string;
};

type ExpoPushTicket = {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
};

let vapidConfigured = false;

function ensureVapid() {
  if (vapidConfigured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@electionwatch.app";
  if (!publicKey || !privateKey) {
    console.warn(
      "[push] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY missing — skipping web push",
    );
    return false;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

function truncate(text: string, max = 160) {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

async function audienceExpoTokens(electionType: string) {
  const type = (electionType || "UTGSU").trim().toUpperCase();
  if (type === "UTGSU") {
    return prisma.devicePushToken.findMany({
      where: { isActive: true },
      select: { id: true, token: true },
    });
  }
  return prisma.devicePushToken.findMany({
    where: {
      isActive: true,
      homeUnit: { equals: type },
    },
    select: { id: true, token: true },
  });
}

async function audienceWebPushSubs(electionType: string) {
  const type = (electionType || "UTGSU").trim().toUpperCase();
  if (type === "UTGSU") {
    return prisma.webPushSubscription.findMany({
      where: { isActive: true },
      select: {
        id: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });
  }
  return prisma.webPushSubscription.findMany({
    where: {
      isActive: true,
      homeUnit: { equals: type },
    },
    select: {
      id: true,
      endpoint: true,
      p256dh: true,
      auth: true,
    },
  });
}

async function deactivateBadTokens(tokens: string[]) {
  if (tokens.length === 0) return;
  await prisma.devicePushToken.updateMany({
    where: { token: { in: tokens } },
    data: { isActive: false },
  });
}

async function deactivateWebPushEndpoints(endpoints: string[]) {
  if (endpoints.length === 0) return;
  await prisma.webPushSubscription.updateMany({
    where: { endpoint: { in: endpoints } },
    data: { isActive: false },
  });
}

async function sendExpoAnnouncementPush(
  input: AnnouncementPushInput,
): Promise<{ sent: number; failed: number }> {
  const tokens = await audienceExpoTokens(input.electionType);
  if (tokens.length === 0) return { sent: 0, failed: 0 };

  const messages = tokens.map((row) => ({
    to: row.token,
    sound: "default" as const,
    title: input.title.trim() || "Election Watch",
    body: truncate(input.body || "New announcement"),
    data: {
      type: "announcement",
      id: input.announcementId,
      electionId: input.electionId,
    },
    channelId: "announcements",
    priority: "high" as const,
  }));

  let sent = 0;
  let failed = 0;
  const deadTokens: string[] = [];

  for (const batch of chunk(messages, CHUNK_SIZE)) {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(batch),
    });

    if (!res.ok) {
      failed += batch.length;
      console.error(
        `[push] Expo push HTTP ${res.status}:`,
        await res.text().catch(() => ""),
      );
      continue;
    }

    const json = (await res.json()) as { data?: ExpoPushTicket[] };
    const tickets = Array.isArray(json.data) ? json.data : [];
    tickets.forEach((ticket, i) => {
      if (ticket.status === "ok") {
        sent += 1;
        return;
      }
      failed += 1;
      const err = ticket.details?.error || ticket.message || "unknown";
      if (err === "DeviceNotRegistered") {
        const token = batch[i]?.to;
        if (token) deadTokens.push(token);
      }
    });
  }

  await deactivateBadTokens(deadTokens);
  return { sent, failed };
}

async function sendWebAnnouncementPush(
  input: AnnouncementPushInput,
): Promise<{ sent: number; failed: number }> {
  if (!ensureVapid()) return { sent: 0, failed: 0 };

  const subs = await audienceWebPushSubs(input.electionType);
  if (subs.length === 0) return { sent: 0, failed: 0 };

  const payload = JSON.stringify({
    title: input.title.trim() || "Election Watch",
    body: truncate(input.body || "New announcement"),
    type: "announcement",
    id: input.announcementId,
    electionId: input.electionId,
  });

  let sent = 0;
  let failed = 0;
  const deadEndpoints: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode =
          err && typeof err === "object" && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          deadEndpoints.push(sub.endpoint);
        } else {
          console.error(
            `[push] web-push failed for ${sub.id}:`,
            err instanceof Error ? err.message : err,
          );
        }
      }
    }),
  );

  await deactivateWebPushEndpoints(deadEndpoints);
  return { sent, failed };
}

/**
 * Fan-out an approved announcement via Expo Push + browser Web Push.
 * Never throws to callers — logs and returns quietly.
 */
export async function sendAnnouncementPush(
  input: AnnouncementPushInput,
): Promise<{ sent: number; failed: number }> {
  try {
    const [expo, web] = await Promise.all([
      sendExpoAnnouncementPush(input),
      sendWebAnnouncementPush(input),
    ]);
    return {
      sent: expo.sent + web.sent,
      failed: expo.failed + web.failed,
    };
  } catch (err) {
    console.error("[push] sendAnnouncementPush failed:", err);
    return { sent: 0, failed: 0 };
  }
}

/** Fire-and-forget wrapper for route handlers. */
export function queueAnnouncementPush(input: AnnouncementPushInput) {
  void sendAnnouncementPush(input).then((result) => {
    if (result.sent || result.failed) {
      console.log(
        `[push] announcement ${input.announcementId}: sent=${result.sent} failed=${result.failed}`,
      );
    }
  });
}
