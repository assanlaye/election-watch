import type { UserAppData } from "@/data/types";

/** Offline shell for ECOMANSA — Team Competences / Team Salvation only (never Alliance/Coalition). */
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
      id: "local-ecomansa-competences",
      name: "Team Competences",
      shortName: "COMPETENCES",
      motto: "ECOMANSA Team Competences",
      color: "#d50000",
      flagBearerName: "",
      isActive: true,
    },
    {
      id: "local-ecomansa-salvation",
      name: "Team Salvation",
      shortName: "SALVATION",
      motto: "ECOMANSA Team Salvation",
      color: "#6a1b9a",
      flagBearerName: "",
      isActive: true,
    },
  ],
  recordedTotalVotes: 0,
  recordedInvalidVotes: 0,
  registeredVoters: 0,
  approvedStationVoteTotalsByName: {},
};
