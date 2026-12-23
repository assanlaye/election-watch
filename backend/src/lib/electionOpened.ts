import { listUtgAccounts, matFromUtgEmail, type UtgAccount } from "@/lib/clerkVoter";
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
import { prisma } from "@/lib/prisma";
import { queueAnnouncementPush } from "@/lib/push";

const APP_URL = "https://electionwatch.live";
/** Resend's limit for one batch request. */
const BATCH_SIZE = 100;

export type OpenedElection = {
  id: string;
  title: string;
  year: string;
  type: string;
  closesAt: Date | null;
  requiresEligibleVoters: boolean;
};

/**
 * Students who can vote in this election: everyone for UTGSU, otherwise only
 * its own association, and only those on the voter list when it has one.
 */
export function openedRecipients(
  accounts: UtgAccount[],
  election: Pick<OpenedElection, "type" | "title">,
  roster: ReadonlySet<string> | null,
): string[] {
  const union = (election.type || election.title).trim().toUpperCase();
  const emails = new Set<string>();
  for (const { email, home } of accounts) {
    const homeUnit = home.locked ?? home.confirmed;
    if (union !== "UTGSU" && homeUnit?.toUpperCase() !== union) continue;
    if (roster) {
      const mat = matFromUtgEmail(email);
      if (!mat || !roster.has(mat)) continue;
    }
    const to = receiptRecipient(email);
    if (to) emails.add(to);
  }
  return [...emails];
}

export function renderElectionOpened(
  election: Pick<OpenedElection, "title" | "type" | "year" | "closesAt">,
) {
  const name = electionName(election.title || election.type, election.year);
  const until = election.closesAt ? ` until ${gambiaTime(election.closesAt)}` : "";
  const open = `Voting in the ${name} is open${until}.`;
  const action = "Open Election Watch to cast your vote. You can vote only once.";
  return {
    title: `Voting is open: ${name}`,
    body: `${open} ${action}`,
    email: {
      subject: `Voting is open: ${name}`,
      text: ["Voting is open", open, action, APP_URL, "Thank you"].join("\n\n"),
      html: emailLayout(
        "Voting is open",
        `<p style="margin:0 0 14px">${escapeHtml(open)}</p>
        <p style="margin:0 0 20px">${action}</p>
        <p style="margin:0 0 20px"><a href="${APP_URL}" style="display:inline-block;background:#172b5c;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">Vote now</a></p>
        <p style="margin:0">Thank you</p>`,
      ),
    },
  };
}

async function emailStudents(election: OpenedElection) {
  const sender = emailSender();
  if (!sender) return;

  let recipients: string[];
  if (!process.env.CLERK_SECRET_KEY?.trim().startsWith("sk_live_")) {
    // A development copy must never email real students.
    const testTo = process.env.EMAIL_TEST_TO?.trim();
    if (!testTo) {
      console.warn("[election-open] test setup: set EMAIL_TEST_TO to receive this email");
      return;
    }
    recipients = [testTo];
  } else {
    const [accounts, roster] = await Promise.all([
      listUtgAccounts(),
      election.requiresEligibleVoters
        ? prisma.eligibleVoter
            .findMany({
              where: { electionId: election.id },
              select: { matNumber: true },
            })
            .then((rows) => new Set(rows.map((row) => row.matNumber)))
        : null,
    ]);
    recipients = openedRecipients(accounts, election, roster);
  }

  console.log(`[election-open] emailing ${recipients.length} students`);
  const { email } = renderElectionOpened(election);
  for (let start = 0; start < recipients.length; start += BATCH_SIZE) {
    // One message per student, so nobody sees another student's address.
    const messages = recipients
      .slice(start, start + BATCH_SIZE)
      .map((to) => ({ from: sender.from, to, ...email }));
    enqueueEmail("election-open", async () => {
      const error = await sendWithRetry(() =>
        sender.resend.batch.send(messages, {
          idempotencyKey: `election-open/${election.id}/${start}`,
        }),
      );
      if (error) {
        console.error(
          `[election-open] ${messages.length} emails not sent (from ${start}):`,
          error,
        );
      }
    });
  }
}

/**
 * Tell students voting has started: an announcement (list and bell count), a
 * push alert, and an email. Never throws, because the election is already open.
 */
export async function announceElectionOpened(
  election: OpenedElection,
  openedBy: { role: string; username: string },
): Promise<void> {
  try {
    const { title, body } = renderElectionOpened(election);
    const now = new Date();
    const announcement = await prisma.announcement.create({
      data: {
        electionId: election.id,
        title,
        body,
        type: "info",
        date: now,
        approvalStatus: "approved",
        createdByRole:
          openedBy.role === "chairman" ? "superadmin" : "polling_officer",
        createdByUsername: openedBy.username,
        approvedAt: now,
        approvedBy: openedBy.username,
      },
    });
    queueAnnouncementPush({
      electionType: election.type || election.title,
      electionId: election.id,
      announcementId: announcement.id,
      title,
      body,
    });
  } catch (err) {
    console.error("[election-open] announcement failed:", err);
  }

  // Listing every student takes a while; do not keep the admin waiting.
  void emailStudents(election).catch((err: unknown) => {
    console.error(
      "[election-open] emails not sent:",
      err instanceof Error ? err.message : "unexpected error",
    );
  });
}
