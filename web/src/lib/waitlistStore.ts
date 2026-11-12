import { neon } from "@neondatabase/serverless";

export type WaitlistEntry = {
  fullName: string;
  major: string;
  whatsapp: string;
  interest: string;
  createdAt: string;
};

export type PersistResult = {
  alreadyJoined: boolean;
  backend: "postgres";
  emailed: boolean;
};

const NOTIFY_EMAIL =
  process.env.WAITLIST_NOTIFY_EMAIL?.trim() || "sainealassan80@gmail.com";

function formatEmailBody(entry: WaitlistEntry) {
  return [
    "New Election Watch waitlist signup",
    "",
    `Full name: ${entry.fullName}`,
    `Major: ${entry.major}`,
    `WhatsApp: ${entry.whatsapp}`,
    `Interest: ${entry.interest || "—"}`,
    `Submitted: ${entry.createdAt}`,
  ].join("\n");
}

/** Synthetic unique key for the legacy email column (no user email collected). */
function emailPlaceholder(whatsapp: string) {
  const digits = whatsapp.replace(/\D/g, "") || "unknown";
  return `wa-${digits}@waitlist.local`;
}

async function persistPostgres(entry: WaitlistEntry): Promise<{
  alreadyJoined: boolean;
}> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured");
  }

  const sql = neon(databaseUrl);
  await sql`
    CREATE TABLE IF NOT EXISTS waitlist_signups (
      id BIGSERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mat_number TEXT NOT NULL DEFAULT '',
      major TEXT NOT NULL,
      whatsapp TEXT NOT NULL DEFAULT '',
      interest TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE waitlist_signups
    ADD COLUMN IF NOT EXISTS whatsapp TEXT NOT NULL DEFAULT ''
  `;

  const existing = await sql`
    SELECT whatsapp FROM waitlist_signups
    WHERE whatsapp = ${entry.whatsapp}
    LIMIT 1
  `;
  if (existing.length > 0) {
    return { alreadyJoined: true };
  }

  await sql`
    INSERT INTO waitlist_signups (
      full_name, email, major, whatsapp, interest, created_at
    ) VALUES (
      ${entry.fullName},
      ${emailPlaceholder(entry.whatsapp)},
      ${entry.major},
      ${entry.whatsapp},
      ${entry.interest},
      ${entry.createdAt}
    )
  `;

  return { alreadyJoined: false };
}

async function sendWithResend(entry: WaitlistEntry): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  const from =
    process.env.WAITLIST_FROM_EMAIL?.trim() ||
    "Election Watch <onboarding@resend.dev>";

  // Resend still emails YOU (WAITLIST_NOTIFY_EMAIL). No signup email / reply_to needed.
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [NOTIFY_EMAIL],
      subject: `Waitlist: ${entry.fullName}`,
      text: formatEmailBody(entry),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend failed (${res.status}): ${detail}`);
  }
}

/**
 * Professional waitlist flow:
 * 1) Persist to Postgres (Neon via DATABASE_URL) — source of truth
 * 2) Notify via Resend (RESEND_API_KEY) — best-effort after save
 */
export async function persistWaitlistEntry(
  entry: WaitlistEntry,
): Promise<PersistResult> {
  const { alreadyJoined } = await persistPostgres(entry);

  let emailed = false;
  if (!alreadyJoined && process.env.RESEND_API_KEY?.trim()) {
    try {
      await sendWithResend(entry);
      emailed = true;
    } catch (err) {
      console.error("waitlist email failed after successful save", err);
    }
  } else if (!alreadyJoined) {
    console.warn(
      "RESEND_API_KEY missing — signup saved to Postgres but no email sent",
    );
  }

  return { alreadyJoined, backend: "postgres", emailed };
}
