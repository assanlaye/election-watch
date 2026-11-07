export type WaitlistEntry = {
  fullName: string;
  email: string;
  matNumber: string;
  major: string;
  whatsapp: string;
  interest: string;
  createdAt: string;
};

export type PersistResult = {
  alreadyJoined: boolean;
  backend: "email";
};

const NOTIFY_EMAIL =
  process.env.WAITLIST_NOTIFY_EMAIL?.trim() || "sainealassan80@gmail.com";

function formatEmailBody(entry: WaitlistEntry) {
  return [
    "New Election Watch waitlist signup",
    "",
    `Full name: ${entry.fullName}`,
    `Email: ${entry.email}`,
    `Mat number: ${entry.matNumber || "—"}`,
    `Major: ${entry.major}`,
    `WhatsApp: ${entry.whatsapp}`,
    `Interest: ${entry.interest || "—"}`,
    `Submitted: ${entry.createdAt}`,
  ].join("\n");
}

async function sendWithResend(entry: WaitlistEntry): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  const from =
    process.env.WAITLIST_FROM_EMAIL?.trim() || "Election Watch <onboarding@resend.dev>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [NOTIFY_EMAIL],
      reply_to: entry.email,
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
 * FormSubmit delivers to Gmail with no API key.
 * The first submission triggers a one-time confirmation email to NOTIFY_EMAIL.
 */
async function sendWithFormSubmit(entry: WaitlistEntry): Promise<void> {
  const res = await fetch(
    `https://formsubmit.co/ajax/${encodeURIComponent(NOTIFY_EMAIL)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        _subject: `Election Watch waitlist: ${entry.fullName}`,
        _template: "table",
        _captcha: "false",
        name: entry.fullName,
        email: entry.email,
        matNumber: entry.matNumber || "—",
        major: entry.major,
        whatsapp: entry.whatsapp,
        interest: entry.interest || "—",
        submittedAt: entry.createdAt,
        message: formatEmailBody(entry),
      }),
    },
  );

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Email delivery failed (${res.status}): ${detail}`);
  }
}

/**
 * Email each signup to WAITLIST_NOTIFY_EMAIL (default: sainealassan80@gmail.com).
 * Uses Resend when RESEND_API_KEY is set; otherwise FormSubmit.
 */
export async function persistWaitlistEntry(
  entry: WaitlistEntry,
): Promise<PersistResult> {
  if (process.env.RESEND_API_KEY?.trim()) {
    await sendWithResend(entry);
  } else {
    await sendWithFormSubmit(entry);
  }

  return { alreadyJoined: false, backend: "email" };
}
