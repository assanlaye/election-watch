import { Hono } from "hono";
import { requireAuth, requireSuperadmin } from "../lib/auth.js";
import { prisma } from "../lib/prisma.js";

export const adminRoutes = new Hono();

adminRoutes.use("*", requireAuth);

adminRoutes.get("/me", async (c) => {
  const session = c.get("session");
  return c.json({
    role: session.role,
    username: session.username,
    officerId: session.officerId ?? null,
  });
});

adminRoutes.get("/dashboard", async (c) => {
  const election = await prisma.election.findFirst({
    where: { year: "2026" },
    orderBy: { createdAt: "desc" },
  });

  const pendingSubmissions = await prisma.stationVoteSubmission.count({
    where: { approved: false },
  });
  const pendingAnnouncements = await prisma.announcement.count({
    where: {
      approvalStatus: "pending",
      ...(election ? { electionId: election.id } : {}),
    },
  });
  const pendingOfficers = await prisma.pollingOfficer.count({
    where: { status: "pending" },
  });
  const candidateCount = election
    ? await prisma.candidate.count({ where: { electionId: election.id } })
    : 0;
  const stationCount = election
    ? await prisma.pollingStation.count({ where: { electionId: election.id } })
    : 0;

  return c.json({
    election: election
      ? {
          id: election.id,
          title: election.title,
          year: election.year,
          status: election.status,
          closesAt: election.closesAt?.toISOString() ?? null,
        }
      : null,
    pendingSubmissions,
    pendingAnnouncements,
    pendingOfficers,
    candidateCount,
    stationCount,
  });
});

adminRoutes.get("/audit", requireSuperadmin, async (c) => {
  const limit = Math.min(Number(c.req.query("limit") ?? 100), 500);
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return c.json({
    logs: logs.map((l) => ({
      id: l.id,
      electionId: l.electionId,
      actorRole: l.actorRole,
      actorName: l.actorName,
      action: l.action,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
    })),
  });
});

/** Phase 1 stubs — list endpoints return DB data; mutations return 501 */

adminRoutes.get("/candidates", async (c) => {
  const election = await prisma.election.findFirst({ where: { year: "2026" } });
  if (!election) return c.json({ candidates: [] });
  const candidates = await prisma.candidate.findMany({
    where: { electionId: election.id },
    orderBy: { name: "asc" },
  });
  return c.json({ candidates });
});

adminRoutes.post("/candidates", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);
adminRoutes.patch("/candidates/:id", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);
adminRoutes.delete("/candidates/:id", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);

adminRoutes.get("/camps", async (c) => {
  const election = await prisma.election.findFirst({ where: { year: "2026" } });
  if (!election) return c.json({ camps: [] });
  const camps = await prisma.partyCamp.findMany({
    where: { electionId: election.id },
    orderBy: { name: "asc" },
  });
  return c.json({ camps });
});

adminRoutes.post("/camps", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);
adminRoutes.patch("/camps/:id", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);
adminRoutes.delete("/camps/:id", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);

adminRoutes.get("/stations", async (c) => {
  const election = await prisma.election.findFirst({ where: { year: "2026" } });
  if (!election) return c.json({ stations: [] });
  const stations = await prisma.pollingStation.findMany({
    where: { electionId: election.id },
    orderBy: { name: "asc" },
  });
  return c.json({ stations });
});

adminRoutes.post("/stations", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);

adminRoutes.get("/officers", requireSuperadmin, async (c) => {
  const officers = await prisma.pollingOfficer.findMany({
    orderBy: { username: "asc" },
    select: {
      id: true,
      username: true,
      fullName: true,
      status: true,
      assignedStationId: true,
      createdAt: true,
    },
  });
  return c.json({ officers });
});

adminRoutes.post("/officers", requireSuperadmin, (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);

adminRoutes.get("/announcements", async (c) => {
  const session = c.get("session");
  const election = await prisma.election.findFirst({ where: { year: "2026" } });
  if (!election) return c.json({ announcements: [] });

  const announcements = await prisma.announcement.findMany({
    where: { electionId: election.id },
    orderBy: { date: "desc" },
  });

  // Officers see all for their drafts; same list for Phase 1
  void session;
  return c.json({ announcements });
});

adminRoutes.post("/announcements", (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);

adminRoutes.get("/vote-submissions", async (c) => {
  const session = c.get("session");
  const submissions = await prisma.stationVoteSubmission.findMany({
    include: {
      station: { select: { id: true, name: true, location: true } },
    },
    orderBy: { submittedAt: "desc" },
  });

  if (session.role === "polling_officer" && session.officerId) {
    const officer = await prisma.pollingOfficer.findUnique({
      where: { id: session.officerId },
    });
    const filtered = submissions.filter(
      (s) => s.stationId === officer?.assignedStationId,
    );
    return c.json({ submissions: filtered });
  }

  return c.json({ submissions });
});

adminRoutes.post("/vote-submissions/:stationId/approve", requireSuperadmin, (c) =>
  c.json({ error: "Not implemented — Phase 2" }, 501),
);
