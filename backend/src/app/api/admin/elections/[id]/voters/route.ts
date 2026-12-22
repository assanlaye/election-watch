import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { isValidMatNumber, normalizeMatNumber } from "@/lib/clerkVoter";
import { preflight, withCors } from "@/lib/cors";
import { effectiveElectionStatus } from "@/lib/electionIntegrity";
import {
  electionAllowsDraftSetupMutations,
  electionRequiresEligibleVoters,
} from "@/lib/eligibleVoterPolicy";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { parseMatLines, parseRosterWorkbook } from "@/lib/rosterParse";
import { cacheDel } from "@/lib/ttlCache";

type Ctx = { params: Promise<{ id: string }> };

const PREVIEW_LIMIT = 20;

const jsonSchema = z.object({
  mats: z.array(z.string()).optional(),
  csv: z.string().optional(),
  matColumn: z.string().optional(),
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
      status: true,
      closesAt: true,
      requiresEligibleVoters: true,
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
      status: effectiveElectionStatus(election.status, election.closesAt),
      requiresEligibleVoters: electionRequiresEligibleVoters(election),
      count,
      registeredVoters: count,
      preview: preview.map((p) => p.matNumber),
      canReplace: electionAllowsDraftSetupMutations(election),
    }),
  );
}

/** Replace the full eligible-voter roster for a draft gated election. */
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
  if (!electionAllowsDraftSetupMutations(election)) {
    return withCors(
      req,
      Response.json(
        {
          error: "The voter roster cannot be changed after the election has started.",
          code: "election_locked",
        },
        { status: 400 },
      ),
    );
  }

  const contentType = req.headers.get("content-type") || "";
  let mats: string[] = [];
  let invalid: { row: number; raw: string; name?: string }[] = [];
  let matColumn: string | null = null;
  let previewRows: { matNumber: string; name?: string }[] = [];

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) {
      return withCors(
        req,
        Response.json({ error: "Invalid form upload" }, { status: 400 }),
      );
    }
    const preferredColumn =
      typeof form.get("matColumn") === "string"
        ? String(form.get("matColumn"))
        : null;
    const file = form.get("file");
    if (file && typeof file === "object" && "arrayBuffer" in file) {
      const blob = file as File;
      const name = (blob.name || "").toLowerCase();
      const isSpreadsheet =
        name.endsWith(".xlsx") ||
        name.endsWith(".xls") ||
        name.endsWith(".csv") ||
        blob.type.includes("sheet") ||
        blob.type.includes("excel") ||
        blob.type.includes("csv");

      if (isSpreadsheet || name.endsWith(".xlsx") || name.endsWith(".xls")) {
        const buf = Buffer.from(await blob.arrayBuffer());
        // CSV uploaded as file — try text path when not OLE/zip excel.
        if (name.endsWith(".csv")) {
          const text = buf.toString("utf8");
          const parsed = parseRosterWorkbook(text);
          mats = parsed.mats;
          invalid = parsed.invalid;
          previewRows = parsed.preview;
        } else {
          const parsed = parseRosterWorkbook(buf, {
            matColumn: preferredColumn,
          });
          mats = parsed.mats;
          invalid = parsed.invalid;
          matColumn = parsed.matColumn;
          previewRows = parsed.preview;
        }
      } else {
        const text = await blob.text();
        const parsed = parseRosterWorkbook(text);
        mats = parsed.mats;
        invalid = parsed.invalid;
        previewRows = parsed.preview;
      }
    } else {
      const csvField = form.get("csv");
      if (typeof csvField === "string") {
        const parsed = parseRosterWorkbook(csvField);
        mats = parsed.mats;
        previewRows = parsed.preview;
      }
    }
  } else {
    const json = await req.json().catch(() => null);
    const parsed = jsonSchema.safeParse(json);
    if (!parsed.success) {
      return withCors(
        req,
        Response.json(
          {
            error:
              "Provide a spreadsheet file, { mats: string[] }, or { csv: string }",
          },
          { status: 400 },
        ),
      );
    }
    if (parsed.data.csv) {
      mats = parseMatLines(parsed.data.csv);
      previewRows = mats.slice(0, PREVIEW_LIMIT).map((matNumber) => ({ matNumber }));
    } else if (parsed.data.mats) {
      mats = [
        ...new Set(
          parsed.data.mats
            .map(normalizeMatNumber)
            .filter((m) => isValidMatNumber(m)),
        ),
      ];
      previewRows = mats.slice(0, PREVIEW_LIMIT).map((matNumber) => ({ matNumber }));
    }
  }

  if (mats.length === 0) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "No valid 8-digit mat numbers found. Use a sheet with a MAT column (Student Name + MAT).",
          invalid: invalid.slice(0, 20),
        },
        { status: 400 },
      ),
    );
  }

  const count = await prisma.$transaction(async (tx) => {
    // Lock the draft before replacing rows so concurrent uploads cannot merge.
    const updated = await tx.election.updateMany({
      where: { id, status: "draft" },
      data: { requiresEligibleVoters: true },
    });
    if (updated.count === 0) return null;

    await tx.eligibleVoter.deleteMany({ where: { electionId: id } });
    const inserted = await tx.eligibleVoter.createMany({
      data: mats.map((matNumber) => ({ electionId: id, matNumber })),
    });
    return inserted.count;
  });
  if (count === null) {
    return withCors(
      req,
      Response.json(
        {
          error: "The voter roster cannot be changed after the election has started.",
          code: "election_locked",
        },
        { status: 400 },
      ),
    );
  }

  cacheDel("app-data:");
  cacheDel(`dashboard:${id}:`);

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.voters.replace",
    entityType: "Election",
    entityId: id,
    summary: `Replaced eligible voter roster (${count} mats)`,
    after: { count, matColumn, invalidCount: invalid.length },
    ip: clientIp(req.headers),
  });

  return withCors(
    req,
    Response.json({
      ok: true,
      electionId: id,
      count,
      registeredVoters: count,
      matColumn,
      invalidCount: invalid.length,
      invalid: invalid.slice(0, 20),
      preview: previewRows.slice(0, PREVIEW_LIMIT),
    }),
  );
}
