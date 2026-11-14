import type { UserAppData } from "@/data/types";

/** Empty ITCA slate — fill from admin / API. */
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
  partyCamps: [],
  recordedTotalVotes: 0,
  recordedInvalidVotes: 0,
  registeredVoters: 0,
  approvedStationVoteTotalsByName: {},
};
