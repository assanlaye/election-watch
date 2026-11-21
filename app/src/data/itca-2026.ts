import type { UserAppData } from "@/data/types";

/** Offline shell for ITCA — Team Dynamic / Innovation and Excellence only. */
export const itca2026Data: UserAppData = {
  electionId: "local-itca-2026",
  electionYear: "2026",
  electionType: "ITCA",
  status: "live",
  resultsPublishedAt: null,
  closesAt: null,
  votingOpen: false,
  candidates: [],
  positions: [],
  announcements: [],
  pollingStations: [],
  partyCamps: [
    {
      id: "local-itca-dynamic",
      name: "Team Dynamic",
      shortName: "DYNAMIC",
      motto: "ITCA Team Dynamic",
      color: "#d50000",
      flagBearerName: "",
      isActive: true,
    },
    {
      id: "local-itca-ie",
      name: "Innovation and Excellence",
      shortName: "Excellence",
      motto: "ITCA Innovation and Excellence",
      color: "#1565c0",
      flagBearerName: "",
      isActive: true,
    },
  ],
  recordedTotalVotes: 0,
  recordedInvalidVotes: 0,
  registeredVoters: 0,
  approvedStationVoteTotalsByName: {},
};
