import { listUtgAccounts, type UtgAccount } from "@/lib/clerkVoter";
import { effectiveElectionStatus } from "@/lib/electionIntegrity";
import { electionOpenToAssociation } from "@/lib/eligibleVoterPolicy";
import { prisma } from "@/lib/prisma";

const REFRESH_MS = 60_000;
/** Longest a page waits for the first count after a server start. */
const FIRST_LOAD_WAIT_MS = 2_500;

type AssociationCounts = ReadonlyMap<string, number>;

/** Signed-up students per home association (uppercase code). */
export function countByAssociation(accounts: UtgAccount[]): AssociationCounts {
  const counts = new Map<string, number>();
  for (const { home } of accounts) {
    const code = (home.locked ?? home.confirmed)?.toUpperCase();
    if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}

let latest: AssociationCounts | null = null;
let checkedAt = 0;
let refreshing: Promise<void> | null = null;

function refresh(): Promise<void> {
  refreshing ??= listUtgAccounts()
    .then((accounts) => {
      latest = countByAssociation(accounts);
    })
    .catch((err: unknown) => {
      console.error(
        "[registered-voters] could not count students:",
        err instanceof Error ? err.message : "unexpected error",
      );
    })
    .finally(() => {
      // Also after a failure, so an outage is not retried on every request.
      checkedAt = Date.now();
      refreshing = null;
    });
  return refreshing;
}

/** Last known counts, refreshed in the background; null until one succeeds. */
async function associationCounts(): Promise<AssociationCounts | null> {
  if (Date.now() - checkedAt > REFRESH_MS) {
    const pending = refresh();
    if (!latest) {
      await Promise.race([
        pending,
        new Promise((resolve) => setTimeout(resolve, FIRST_LOAD_WAIT_MS)),
      ]);
    }
  }
  return latest;
}

/**
 * "Registered Voters" for one election. With a roster it is the roster size.
 * When open to a whole association it is the students who signed up and chose
 * it. That number is saved as it changes and stops at the voting deadline, so
 * later sign-ups never alter a finished election.
 */
export async function registeredVoterCount(
  election: {
    id: string;
    type: string;
    title: string;
    status: string;
    closesAt: Date | null;
    requiresEligibleVoters: boolean;
  },
  rosterCount: number,
): Promise<number> {
  if (!electionOpenToAssociation(election)) return rosterCount;

  // Raw SQL: the column is hidden from the Prisma client, and saving a count
  // must not change updatedAt, which decides the order elections are listed in.
  const [row] = await prisma.$queryRaw<{ saved: number }[]>`
    SELECT "registeredVoters" AS saved FROM "Election" WHERE id = ${election.id}`;
  const saved = row?.saved ?? 0;
  if (effectiveElectionStatus(election.status, election.closesAt) === "closed") {
    return saved;
  }

  const counts = await associationCounts();
  if (!counts) return saved;
  const code = (election.type || election.title).trim().toUpperCase();
  const count = counts.get(code) ?? 0;
  if (count !== saved) {
    await prisma.$executeRaw`
      UPDATE "Election" SET "registeredVoters" = ${count}
      WHERE id = ${election.id} AND status <> 'closed'`;
  }
  return count;
}
