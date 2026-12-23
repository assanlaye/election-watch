import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  canonicalizePosition,
  isPositionAllowedForElection,
  positionsMatch,
} from "@/lib/electionRules";
import { hashVoterKey } from "@/lib/electionLogic";
import {
  isUtgsuCampusStation,
  normalizeItcaProgram,
  utgsuStationForHome,
} from "@/lib/homeAssociations";
import { notifyLiveResults } from "@/lib/livePublicResults";
import { canCastForElectionType } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { cacheDel } from "@/lib/ttlCache";
import { lockVoterHome } from "@/lib/clerkVoter";
import { decideHome } from "@/lib/voterHome";
import { queueVoteReceiptEmail } from "@/lib/voteReceiptEmail";
import {
  eligibilityFailure,
  findBallotForVoter,
  requireVerifiedVoter,
} from "@/lib/voterIdentity";

const bodySchema = z.object({
  electionId: z.string().min(1).optional(),
  year: z.string().optional(),
  stationId: z.string().min(1).optional(),
  stationName: z.string().min(1).optional(),
  /** Association the app shows. Must match the account; see decideHome. */
  homeUnit: z.string().min(1).optional(),
  /** Ignored. Kept so older clients do not fail schema validation. */
  voterKey: z.string().optional(),
  /** Ignored. Identity is bound to the verified Clerk account. */
  matNumber: z.string().optional(),
  /** position → candidateId */
  selections: z.record(z.string(), z.string().min(1)),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * Read-only participation receipt for the authenticated voter.
 * Selections are never returned — review uses on-device storage.
 */
export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`ballot-get:${ip}`, 60, 60_000);
  if (!limited.ok) {
    return withCors(
      req,
      Response.json(
        { error: "Too many attempts" },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSec) },
        },
      ),
    );
  }

  const { searchParams } = new URL(req.url);
  const electionId = searchParams.get("electionId")?.trim() || "";

  if (!electionId) {
    return withCors(
      req,
      Response.json({ error: "electionId is required" }, { status: 400 }),
    );
  }

  const election = await prisma.election.findUnique({
    where: { id: electionId },
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "Election not found" }, { status: 404 }),
    );
  }

  const voter = await requireVerifiedVoter(req);
  if (voter instanceof Response) return withCors(req, voter);

  const ineligible = await eligibilityFailure(election, voter);
  if (ineligible) return withCors(req, ineligible);

  const ballot = await findBallotForVoter(election.id, voter);
  if (!ballot) {
    return withCors(
      req,
      Response.json({ error: "Ballot not found" }, { status: 404 }),
    );
  }

  return withCors(
    req,
    Response.json({
      ok: true,
      hasVoted: true,
      ballotId: ballot.id,
      electionId: ballot.electionId,
      castAt: ballot.castAt,
    }),
  );
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`ballot:${ip}`, 30, 60_000);
  if (!limited.ok) {
    return withCors(
      req,
      Response.json(
        { error: "Too many attempts" },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSec) },
        },
      ),
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const voter = await requireVerifiedVoter(req);
  if (voter instanceof Response) return withCors(req, voter);

  // Load election + candidates + stations in one round-trip when id is known.
  // Remote Postgres latency dominated the old sequential cast path (~1–2s each).
  const electionIdIn = parsed.data.electionId?.trim() || "";
  const [election, candidates, stations] = electionIdIn
    ? await Promise.all([
        prisma.election.findUnique({ where: { id: electionIdIn } }),
        prisma.candidate.findMany({
          where: { electionId: electionIdIn },
          select: { id: true, position: true },
        }),
        prisma.pollingStation.findMany({
          where: { electionId: electionIdIn },
          orderBy: { name: "asc" },
          select: { id: true, name: true, location: true, electionId: true },
        }),
      ])
    : await (async () => {
        const el = await prisma.election.findFirst({
          where: {
            status: "open",
            ...(parsed.data.year ? { year: parsed.data.year } : {}),
          },
          orderBy: { updatedAt: "desc" },
        });
        if (!el) return [null, [], []] as const;
        const [cands, stns] = await Promise.all([
          prisma.candidate.findMany({
            where: { electionId: el.id },
            select: { id: true, position: true },
          }),
          prisma.pollingStation.findMany({
            where: { electionId: el.id },
            orderBy: { name: "asc" },
            select: { id: true, name: true, location: true, electionId: true },
          }),
        ]);
        return [el, cands, stns] as const;
      })();

  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No open election found" }, { status: 404 }),
    );
  }
  if (election.status !== "open") {
    return withCors(
      req,
      Response.json({ error: "Election is not open for voting" }, { status: 403 }),
    );
  }
  if (election.resultsPublishedAt) {
    return withCors(
      req,
      Response.json(
        { error: "Published elections cannot accept new ballots" },
        { status: 403 },
      ),
    );
  }
  if (candidates.length < 1) {
    return withCors(
      req,
      Response.json(
        { error: "Election has no candidates and cannot accept votes" },
        { status: 400 },
      ),
    );
  }
  const homeDecision = decideHome(voter.home, parsed.data.homeUnit);
  if (!homeDecision.ok) {
    const { status, error, message } = homeDecision;
    return withCors(req, Response.json({ error, message }, { status }));
  }
  const voterHome = homeDecision.home;
  if (!canCastForElectionType(election.type || election.title, voterHome)) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "You can only vote in UTGSU and your confirmed home association",
        },
        { status: 403 },
      ),
    );
  }
  if (election.closesAt && election.closesAt.getTime() <= Date.now()) {
    return withCors(
      req,
      Response.json(
        { error: "Voting period has ended for this election" },
        { status: 403 },
      ),
    );
  }

  const ineligible = await eligibilityFailure(election, voter);
  if (ineligible) return withCors(req, ineligible);

  const voterKeyHash = hashVoterKey(voter.voterKey);

  const prior = await findBallotForVoter(election.id, voter);
  if (prior) {
    return withCors(
      req,
      Response.json(
        { error: "You have already cast a ballot for this election" },
        { status: 409 },
      ),
    );
  }

  // Association races: one station named after the union.
  // ITCA: academic program (CS / IS / TELECOM) as virtual polling station.
  // UTGSU: campus school code from home association (ITCA → SITC, …).
  const typeCode = (election.type || election.title || "").trim();
  const typeUpper = typeCode.toUpperCase();
  const isUtgsu = typeUpper === "UTGSU";
  const isItca = typeUpper === "ITCA";
  const homeUnitName = voterHome;
  const rawStationName = parsed.data.stationName?.trim() || null;
  const stationNameIsUnion =
    Boolean(rawStationName) &&
    rawStationName!.toUpperCase() === typeUpper;

  const mappedCampus = isUtgsu ? utgsuStationForHome(homeUnitName) : null;
  const clientCampus =
    isUtgsu &&
    rawStationName &&
    !stationNameIsUnion &&
    isUtgsuCampusStation(rawStationName)
      ? rawStationName
      : null;
  const itcaProgram = isItca ? normalizeItcaProgram(rawStationName) : null;

  const requestedName = isUtgsu
    ? mappedCampus || clientCampus || null
    : isItca
      ? itcaProgram
      : typeCode || rawStationName || homeUnitName;

  if (isUtgsu && !requestedName) {
    return withCors(
      req,
      Response.json(
        {
          error: `Unknown home association "${homeUnitName}" — cannot resolve campus polling station.`,
        },
        { status: 400 },
      ),
    );
  }

  if (isItca && !requestedName) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "ITCA program is required (Computer Science, Information Systems, or Telecommunications).",
        },
        { status: 400 },
      ),
    );
  }

  // For UTGSU / ITCA never honor a client stationId that points at the union
  // blob station — that would defeat the faculty / program filter.
  let station =
    !isUtgsu && !isItca && parsed.data.stationId
      ? stations.find((s) => s.id === parsed.data.stationId) || null
      : null;

  if (!station && requestedName) {
    const want = requestedName.toLowerCase();
    station =
      stations.find((s) => s.name.trim().toLowerCase() === want) || null;
  }

  // Ensure the home-association / union / program station exists.
  if (!station && requestedName) {
    try {
      station = await prisma.pollingStation.create({
        data: {
          electionId: election.id,
          name: requestedName,
          location: requestedName,
        },
      });
    } catch {
      station = await prisma.pollingStation.findFirst({
        where: {
          electionId: election.id,
          name: { equals: requestedName, mode: "insensitive" },
        },
        select: { id: true, name: true, location: true, electionId: true },
      });
    }
  }

  // Association races may fall back to the sole union station; UTGSU / ITCA
  // must not collapse onto a generic union station when program/campus is known.
  if (!station && !isUtgsu && !isItca) {
    station = stations[0] || null;
  }

  if (!station) {
    return withCors(
      req,
      Response.json({ error: "Polling station not found" }, { status: 404 }),
    );
  }

  // Index by canonical seat name so "Logistic" / "Logistics" both validate.
  const byPosition = new Map<string, Set<string>>();
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  for (const c of candidates) {
    const key = canonicalizePosition(c.position).toLowerCase();
    const set = byPosition.get(key) ?? new Set<string>();
    set.add(c.id);
    byPosition.set(key, set);
  }

  const selections = parsed.data.selections;
  const normalizedSelections: Record<string, string> = {};
  for (const [position, candidateId] of Object.entries(selections)) {
    const key = canonicalizePosition(position).toLowerCase();
    const allowed = byPosition.get(key);
    if (!allowed?.has(candidateId)) {
      return withCors(
        req,
        Response.json(
          { error: `Invalid selection for ${position}` },
          { status: 400 },
        ),
      );
    }
    const matched = candidateById.get(candidateId);
    normalizedSelections[
      matched && positionsMatch(matched.position, position)
        ? matched.position
        : position
    ] = candidateId;
  }

  // Every contested seat with candidates must be on the ballot — no silent skips.
  const requiredSeats = [...byPosition.keys()].filter((key) => {
    const sample = candidates.find(
      (c) => canonicalizePosition(c.position).toLowerCase() === key,
    );
    return sample
      ? isPositionAllowedForElection(election, sample.position)
      : false;
  });
  const selectedSeats = new Set(
    Object.keys(normalizedSelections).map((p) =>
      canonicalizePosition(p).toLowerCase(),
    ),
  );
  const missingSeats = requiredSeats.filter((k) => !selectedSeats.has(k));
  if (missingSeats.length) {
    return withCors(
      req,
      Response.json(
        {
          error: `Ballot incomplete — missing: ${missingSeats
            .map((k) => canonicalizePosition(k))
            .join(", ")}`,
        },
        { status: 400 },
      ),
    );
  }

  // From the first vote on, this student can only vote under this association.
  if (voter.home.locked !== voterHome) {
    try {
      const locked = await lockVoterHome(voter.userId, voterHome);
      const recheck = decideHome({ locked, confirmed: null }, voterHome);
      if (!recheck.ok) {
        const { status, error, message } = recheck;
        return withCors(req, Response.json({ error, message }, { status }));
      }
    } catch {
      console.error("home association lock failed");
      return withCors(
        req,
        Response.json(
          {
            error: "home_association_unavailable",
            message:
              "We could not confirm your home association. Your vote was not recorded. Please try again.",
          },
          { status: 503 },
        ),
      );
    }
  }

  try {
    const ballot = await prisma.$transaction(
      async (tx) => {
        // Serialize ballot insertion with close/publish operations. The election
        // may have changed after the earlier validation work completed.
        await tx.$queryRaw`SELECT id FROM "Election" WHERE id = ${election.id} FOR UPDATE`;
        const lockedElection = await tx.election.findUnique({
          where: { id: election.id },
          select: {
            status: true,
            closesAt: true,
            resultsPublishedAt: true,
          },
        });
        if (!lockedElection || lockedElection.status !== "open") {
          throw Object.assign(new Error("election_not_open"), {
            code: "ELECTION_NOT_OPEN",
          });
        }
        if (lockedElection.resultsPublishedAt) {
          throw Object.assign(new Error("results_published"), {
            code: "RESULTS_PUBLISHED",
          });
        }
        if (
          !lockedElection.closesAt ||
          lockedElection.closesAt.getTime() <= Date.now()
        ) {
          throw Object.assign(new Error("voting_ended"), {
            code: "VOTING_ENDED",
          });
        }

        const existing = await tx.ballot.findFirst({
          where: {
            electionId: election.id,
            voterKeyHash: { in: voter.voterKeyHashes },
          },
          select: { id: true },
        });
        if (existing) {
          throw Object.assign(new Error("already_cast"), { code: "ALREADY_CAST" });
        }
        return tx.ballot.create({
          data: {
            electionId: election.id,
            stationId: station.id,
            voterKeyHash,
            selectionsJson: JSON.stringify(normalizedSelections),
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    // Drop cached public totals before the client reloads them.
    cacheDel("app-data:");
    cacheDel("tallies:");
    // Push the new totals to connected students now, not on the next 3s check.
    notifyLiveResults(election.id);

    // Respond immediately while the audit entry is written.
    const stationName = station.name;
    const electionId = election.id;
    const unitCode = election.type || election.title;
    const homeUnit = voterHome.toUpperCase();
    void writeAudit({
      action: "ballot.cast",
      entityType: "Ballot",
      entityId: ballot.id,
      summary: `Online ballot cast at ${stationName}`,
      after: {
        stationId: station.id,
        electionId,
        homeUnit,
        stationName,
      },
      unitCode,
      ip,
    }).catch((err) => {
      console.error("ballot audit failed:", err);
    });

    // Receipt only: selections must never leave the ballot (secret ballot).
    queueVoteReceiptEmail({
      to: voter.email,
      ballotId: ballot.id,
      electionTitle: election.title || election.type,
      electionYear: election.year,
      castAt: ballot.castAt,
    });

    return withCors(
      req,
      Response.json(
        {
          ok: true,
          ballotId: ballot.id,
          electionId: election.id,
          stationId: station.id,
          castAt: ballot.castAt,
        },
        { status: 201 },
      ),
    );
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (
      code === "ELECTION_NOT_OPEN" ||
      code === "RESULTS_PUBLISHED" ||
      code === "VOTING_ENDED"
    ) {
      return withCors(
        req,
        Response.json(
          {
            error:
              code === "VOTING_ENDED"
                ? "Voting period has ended for this election"
                : "Election is not open for voting",
          },
          { status: 403 },
        ),
      );
    }
    if (code === "ALREADY_CAST" || code === "P2002" || code === "P2034") {
      return withCors(
        req,
        Response.json(
          { error: "You have already cast a ballot for this election" },
          { status: 409 },
        ),
      );
    }
    return withCors(
      req,
      Response.json(
        { error: "Could not record ballot" },
        { status: 500 },
      ),
    );
  }
}
