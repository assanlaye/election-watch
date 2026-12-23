import { Resend } from "resend";

type VoteReceipt = {
  to: string;
  ballotId: string;
  electionTitle: string;
  electionYear: string;
  castAt: Date;
};

/** Spacing between sends, so a rush of voters stays under Resend's rate limit. */
const SEND_GAP_MS = 600;
const MAX_ATTEMPTS = 4;
/** Failures that can succeed on a later attempt. */
const RETRYABLE = new Set([
  "rate_limit_exceeded",
  "application_error",
  "internal_server_error",
]);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Clerk test accounts were never proven to own the address, and mail to
 * name+clerk_test@ lands in the real name@ inbox. Send those receipts to the
 * developer's inbox instead, or nowhere.
 */
export function receiptRecipient(email: string): string | null {
  return /\+clerk_test@/i.test(email)
    ? process.env.EMAIL_TEST_TO?.trim() || null
    : email;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Participation only. Never add selections, candidates or the ballot id. */
export function renderVoteReceipt(
  receipt: Pick<VoteReceipt, "electionTitle" | "electionYear" | "castAt">,
) {
  const title = receipt.electionTitle.trim();
  const year = receipt.electionYear.trim();
  const election = `${year && !title.includes(year) ? `${title} ${year}` : title} election`;
  const when = `${new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Banjul",
  }).format(receipt.castAt)} (Gambia time)`;

  const recorded = `Your vote in the ${election} has been recorded.`;
  const secret =
    "Your ballot is secret, so this email does not show who you voted for. You can vote only once, and your ballot cannot be changed.";
  const thanks = "Thank you";

  return {
    subject: `You voted in the ${election}`,
    text: [
      "You voted",
      recorded,
      `Recorded: ${when}`,
      secret,
      thanks,
    ].join("\n\n"),
    html: `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif;color:#0f1729">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
      <tr><td style="background:#172b5c;padding:28px 24px;text-align:center;color:#ffffff">
        <div style="font-size:13px;letter-spacing:1px">ELECTION WATCH</div>
        <h1 style="margin:10px 0 0;font-size:28px">You voted</h1>
      </td></tr>
      <tr><td style="padding:24px;font-size:15px;line-height:23px">
        <p style="margin:0 0 14px">${escapeHtml(recorded)}</p>
        <p style="margin:0 0 14px"><strong>Recorded:</strong> ${escapeHtml(when)}</p>
        <p style="margin:0 0 14px">${secret}</p>
        <p style="margin:0">${thanks}</p>
      </td></tr>
    </table>
  </td></tr></table>
</body>
</html>`,
  };
}

async function send(receipt: VoteReceipt, apiKey: string, from: string) {
  const resend = new Resend(apiKey);
  const message = { from, to: receipt.to, ...renderVoteReceipt(receipt) };

  for (let attempt = 1; ; attempt++) {
    const { error } = await resend.emails.send(message, {
      // A retry after a lost reply must not email the voter twice.
      idempotencyKey: `vote-receipt/${receipt.ballotId}`,
    });
    if (!error) return;
    if (!RETRYABLE.has(error.name) || attempt === MAX_ATTEMPTS) {
      // Never log the address: it would link a voter to a ballot time.
      console.error("[vote-receipt] not sent:", error.name);
      return;
    }
    await wait(1_000 * 2 ** (attempt - 1));
  }
}

let queue: Promise<void> = Promise.resolve();
let warnedMissingConfig = false;

/**
 * Queue the "You voted" email. Returns immediately and never throws, so email
 * can neither delay nor fail a vote that is already saved. The queue lives in
 * memory: receipts still waiting when the server restarts are lost.
 */
export function queueVoteReceiptEmail(receipt: VoteReceipt): void {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    if (!warnedMissingConfig) {
      warnedMissingConfig = true;
      console.warn(
        "[vote-receipt] off: set RESEND_API_KEY and EMAIL_FROM to send emails",
      );
    }
    return;
  }

  const to = receiptRecipient(receipt.to);
  if (!to) {
    console.warn(
      "[vote-receipt] test account: set EMAIL_TEST_TO to receive its email",
    );
    return;
  }

  queue = queue
    .then(() => send({ ...receipt, to }, apiKey, from))
    .catch(() => console.error("[vote-receipt] not sent: unexpected error"))
    .then(() => wait(SEND_GAP_MS));
}
