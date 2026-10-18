import { prisma } from "./prisma.js";

export type PublicAppData = {
  candidates: Array<{
    id: string;
    name: string;
    position: string;
    department: string;
    faculty: string;
    party: string;
    independentColor?: string | null;
    photo: string | null;
    bannerImage?: string | null;
    manifesto: string;
    shortManifesto: string;
    manifestoPdfUrl?: string | null;
    manifestoPdfName?: string | null;
    achievements?: unknown;
    votes: number;
    year: string;
  }>;
  positions: string[];
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    date: string;
    type: "info" | "urgent" | "result";
    approvalStatus: "approved" | "pending" | "rejected";
    createdByRole?: string | null;
    createdByUsername?: string | null;
    approvedAt?: string | null;
    approvedBy?: string | null;
  }>;
  pollingStations: Array<{ id: string; name: string; location: string }>;
  partyCamps: Array<{
    id: string;
    name: string;
    shortName: string;
    motto: string;
    color: string;
    flagBearerName: string;
    logoUrl?: string | null;
    logoDataUrl?: string | null;
    isActive: boolean;
  }>;
  recordedTotalVotes: number;
  recordedInvalidVotes: number;
  registeredVoters: number;
  approvedStationVoteTotalsByName: Record<string, number>;
  electionYear?: string;
  status?: "live" | "final";
};

export async function getPublicAppData(
  year = "2026",
): Promise<PublicAppData> {
  const election = await prisma.election.findFirst({
    where: { year },
    include: {
      positions: { orderBy: { sortOrder: "asc" } },
      candidates: true,
      announcements: true,
      pollingStations: {
        include: { submission: true },
      },
      partyCamps: { where: { isActive: true } },
    },
  });

  if (!election) {
    return {
      candidates: [],
      positions: [],
      announcements: [],
      pollingStations: [],
      partyCamps: [],
      recordedTotalVotes: 0,
      recordedInvalidVotes: 0,
      registeredVoters: 0,
      approvedStationVoteTotalsByName: {},
      electionYear: year,
      status: "live",
    };
  }

  const announcements = election.announcements
    .filter(
      (a) =>
        a.approvalStatus === "approved" ||
        // treat missing legacy as approved — schema always has status
        false,
    )
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      date: a.date.toISOString(),
      type: a.type,
      approvalStatus: a.approvalStatus,
      createdByRole: a.createdByRole,
      createdByUsername: a.createdByUsername,
      approvedAt: a.approvedAt?.toISOString() ?? null,
      approvedBy: a.approvedBy,
    }));

  const approvedStationVoteTotalsByName: Record<string, number> = {};
  let registeredVoters = 0;
  let recordedTotalVotes = 0;
  let recordedInvalidVotes = 0;

  for (const station of election.pollingStations) {
    registeredVoters += Math.max(0, station.registeredVoters);
    if (station.submission?.approved) {
      approvedStationVoteTotalsByName[station.name] =
        (approvedStationVoteTotalsByName[station.name] || 0) +
        Math.max(0, station.recordedTotal);
      recordedTotalVotes += Math.max(0, station.recordedTotal);
      recordedInvalidVotes += Math.max(0, station.recordedInvalid);
    }
  }

  // If no approved station submissions yet, use candidate aggregates (post-approval rollup)
  const candidateVoteSum = election.candidates.reduce(
    (sum, c) => sum + Math.max(0, c.votes),
    0,
  );
  if (Object.keys(approvedStationVoteTotalsByName).length === 0) {
    recordedTotalVotes = candidateVoteSum;
  }

  const candidates = election.candidates.map((c) => ({
    id: c.id,
    name: c.name,
    position: c.position,
    department: c.department,
    faculty: c.faculty,
    party: c.party,
    independentColor: c.independentColor,
    photo: c.photoUrl,
    bannerImage: c.bannerImageUrl,
    manifesto: c.manifesto,
    shortManifesto: c.shortManifesto,
    manifestoPdfUrl: c.manifestoPdfUrl,
    manifestoPdfName: c.manifestoPdfName,
    achievements: c.achievementsJson,
    votes: c.votes,
    year: c.year,
  }));

  const partyCamps = election.partyCamps.map((p) => ({
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    motto: p.motto,
    color: p.color,
    flagBearerName: p.flagBearerName,
    logoUrl: p.logoUrl,
    logoDataUrl: p.logoDataUrl,
    isActive: p.isActive,
  }));

  const pollingStations = election.pollingStations.map((s) => ({
    id: s.id,
    name: s.name,
    location: s.location,
  }));

  return {
    candidates,
    positions: election.positions.map((p) => p.name),
    announcements,
    pollingStations,
    partyCamps,
    recordedTotalVotes,
    recordedInvalidVotes,
    registeredVoters,
    approvedStationVoteTotalsByName,
    electionYear: election.year,
    status: election.status === "closed" ? "final" : "live",
  };
}
