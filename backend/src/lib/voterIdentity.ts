import { NextRequest } from "next/server";

import {
  matFromUtgEmail,
  requireClerkVoter,
  resolveVerifiedUtgAccount,
  utgVoterKey,
} from "@/lib/clerkVoter";
import { hashVoterKey } from "@/lib/electionLogic";
import { electionRequiresEligibleVoters } from "@/lib/eligibleVoterPolicy";
import { prisma } from "@/lib/prisma";
import type { AccountHome } from "@/lib/voterHome";

export type VerifiedVoter = {
  userId: string;
  email: string;
  matNumber: string | null;
  voterKey: string;
  voterKeyHashes: string[];
};

/**
 * Dual-read hashes so already-cast students stay locked after the identity
 * bind. Client-supplied voter keys are never included.
 */
export function hashesForVerifiedIdentity(params: {
  userId: string;
  email: string;
  matNumber: string | null;
}): string[] {
  const keys = new Set<string>();
  keys.add(utgVoterKey(params.email));
  if (params.matNumber) keys.add(`mat:${params.matNumber}`);
  if (params.userId.trim()) keys.add(params.userId.trim());
  return [...keys].map((key) => hashVoterKey(key));
}

export function identityFromVerifiedEmail(params: {
  userId: string;
  email: string;
}): VerifiedVoter {
  const email = params.email.trim().toLowerCase();
  const matNumber = matFromUtgEmail(email);
  return {
    userId: params.userId,
    email,
    matNumber,
    voterKey: utgVoterKey(email),
    voterKeyHashes: hashesForVerifiedIdentity({
      userId: params.userId,
      email,
      matNumber,
    }),
  };
}

export async function requireVerifiedVoter(
  req: NextRequest,
): Promise<(VerifiedVoter & { home: AccountHome }) | Response> {
  const identity = await requireClerkVoter(req);
  if (identity instanceof Response) return identity;

  const account = await resolveVerifiedUtgAccount(identity);
  if (!account) {
    return Response.json(
      {
        error: "not_utg_email",
        message: "Sign in with your verified @utg.edu.gm email to vote.",
      },
      { status: 403 },
    );
  }

  return {
    ...identityFromVerifiedEmail({
      userId: identity.userId,
      email: account.email,
    }),
    home: account.home,
  };
}

export async function voterRosterEligibility(
  election: { id: string; requiresEligibleVoters: boolean },
  voter: VerifiedVoter,
): Promise<{ required: boolean; registered: boolean; message?: string }> {
  if (!electionRequiresEligibleVoters(election)) {
    return { required: false, registered: true };
  }

  if (!voter.matNumber) {
    return {
      required: true,
      registered: false,
      message: "Could not find a matriculation number on your verified student account.",
    };
  }

  const onList = await prisma.eligibleVoter.findUnique({
    where: {
      electionId_matNumber: {
        electionId: election.id,
        matNumber: voter.matNumber,
      },
    },
    select: { id: true },
  });
  return onList
    ? { required: true, registered: true }
    : {
        required: true,
        registered: false,
        message: "Your matriculation number is not on the voter roster for this election.",
      };
}

export async function eligibilityFailure(
  election: { id: string; requiresEligibleVoters: boolean },
  voter: VerifiedVoter,
): Promise<Response | null> {
  const eligibility = await voterRosterEligibility(election, voter);
  return eligibility.registered
    ? null
    : Response.json(
        { error: "not_registered", message: eligibility.message },
        { status: 403 },
    );
}

export async function findBallotForVoter(
  electionId: string,
  voter: VerifiedVoter,
) {
  return prisma.ballot.findFirst({
    where: {
      electionId,
      voterKeyHash: { in: voter.voterKeyHashes },
    },
    select: {
      id: true,
      electionId: true,
      castAt: true,
    },
  });
}
