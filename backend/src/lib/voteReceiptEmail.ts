import {
  electionName,
  emailLayout,
  emailSender,
  enqueueEmail,
  escapeHtml,
  gambiaTime,
  receiptRecipient,
  sendWithRetry,
} from "@/lib/emailQueue";

type VoteReceipt = {
  to: string;
  ballotId: string;
  electionTitle: string;
  electionYear: string;
  castAt: Date;
};

/** Participation only. Never add selections, candidates or the ballot id. */
export function renderVoteReceipt(
  receipt: Pick<VoteReceipt, "electionTitle" | "electionYear" | "castAt">,
) {
  const election = electionName(receipt.electionTitle, receipt.electionYear);
  const when = gambiaTime(receipt.castAt);
  const recorded = `Your vote in the ${election} has been recorded.`;
  const secret =
    "Your ballot is secret, so this email does not show who you voted for. You can vote only once, and your ballot cannot be changed.";
  const thanks = "Thank you";

  return {
    subject: `You voted in the ${election}`,
    text: ["You voted", recorded, `Recorded: ${when}`, secret, thanks].join("\n\n"),
    html: emailLayout(
      "You voted",
      `<p style="margin:0 0 14px">${escapeHtml(recorded)}</p>
        <p style="margin:0 0 14px"><strong>Recorded:</strong> ${escapeHtml(when)}</p>
        <p style="margin:0 0 14px">${secret}</p>
        <p style="margin:0">${thanks}</p>`,
    ),
  };
}

/**
 * Queue the "You voted" email. Returns immediately and never throws, so email
 * can neither delay nor fail a vote that is already saved.
 */
export function queueVoteReceiptEmail(receipt: VoteReceipt): void {
  const sender = emailSender();
  if (!sender) return;

  const to = receiptRecipient(receipt.to);
  if (!to) {
    console.warn(
      "[vote-receipt] test account: set EMAIL_TEST_TO to receive its email",
    );
    return;
  }

  enqueueEmail("vote-receipt", async () => {
    const message = { from: sender.from, to, ...renderVoteReceipt(receipt) };
    const error = await sendWithRetry(() =>
      sender.resend.emails.send(message, {
        // A retry after a lost reply must not email the voter twice.
        idempotencyKey: `vote-receipt/${receipt.ballotId}`,
      }),
    );
    // Never log the address: it would link a voter to a ballot time.
    if (error) console.error("[vote-receipt] not sent:", error);
  });
}
