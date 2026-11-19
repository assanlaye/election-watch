import type { UserAppData } from "@/data/types";

/** Offline shell for SoSHSA — Team Red / Team Blue only (never Alliance/Coalition). */
export const soshsa2026Data: UserAppData = {
  electionId: "local-soshsa-2026",
  electionYear: "2026",
  electionType: "SoSHSA",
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
      id: "local-soshsa-red",
      name: "Team Red",
      shortName: "RED",
      motto: "SoSHSA Team Red",
      color: "#d50000",
      flagBearerName: "",
      isActive: true,
    },
    {
      id: "local-soshsa-blue",
      name: "Team Blue",
      shortName: "BLUE",
      motto: "SoSHSA Team Blue",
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
