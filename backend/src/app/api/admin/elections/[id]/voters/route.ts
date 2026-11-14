import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { isValidMatNumber, normalizeMatNumber } from "@/lib/clerkVoter";
import { preflight, withCors } from "@/lib/cors";
import { electionRequiresEligibleVoters } from "@/lib/eligibleVoterPolicy";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const PREVIEW_LIMIT = 20;

function parseMatLines(raw: string): string[] {
  const lines = raw.split(/\r?\n/);
  const mats: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const first = trimmed.split(/[,;\t]/)[0]?.trim() ?? "";
    if (!first || /^mat(number|ricule)?$/i.test(first)) continue;
    const mat = normalizeMatNumber(first);
    if (isValidMatNumber(mat)) mats.push(mat);
  }
  return [...new Set(mats)];
}

const jsonSchema = z.object({
  mats: z.array(z.string()).optional(),
  csv: z.string().optional(),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id);
  if (access instanceof Response) return withCors(req, access);

  const election = await prisma.election.findUnique({
    where: { id },
    select: {
      id: true,
      requiresEligibleVoters: true,
      registeredVoters: true,
    },
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const count = await prisma.eligibleVoter.count({ where: { electionId: id } });
  const preview = await prisma.eligibleVoter.findMany({
    where: { electionId: id },
    orderBy: { matNumber: "asc" },
    take: PREVIEW_LIMIT,
    select: { matNumber: true },
  });

  return withCors(
    req,
    Response.json({
      electionId: id,
      // Effective policy (testing branch forces false even if DB says true).
      requiresEligibleVoters: electionRequiresEligibleVoters(election),
      count,
      registeredVoters: election.registeredVoters,
      preview: preview.map((p) => p.matNumber),
    }),
  );
}

/** Replace the full eligible-voter roster for a gated election. */
export async function POST(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const election = await prisma.election.findUnique({ where: { id } });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }
  if (!election.requiresEligibleVoters) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "This election does not use an IEC voter roster (past / ungated race)",
        },
        { status: 400 },
      ),
    );
  }

  const contentType = req.headers.get("content-type") || "";
  let mats: string[] = [];

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) {
      return withCors(
        req,
        Response.json({ error: "Invalid form upload" }, { status: 400 }),
      );
    }
    const file = form.get("file");
    if (file && typeof file === "object" && "text" in file) {
      const text = await (file as File).text();
      mats = parseMatLines(text);
    } else {
      const csvField = form.get("csv");
      if (typeof csvField === "string") mats = parseMatLines(csvField);
    }
  } else {
    const json = await req.json().catch(() => null);
    const parsed = jsonSchema.safeParse(json);
    if (!parsed.success) {
      return withCors(
        req,
        Response.json(
          { error: "Provide { mats: string[] } or { csv: string }" },
          { status: 400 },
        ),
      );
    }
    if (parsed.data.csv) {
      mats = parseMatLines(parsed.data.csv);
    } else if (parsed.data.mats) {
      mats = [
        ...new Set(
          parsed.data.mats
            .map(normalizeMatNumber)
            .filter((m) => isValidMatNumber(m)),
        ),
      ];
    }
  }

  if (mats.length === 0) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "No valid 8-digit mat numbers found. Upload a CSV with one mat per line.",
        },
        { status: 400 },
      ),
    );
  }

  await prisma.$transaction([
    prisma.eligibleVoter.deleteMany({ where: { electionId: id } }),
    prisma.eligibleVoter.createMany({
      data: mats.map((matNumber) => ({ electionId: id, matNumber })),
    }),
    prisma.election.update({
      where: { id },
      data: { registeredVoters: mats.length },
    }),
  ]);

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.voters.replace",
    entityType: "Election",
    entityId: id,
    summary: `Replaced eligible voter roster (${mats.length} mats)`,
    after: { count: mats.length },
    ip: clientIp(req.headers),
  });

  return withCors(
    req,
    Response.json({
      ok: true,
      electionId: id,
      count: mats.length,
      registeredVoters: mats.length,
      preview: mats.slice(0, PREVIEW_LIMIT),
    }),
  );
}
