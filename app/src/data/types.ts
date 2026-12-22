export interface CandidateAchievement {
  year: string;
  title: string;
  description: string;
  tag?: string;
}

export interface Candidate {
  id: string;
  name: string;
  position: string;
  department: string;
  faculty: string;
  party: string;
  /** "Male" | "Female" when provided by the API. */
  gender?: string;
  independentColor?: string;
  /** Local require id/object (native/web) or remote URL string. */
  photo: string | number | { uri?: string };
  bannerImage?: string;
  manifesto: string;
  manifestoPdfDataUrl?: string;
  manifestoPdfName?: string;
  shortManifesto: string;
  achievements?: CandidateAchievement[];
  votes: number;
  /** Votes from each home association / polling station (UTGSU faculty filter). */
  votesByStation?: Record<string, number>;
  year: string;
  /** Sole candidate for the seat — shown on Candidates/Results, not on the ballot. */
  unopposed?: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  date: string;
  type: "info" | "urgent" | "result";
  approvalStatus?: "approved" | "pending" | "rejected";
  createdByRole?: "superadmin" | "polling_officer";
  createdByUsername?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export type PartyCamp = {
  id: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  logoDataUrl?: string;
  isActive: boolean;
};

export type PollingStation = {
  id: string;
  name: string;
  location: string;
};

export type ResultsVisibility = "withheld" | "live" | "unofficial" | "official";

export type LiveVoteTotals = {
  ballotCount: number;
  votesByCandidate: Record<string, number>;
  votesByCandidateByStation: Record<string, Record<string, number>>;
  totalsByStationName: Record<string, number>;
};

export type UserAppData = {
  candidates: Candidate[];
  positions: string[];
  announcements: Announcement[];
  pollingStations: PollingStation[];
  partyCamps: PartyCamp[];
  recordedTotalVotes: number;
  recordedInvalidVotes: number;
  registeredVoters: number;
  approvedStationVoteTotalsByName: Record<string, number>;
  /** stationName → candidateId → votes (UTGSU campus filter). */
  votesByCandidateByStation?: Record<string, Record<string, number>>;
  /** Calendar election year this snapshot belongs to (e.g. "2025"). */
  electionYear?: string;
  /** Organization / union code (UTGSU, ITCA, …). */
  electionType?: string;
  /** Election lifecycle label. Use votingOpen for ballot availability. */
  status?: "live" | "final";
  electionId?: string;
  resultsPublishedAt?: string | null;
  resultsVisibility?: ResultsVisibility;
  officialResultsScope?: { publishedStations: number; totalStations: number };
  /** When online voting ends (ISO). */
  closesAt?: string | null;
  /** Whether students can cast ballots right now. */
  votingOpen?: boolean;
};

export const ELECTION_TITLE = "UTGSU";
export const ELECTION_YEAR = "2026";

/** Demo close time for the live overview countdown (ISO). */
export const ELECTION_CLOSES_AT = "2026-10-20T18:00:00.000Z";

export const POSITIONS = [
  "President",
  "Vice President",
  "Secretary General",
  "Project Director",
  "Finance Minister",
  "Information & Communications Minister",
  "Education & Research Minister",
  "Welfare & Culture Minister",
  "Technical & Logistics Minister",
  "Agriculture & Environment Minister",
  "Gender & Health Minister",
  "Sports Minister",
  "Auditor General",
] as const;
