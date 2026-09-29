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
  year: string;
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
  stationId?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export type PollingStation = {
  id: string;
  name: string;
  location: string;
};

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
};

export const ELECTION_TITLE = "UTGSU";
export const ELECTION_YEAR = "2026";

export const POSITIONS = [
  "President",
  "Vice President",
  "Secretary General",
  "Finance Minister",
  "Information & Communications Minister",
  "Education & Research Minister",
  "Welfare & Culture Minister",
  "Technical & Logistic Minister",
  "Agriculture & Environment Minister",
  "Gender & Health Minister",
  "Sports Minister",
  "Auditor General",
  "Justice Minister",
] as const;
