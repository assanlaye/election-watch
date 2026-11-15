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

/** Open elections for a home association (ITCA, etc.). */
export async function findOpenElectionsForHomeUnit(homeUnit: string) {
  const home = homeUnit.trim().toUpperCase();
  const now = new Date();
  return prisma.election.findMany({
    where: {
      status: "open",
      OR: [
        { type: { equals: home, mode: "insensitive" } },
        { title: { equals: home, mode: "insensitive" } },
        { title: { startsWith: home, mode: "insensitive" } },
      ],
      AND: [
        {
          OR: [{ closesAt: null }, { closesAt: { gt: now } }],
        },
      ],
    },
    select: { id: true, type: true, title: true, year: true },
  });
}
