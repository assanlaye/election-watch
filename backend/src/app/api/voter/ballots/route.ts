import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { ensureAppSignupCounted } from "@/lib/appSignup";
import {
  requireClerkVoter,
  resolveMatNumber,
  resolveVerifiedUtgEmail,
  utgVoterKey,
} from "@/lib/clerkVoter";
import { preflight, withCors } from "@/lib/cors";
import {
  electionRequiresEligibleVoters,
  TEMP_ALLOW_ANY_UTG_EMAIL,
} from "@/lib/eligibleVoterPolicy";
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
import { canCastForElectionType } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { cacheDel } from "@/lib/ttlCache";

const bodySchema = z.object({
  electionId: z.string().min(1).optional(),
  year: z.string().optional(),
  stationId: z.string().min(1).optional(),
  stationName: z.string().min(1).optional(),
  /** Confirmed home association from /vote picker (e.g. ITCA). */
  homeUnit: z.string().min(1).optional(),
  /** Opaque voter identity from the client (used for ungated / legacy races). */
  voterKey: z.string().min(8).optional(),
  /** Mat number from Clerk metadata — used when JWT omits custom claims. */
  matNumber: z.string().optional(),
  /** position → candidateId */
  selections: z.record(z.string(), z.string().min(1)),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * Read-only: return this voter's own cast selections.
 * Never invents or fills votes — only what was stored at cast time.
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
  const voterKey = searchParams.get("voterKey")?.trim() || "";
  const matNumber = searchParams.get("matNumber")?.trim() || undefined;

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

  let voterKeyHash: string | null = null;
  let voterKeyHashes: string[] | null = null;
  if (TEMP_ALLOW_ANY_UTG_EMAIL) {
    const identity = await requireClerkVoter(req);
    if (identity instanceof Response) return withCors(req, identity);
    const email = await resolveVerifiedUtgEmail(identity);
    if (!email) {
      return withCors(
        req,
        Response.json(
          {
            error: "not_utg_email",
            message: "Sign in with your @utg.edu.gm email to vote.",
          },
          { status: 403 },
        ),
      );
    }
    const hashes = [hashVoterKey(utgVoterKey(email))];
    if (voterKey && voterKey.length >= 8) {
      const legacy = hashVoterKey(voterKey);
      if (!hashes.includes(legacy)) hashes.push(legacy);
    }
    voterKeyHashes = hashes;
  } else if (electionRequiresEligibleVoters(election)) {
    const identity = await requireClerkVoter(req);
    if (identity instanceof Response) return withCors(req, identity);
    const mat = resolveMatNumber(identity, matNumber);
    if (!mat) {
      return withCors(
        req,
        Response.json(
          { error: "Could not resolve your mat number" },
          { status: 403 },
        ),
      );
    }
    voterKeyHash = hashVoterKey(`mat:${mat}`);
  } else {
    if (!voterKey || voterKey.length < 8) {
      return withCors(
        req,
        Response.json({ error: "voterKey is required" }, { status: 400 }),
      );
    }
    voterKeyHash = hashVoterKey(voterKey);
  }

  const ballot = voterKeyHashes
    ? await prisma.ballot.findFirst({
        where: {
          electionId: election.id,
          voterKeyHash: { in: voterKeyHashes },
        },
      })
    : await prisma.ballot.findUnique({
        where: {
          electionId_voterKeyHash: {
            electionId: election.id,
            voterKeyHash: voterKeyHash!,
          },
        },
      });
  if (!ballot) {
    return withCors(
      req,
      Response.json({ error: "Ballot not found" }, { status: 404 }),
    );
  }

  let selections: Record<string, string> = {};
  try {
    const parsed = JSON.parse(ballot.selectionsJson) as Record<string, string>;
    if (parsed && typeof parsed === "object") {
      selections = Object.fromEntries(
        Object.entries(parsed).filter(
          ([k, v]) => typeof k === "string" && typeof v === "string" && v,
        ),
      );
    }
  } catch {
    selections = {};
  }

  return withCors(
    req,
    Response.json({
      ok: true,
      ballotId: ballot.id,
      electionId: ballot.electionId,
      castAt: ballot.castAt,
      selections,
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
  if (candidates.length < 1) {
    return withCors(
      req,
      Response.json(
        { error: "Election has no candidates and cannot accept votes" },
        { status: 400 },
      ),
    );
  }
  if (
    !canCastForElectionType(
      election.type || election.title,
      parsed.data.homeUnit,
    )
  ) {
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

  let voterKeyHash: string;
  let signupUserId: string | null = null;

  if (TEMP_ALLOW_ANY_UTG_EMAIL) {
    const identity = await requireClerkVoter(req);
    if (identity instanceof Response) return withCors(req, identity);
    const email = await resolveVerifiedUtgEmail(identity);
    if (!email) {
      return withCors(
        req,
        Response.json(
          {
            error: "not_utg_email",
            message: "Sign in with your @utg.edu.gm email to vote.",
          },
          { status: 403 },
        ),
      );
    }

    voterKeyHash = hashVoterKey(utgVoterKey(email));
    signupUserId = identity.userId;

    const legacyKey = parsed.data.voterKey;
    if (legacyKey && legacyKey.length >= 8) {
      const legacyHash = hashVoterKey(legacyKey);
      if (legacyHash !== voterKeyHash) {
        const prior = await prisma.ballot.findUnique({
          where: {
            electionId_voterKeyHash: {
              electionId: election.id,
              voterKeyHash: legacyHash,
            },
          },
          select: { id: true },
        });
        if (prior) {
          return withCors(
            req,
            Response.json(
              { error: "You have already cast a ballot for this election" },
              { status: 409 },
            ),
          );
        }
      }
    }
  } else if (electionRequiresEligibleVoters(election)) {
    const identity = await requireClerkVoter(req);
    if (identity instanceof Response) return withCors(req, identity);

    const mat = resolveMatNumber(identity, parsed.data.matNumber);
    if (!mat) {
      return withCors(
        req,
        Response.json(
          {
            error: "not_registered",
            message: "Could not resolve your mat number from your sign-in",
          },
          { status: 403 },
        ),
      );
    }

    const onList = await prisma.eligibleVoter.findUnique({
      where: {
        electionId_matNumber: { electionId: election.id, matNumber: mat },
      },
    });
    if (!onList) {
      return withCors(
        req,
        Response.json(
          {
            error: "not_registered",
            message:
              "You are signed in but not on the IEC registered voter list for this election",
          },
          { status: 403 },
        ),
      );
    }

    voterKeyHash = hashVoterKey(`mat:${mat}`);
    signupUserId = identity.userId;
  } else {
    const voterKey = parsed.data.voterKey;
    if (!voterKey || voterKey.length < 8) {
      return withCors(
        req,
        Response.json(
          { error: "voterKey is required for this election" },
          { status: 400 },
        ),
      );
    }
    voterKeyHash = hashVoterKey(voterKey);
    // Prefer Clerk user id when signed in so we don't double-count against
    // /api/public/app-signup (which keys off identity.userId).
    const identity = await requireClerkVoter(req);
    if (!(identity instanceof Response)) {
      signupUserId = identity.userId;
    } else {
      signupUserId = `vk:${voterKeyHash.slice(0, 32)}`;
    }
  }

  // Association races: one station named after the union.
  // ITCA: academic program (CS / IS / TELECOM) as virtual polling station.
  // UTGSU: campus school code from home association (ITCA → SITC, …).
  const typeCode = (election.type || election.title || "").trim();
  const typeUpper = typeCode.toUpperCase();
  const isUtgsu = typeUpper === "UTGSU";
  const isItca = typeUpper === "ITCA";
  const homeUnitName = parsed.data.homeUnit?.trim() || null;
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

  if (isUtgsu && !homeUnitName) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Home association is required to cast a UTGSU ballot (virtual polling station).",
        },
        { status: 400 },
      ),
    );
  }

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

  try {
    const ballot = await prisma.ballot.create({
      data: {
        electionId: election.id,
        stationId: station.id,
        voterKeyHash,
        selectionsJson: JSON.stringify(normalizedSelections),
      },
    });

    // Drop cached public totals before the client reloads them.
    cacheDel("app-data:");
    cacheDel("tallies:");

    // Respond immediately — audit + registeredVoters bump must not delay the voter.
    const stationName = station.name;
    const electionId = election.id;
    const unitCode = election.type || election.title;
    const homeUnit =
      parsed.data.homeUnit?.trim().toUpperCase() ||
      (isUtgsu ? stationName : null) ||
      election.type ||
      election.title;
    void Promise.all([
      writeAudit({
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
      }),
      // Catch-up only for real Clerk accounts — never invent vk: "users".
      // registeredVoters = app signups, not ballot turnout.
      ...(signupUserId && !signupUserId.startsWith("vk:")
        ? [
            ensureAppSignupCounted({
              electionId,
              clerkUserId: signupUserId,
              homeUnit,
              ip,
            }),
          ]
        : []),
    ]).catch((err) => {
      console.error("post-cast side effects failed:", err);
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
  } catch {
    return withCors(
      req,
      Response.json(
        { error: "You have already cast a ballot for this election" },
        { status: 409 },
      ),
    );
  }
}
