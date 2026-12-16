import type { UserAppData } from "@/data/types";

const DEFAULT_BASE = "http://localhost:4000";

function isStudentPwaHost(hostname: string) {
  return (
    hostname === "electionwatchapp.vercel.app" ||
    (hostname.endsWith(".vercel.app") &&
      hostname.startsWith("electionwatchapp-"))
  );
}

/**
 * API origin for fetch calls.
 * On the Vercel student PWA, use same-origin so vercel.json can proxy /api → Render
 * and avoid CORS blocks when Render's CORS_ORIGINS omits the PWA.
 */
export function apiBaseUrl() {
  if (typeof window !== "undefined" && isStudentPwaHost(window.location.hostname)) {
    return window.location.origin;
  }
  return (
    process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || DEFAULT_BASE
  );
}

function apiUrl(path: string, base = apiBaseUrl()) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, `${base}/`).toString();
}

export type PublicAppDataResponse = {
  data: UserAppData;
  source: "api";
  /** Weak/strong ETag from the API when present. */
  etag?: string | null;
  /** True when the server returned 304 Not Modified. */
  notModified?: boolean;
};

export type PublicElectionSummary = {
  id: string;
  title: string;
  year: string;
  type: string;
  status: string;
  closesAt: string | null;
  votingOpen: boolean;
};

/** Unions we probe when `/api/public/elections` is missing on an older deploy. */
const CATALOG_PROBE_UNIONS = ["UTGSU", "ITCA", "ECOMANSA", "SoSHSA"] as const;

async function discoverElectionsViaAppData(
  signal?: AbortSignal,
): Promise<PublicElectionSummary[]> {
  const found: PublicElectionSummary[] = [];
  await Promise.all(
    CATALOG_PROBE_UNIONS.map(async (type) => {
      try {
        const res = await fetchPublicAppData({ type, signal });
        const d = res.data;
        const year = d.electionYear != null ? String(d.electionYear) : "";
        const electionType =
          d.electionType != null
            ? String(d.electionType).trim().toUpperCase()
            : type;
        if (!year || !d.electionId) return;
        // Ignore cross-union fallbacks (e.g. UTGSU returned for empty ITCA).
        if (electionType !== type) return;
        found.push({
          id: d.electionId,
          title: electionType,
          year,
          type: electionType,
          status: d.votingOpen ? "open" : d.status === "live" ? "open" : "closed",
          closesAt: d.closesAt ?? null,
          votingOpen: Boolean(d.votingOpen),
        });
      } catch {
        // Union has no public election yet.
      }
    }),
  );
  return found;
}

/**
 * Open + closed races for Home union/year filters (draft stays admin-only).
 * Falls back to probing app-data per union when the catalog route is 404
 * (older Render deploys).
 */
export async function fetchPublicElections(signal?: AbortSignal) {
  const url = apiUrl("/api/public/elections");
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal,
    });
    if (res.ok) {
      return (await res.json()) as { elections: PublicElectionSummary[] };
    }
  } catch {
    // fall through to probe
  }

  const elections = await discoverElectionsViaAppData(signal);
  return { elections };
}

