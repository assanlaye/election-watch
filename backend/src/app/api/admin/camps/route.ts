import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  isForeignPartyCamp,
  isIndependentParty,
} from "@/lib/electionRules";
import {
  requireAdminContext,
  requireElectionAccess,
  scopedElectionWhere,
} from "@/lib/orgAccess";
import {
  ensureAndListPartyCamps,
  uniqueIndependentIdentity,
} from "@/lib/partyCamps";
import { prisma } from "@/lib/prisma";
import { INDEPENDENT_COLORS } from "@/marble-admin/admin/candidateFormUtils";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req);
  if (ctx instanceof Response) return withCors(req, ctx);

  const electionId = new URL(req.url).searchParams.get("electionId");
  if (electionId) {
    const access = await requireElectionAccess(req, electionId);
    if (access instanceof Response) return withCors(req, access);
    // One ensure+list path — no second camps query when defaults already exist.
    const camps = await ensureAndListPartyCamps(electionId);
    return withCors(req, Response.json({ camps }));
  }

  const camps = await prisma.partyCamp.findMany({
    where: { election: scopedElectionWhere(ctx) },
    orderBy: { name: "asc" },
    select: {
      id: true,
      electionId: true,
      name: true,
      shortName: true,
      motto: true,
      color: true,
      flagBearerName: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  const ids = camps.map((c) => c.id);
  const withLogo =
    ids.length === 0
      ? []
      : await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "PartyCamp"
          WHERE id IN (${Prisma.join(ids)})
            AND "logoDataUrl" IS NOT NULL
            AND length("logoDataUrl") > 0
        `;
  const logoIds = new Set(withLogo.map((r) => r.id));
  return withCors(
    req,
    Response.json({
      camps: camps.map((c) => ({
        ...c,
        logoDataUrl: logoIds.has(c.id)
          ? `/api/public/camps/${c.id}/logo`
          : null,
      })),
    }),
  );
}

const createSchema = z.object({
  electionId: z.string().min(1),
  name: z.string().min(1).optional(),
  shortName: z.string().min(1).optional(),
  motto: z.string().optional(),
  color: z.string().optional(),
  colorLabel: z.string().optional(),
  flagBearerName: z.string().optional(),
  logoDataUrl: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  /** Create an Independent party slot (one candidate only). */
  asIndependent: z.boolean().optional(),
});

function colorLabelForHex(hex: string): string {
  const want = hex.trim().toLowerCase();
  const match = INDEPENDENT_COLORS.find((c) => c.hex.toLowerCase() === want);
  return match?.name ?? hex.replace(/^#/, "").slice(0, 6).toUpperCase();
}

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const access = await requireElectionAccess(
    req,
    parsed.data.electionId,
    ["chairman", "unit_admin"],
  );
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const asIndependent =
    parsed.data.asIndependent === true ||
    isIndependentParty(parsed.data.name) ||
    isIndependentParty(parsed.data.shortName);

  let name = (parsed.data.name || "").trim();
  let shortName = (parsed.data.shortName || "").trim().toUpperCase();
  let color = (parsed.data.color || "").trim();
  let motto = parsed.data.motto ?? "";
  let flagBearerName = parsed.data.flagBearerName ?? "";

  if (asIndependent) {
    if (!color) {
      return withCors(
        req,
        Response.json(
          { error: "Independent parties require a color." },
          { status: 400 },
        ),
      );
    }
    const label =
      parsed.data.colorLabel?.trim() || colorLabelForHex(color);
    // Single camps read for both unique name and shortName.
    const identity = await uniqueIndependentIdentity(
      parsed.data.electionId,
      color,
      label,
    );
    name = identity.name;
    shortName = identity.shortName;
    if (!motto) motto = "Independent candidate";
  } else {
    if (!name) {
      return withCors(
        req,
        Response.json({ error: "Party name is required." }, { status: 400 }),
      );
    }
    if (!shortName) {
      shortName = name.slice(0, 8).toUpperCase();
    }
    if (!color) color = "#1e3a5f";
  }

  const electionMeta = await prisma.election.findUnique({
    where: { id: parsed.data.electionId },
    select: { type: true, title: true },
  });
  if (
    electionMeta &&
    !asIndependent &&
    isForeignPartyCamp(electionMeta, name)
  ) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "That party belongs to a different election family (Alliance/Coalition are UTGSU-only; association slates are association-only).",
        },
        { status: 400 },
      ),
    );
  }

  const camp = await prisma.partyCamp.create({
    data: {
      electionId: parsed.data.electionId,
      name,
      shortName,
      motto,
      color,
      flagBearerName,
      logoDataUrl: parsed.data.logoDataUrl ?? null,
      isActive: parsed.data.isActive ?? true,
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "camp.create",
    entityType: "PartyCamp",
    entityId: camp.id,
    summary: asIndependent
      ? `Created Independent party ${camp.name} (${camp.color})`
      : `Created party/camp ${camp.shortName}`,
    after: camp,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ camp }, { status: 201 }));
}
