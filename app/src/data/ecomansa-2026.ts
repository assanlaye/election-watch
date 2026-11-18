import type { UserAppData } from "@/data/types";

/** Empty ECOMANSA slate — fill from admin / API (SBPA candidates only). */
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
  partyCamps: [],
  recordedTotalVotes: 0,
  recordedInvalidVotes: 0,
  registeredVoters: 0,
  approvedStationVoteTotalsByName: {},
};