export async function fetchPublicAppData(params?: {
  year?: string;
  type?: string;
  electionId?: string;
  /** Skip the short server cache so a vote just cast is included. */
  fresh?: boolean;
  /** Conditional request — when the tallies are unchanged the API may return 304. */
  ifNoneMatch?: string | null;
  signal?: AbortSignal;
}): Promise<PublicAppDataResponse> {
  const url = new URL(apiUrl("/api/public/app-data"));
  if (params?.year) url.searchParams.set("year", params.year);
  if (params?.type) url.searchParams.set("type", params.type);
  if (params?.electionId) url.searchParams.set("electionId", params.electionId);
  if (params?.fresh) url.searchParams.set("fresh", "1");

  const headers: Record<string, string> = { Accept: "application/json" };
  if (params?.ifNoneMatch && !params?.fresh) {
    headers["If-None-Match"] = params.ifNoneMatch;
  }

  const res = await fetch(url.toString(), {
    method: "GET",
    headers,
    signal: params?.signal,
  });

  if (res.status === 304) {
    return {
      data: {} as UserAppData,
      source: "api",
      etag: params?.ifNoneMatch ?? null,
      notModified: true,
    };
  }

  if (!res.ok) {
    throw new Error(`Public app-data failed (${res.status})`);
  }

  const json = (await res.json()) as PublicAppDataResponse;
  return {
    ...json,
    etag: res.headers.get("etag"),
    notModified: false,
  };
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

/** Full manifesto text (kept off bulk app-data for payload size). */
export async function fetchCandidateManifesto(candidateId: string) {
  const res = await fetch(
    apiUrl(`/api/public/candidates/${encodeURIComponent(candidateId)}/manifesto`),
    {
      method: "GET",
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) {
    throw new Error(`Candidate manifesto failed (${res.status})`);
  }
  return (await res.json()) as {
    id: string;
    name: string;
    manifesto: string;
    shortManifesto: string;
  };
}

export async function fetchEligibleElections(homeUnit: string) {
  const url = new URL(apiUrl("/api/public/eligible-elections"));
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
  matNumber?: string;
  selections: Record<string, string>;
  /** Clerk session token — required for roster-gated elections. */
  accessToken?: string | null;
};

export type VoterEligibility = {
  electionId: string;
  required: boolean;
  registered: boolean;
  error?: string;
  message?: string;
};

export async function fetchVoterEligibility(params: {
  electionId: string;
  accessToken: string;
  matNumber?: string;
}): Promise<VoterEligibility> {
  const url = new URL(apiUrl("/api/public/voter-eligibility"));
  url.searchParams.set("electionId", params.electionId);
  if (params.matNumber) url.searchParams.set("matNumber", params.matNumber);

  const headers: Record<string, string> = { Accept: "application/json" };
  if (params.accessToken) {
    headers.Authorization = `Bearer ${params.accessToken}`;
  }
  const res = await fetch(url.toString(), {
    method: "GET",
    headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      typeof data?.message === "string"
        ? data.message
        : typeof data?.error === "string"
          ? data.error
          : `Eligibility check failed (${res.status})`;
    throw new Error(message);
  }
  return data as VoterEligibility;
}

/** Count a new Clerk signup toward registeredVoters for the home-unit election. */
export async function recordAppSignup(params: {
  accessToken: string;
  homeUnit?: string | null;
}) {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${params.accessToken}`,
  };
  const res = await fetch(apiUrl("/api/public/app-signup"), {
    method: "POST",
    headers,
    body: JSON.stringify({
      homeUnit: params.homeUnit?.trim() || undefined,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      typeof data?.error === "string"
        ? data.error
        : `App signup failed (${res.status})`;
    throw new Error(message);
  }
  return data as {
    ok: true;
    counted: number;
    homeUnit: string | null;
    elections: string[];
    reason?: string;
  };
}

/**
 * Wait for a Clerk session token, then count the account toward registeredVoters.
 * Retries briefly — right after OTP the first getToken() often returns null.
 */
export async function recordAppSignupWithTokenRetry(params: {
  getToken: () => Promise<string | null>;
  homeUnit?: string | null;
  attempts?: number;
}) {
  const attempts = params.attempts ?? 8;
  let token: string | null = null;
  for (let i = 0; i < attempts && !token; i++) {
    token = await params.getToken();
    if (!token) await new Promise((r) => setTimeout(r, 300));
  }
  if (!token) {
    throw new Error("No session token for app signup count");
  }
  return recordAppSignup({
    accessToken: token,
    homeUnit: params.homeUnit,
  });
}

export async function castBallot(payload: CastBallotPayload) {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (payload.accessToken) {
    headers.Authorization = `Bearer ${payload.accessToken}`;
  }

  const { accessToken: _token, ...body } = payload;
  const res = await fetch(apiUrl("/api/voter/ballots"), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      typeof data?.message === "string"
        ? data.message
        : typeof data?.error === "string"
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

/** Read-only: return this voter's cast selections (never invents votes). */
export async function fetchMyBallot(params: {
  electionId: string;
  voterKey: string;
  matNumber?: string;
  accessToken?: string | null;
}) {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (params.accessToken) {
    headers.Authorization = `Bearer ${params.accessToken}`;
  }
  const qs = new URLSearchParams({
    electionId: params.electionId,
    voterKey: params.voterKey,
  });
  if (params.matNumber) qs.set("matNumber", params.matNumber);
  const res = await fetch(apiUrl(`/api/voter/ballots?${qs}`), { headers });
  const data = await res.json().catch(() => null);
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const message =
      typeof data?.error === "string"
        ? data.error
        : `Could not load ballot (${res.status})`;
    throw new Error(message);
  }
  return data as {
    ok: true;
    ballotId: string;
    electionId: string;
    castAt: string;
    selections: Record<string, string>;
  };
}
