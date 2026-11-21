import { prisma } from "@/lib/prisma";

/**
 * Idempotently +1 registeredVoters for a Clerk (or opaque) user on an election.
 * Returns true when a new count was applied.
 */
export async function ensureAppSignupCounted(opts: {
  electionId: string;
  clerkUserId: string;
  homeUnit?: string | null;
  ip?: string | null;
}): Promise<boolean> {
  const clerkUserId = opts.clerkUserId.trim();
  if (!clerkUserId || !opts.electionId) return false;

  const markerId = `${opts.electionId}:${clerkUserId}`;
  const already = await prisma.auditLog.findFirst({
    where: {
      action: "voter.app_signup",
      entityType: "AppSignup",
      entityId: markerId,
    },
    select: { id: true },
  });
  if (already) return false;

  const homeUnit = opts.homeUnit?.trim().toUpperCase() || null;

  await prisma.$transaction([
    prisma.election.update({
      where: { id: opts.electionId },
      data: { registeredVoters: { increment: 1 } },
    }),
    prisma.auditLog.create({
      data: {
        action: "voter.app_signup",
        entityType: "AppSignup",
        entityId: markerId,
        summary: `App signup +1 registered voter${homeUnit ? ` (${homeUnit})` : ""}`,
        afterJson: JSON.stringify({
          clerkUserId,
          homeUnit,
          electionId: opts.electionId,
        }),
        unitCode: homeUnit,
        ip: opts.ip ?? undefined,
      },
    }),
  ]);

  return true;
}

function openAndNotExpired() {
  const now = new Date();
  return {
    status: "open" as const,
    AND: [
      {
        OR: [{ closesAt: null }, { closesAt: { gt: now } }],
      },
    ],
  };
}

/**
 * Elections that should count a new app account:
 * - open home-association race(s)
 * - open UTGSU race(s) (every signed-in student)
 */
export async function findOpenElectionsForHomeUnit(homeUnit: string) {
  const home = homeUnit.trim().toUpperCase();
  const open = openAndNotExpired();

  const rows = await prisma.election.findMany({
    where: {
      ...open,
      OR: [
        { type: { equals: home, mode: "insensitive" } },
        { title: { equals: home, mode: "insensitive" } },
        { title: { startsWith: home, mode: "insensitive" } },
        { type: { equals: "UTGSU", mode: "insensitive" } },
        { title: { equals: "UTGSU", mode: "insensitive" } },
      ],
    },
    select: { id: true, type: true, title: true, year: true },
  });

  const seen = new Set<string>();
  return rows.filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
}

/** Recompute registeredVoters from AppSignup audit markers (source of truth). */
export async function syncRegisteredVotersFromSignups(electionId: string) {
  const count = await prisma.auditLog.count({
    where: {
      action: "voter.app_signup",
      entityType: "AppSignup",
      entityId: { startsWith: `${electionId}:` },
    },
  });
  await prisma.election.update({
    where: { id: electionId },
    data: { registeredVoters: count },
  });
  return count;
}
