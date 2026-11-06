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

async function audienceTokens(electionType: string) {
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

async function deactivateBadTokens(tokens: string[]) {
  if (tokens.length === 0) return;
  await prisma.devicePushToken.updateMany({
    where: { token: { in: tokens } },
    data: { isActive: false },
  });
}

/**
 * Fan-out an approved announcement via Expo Push.
 * Never throws to callers — logs and returns quietly.
 */
export async function sendAnnouncementPush(
  input: AnnouncementPushInput,
): Promise<{ sent: number; failed: number }> {
  try {
    const tokens = await audienceTokens(input.electionType);
    if (tokens.length === 0) {
      return { sent: 0, failed: 0 };
    }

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
