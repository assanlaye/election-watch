import { Resend } from "resend";

/** Spacing between requests, so a rush of emails stays under Resend's rate limit. */
const SEND_GAP_MS = 600;
const MAX_ATTEMPTS = 4;
/** Failures that can succeed on a later attempt. */
const RETRYABLE = new Set([
  "rate_limit_exceeded",
  "application_error",
  "internal_server_error",
]);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export type EmailSender = { resend: Resend; from: string };

let warnedMissingConfig = false;

/** Resend client and sender address, or null (with one warning) when unset. */
export function emailSender(): EmailSender | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (apiKey && from) return { resend: new Resend(apiKey), from };
  if (!warnedMissingConfig) {
    warnedMissingConfig = true;
    console.warn("[email] off: set RESEND_API_KEY and EMAIL_FROM to send emails");
  }
  return null;
}

/**
 * Clerk test accounts were never proven to own the address, and mail to
 * name+clerk_test@ lands in the real name@ inbox. Send theirs to the
 * developer's inbox instead, or nowhere.
 */
export function receiptRecipient(email: string): string | null {
  return /\+clerk_test@/i.test(email)
    ? process.env.EMAIL_TEST_TO?.trim() || null
    : email;
}

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** "ITCA 2026 election", without repeating a year already in the title. */
export function electionName(electionTitle: string, electionYear: string) {
  const title = electionTitle.trim();
  const year = electionYear.trim();
  return `${year && !title.includes(year) ? `${title} ${year}` : title} election`;
}

export function gambiaTime(date: Date) {
  return `${new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Banjul",
  }).format(date)} (Gambia time)`;
}

/** Shared look. `bodyHtml` must already be escaped. */
export function emailLayout(heading: string, bodyHtml: string) {
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif;color:#0f1729">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
      <tr><td style="background:#172b5c;padding:28px 24px;text-align:center;color:#ffffff">
        <div style="font-size:13px;letter-spacing:1px">ELECTION WATCH</div>
        <h1 style="margin:10px 0 0;font-size:28px">${escapeHtml(heading)}</h1>
      </td></tr>
      <tr><td style="padding:24px;font-size:15px;line-height:23px">
        ${bodyHtml}
      </td></tr>
    </table>
  </td></tr></table>
</body>
</html>`;
}

/** Run one Resend request, retrying temporary failures. Returns the final error name. */
export async function sendWithRetry(
  request: () => Promise<{ error: { name: string } | null }>,
): Promise<string | null> {
  for (let attempt = 1; ; attempt++) {
    const { error } = await request();
    if (!error) return null;
    if (!RETRYABLE.has(error.name) || attempt === MAX_ATTEMPTS) return error.name;
    await wait(1_000 * 2 ** (attempt - 1));
  }
}

let queue: Promise<void> = Promise.resolve();

/**
 * Queue one Resend request behind all others. Returns immediately and never
 * throws. The queue lives in memory: a server restart loses what is waiting.
 */
export function enqueueEmail(label: string, task: () => Promise<void>): void {
  queue = queue
    .then(task)
    .catch(() => console.error(`[${label}] not sent: unexpected error`))
    .then(() => wait(SEND_GAP_MS));
}
