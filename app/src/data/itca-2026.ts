import type { UserAppData } from "@/data/types";

/** Offline shell for ITCA — Team Red / Team Blue only (never Alliance/Coalition). */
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
      id: "local-itca-red",
      name: "Team Red",
      shortName: "RED",
      motto: "ITCA Team Red",
      color: "#d50000",
      flagBearerName: "",
      isActive: true,
    },
    {
      id: "local-itca-blue",
      name: "Team Blue",
      shortName: "BLUE",
      motto: "ITCA Team Blue",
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
