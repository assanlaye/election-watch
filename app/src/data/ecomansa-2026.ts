import type { UserAppData } from "@/data/types";

/** Offline shell for ECOMANSA — Team Red / Team Blue only (never Alliance/Coalition). */
export const ecomansa2026Data: UserAppData = {
  electionId: "local-ecomansa-2026",
  electionYear: "2026",
  electionType: "ECOMANSA",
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
      id: "local-ecomansa-red",
      name: "Team Red",
      shortName: "RED",
      motto: "ECOMANSA Team Red",
      color: "#d50000",
      flagBearerName: "",
      isActive: true,
    },
    {
      id: "local-ecomansa-blue",
      name: "Team Blue",
      shortName: "BLUE",
      motto: "ECOMANSA Team Blue",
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
