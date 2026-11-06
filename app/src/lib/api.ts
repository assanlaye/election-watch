import type { UserAppData } from "@/data/types";

const DEFAULT_BASE = "http://localhost:4000";

export function apiBaseUrl() {
  return (
    process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || DEFAULT_BASE
  );
}

export type PublicAppDataResponse = {
  data: UserAppData;
  source: "api";
};

export async function fetchPublicAppData(params?: {
  year?: string;
  type?: string;
  electionId?: string;
  signal?: AbortSignal;
}): Promise<PublicAppDataResponse> {
  const url = new URL(`${apiBaseUrl()}/api/public/app-data`);
  if (params?.year) url.searchParams.set("year", params.year);
  if (params?.type) url.searchParams.set("type", params.type);
  if (params?.electionId) url.searchParams.set("electionId", params.electionId);

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: params?.signal,
  });

  if (!res.ok) {
    throw new Error(`Public app-data failed (${res.status})`);
  }

  return (await res.json()) as PublicAppDataResponse;
}

export type EligibleElection = {
  id: string;
  title: string;
  year: string;
  type: string;
  status: string;
  closesAt: string | null;
  votingOpen: boolean;
};

export async function fetchEligibleElections(homeUnit: string) {
  const url = new URL(`${apiBaseUrl()}/api/public/eligible-elections`);
  url.searchParams.set("homeUnit", homeUnit);
  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Eligible elections failed (${res.status})`);
  }
  return (await res.json()) as {
    homeUnit: string | null;
    elections: EligibleElection[];
  };
}

export type CastBallotPayload = {
  electionId?: string;
  year?: string;
  stationId?: string;
  stationName?: string;
  homeUnit?: string;
  voterKey: string;
  selections: Record<string, string>;
};

export async function castBallot(payload: CastBallotPayload) {
  const res = await fetch(`${apiBaseUrl()}/api/voter/ballots`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      typeof data?.error === "string"
        ? data.error
        : `Ballot submit failed (${res.status})`;
    throw new Error(message);
  }
  return data as {
    ok: true;
    ballotId: string;
    electionId: string;
    stationId: string;
    castAt: string;
  };
}
