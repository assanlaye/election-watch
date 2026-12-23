import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { fetchVoterEligibility } from "@/lib/api";

type EligibilityResult =
  | { status: "eligible" }
  | { status: "denied"; message: string }
  | { status: "unavailable" };

type EligibilityState = EligibilityResult | { status: "idle" | "checking" };

const ELIGIBILITY_CACHE_MS = 5 * 60 * 1000;
const eligibilityCache = new Map<
  string,
  { at: number; result: EligibilityResult }
>();

function eligibilityCacheKey(voterId: string, electionId: string) {
  return `${voterId}:${electionId}`;
}

function readEligibilityCache(
  voterId: string | null | undefined,
  electionId: string | null | undefined,
): EligibilityResult | null {
  if (!voterId || !electionId) return null;
  const hit = eligibilityCache.get(eligibilityCacheKey(voterId, electionId));
  if (!hit) return null;
  if (Date.now() - hit.at > ELIGIBILITY_CACHE_MS) {
    eligibilityCache.delete(eligibilityCacheKey(voterId, electionId));
    return null;
  }
  return hit.result;
}

function writeEligibilityCache(
  voterId: string,
  electionId: string,
  result: EligibilityResult,
) {
  if (result.status === "unavailable") return;
  eligibilityCache.set(eligibilityCacheKey(voterId, electionId), {
    at: Date.now(),
    result,
  });
}

function cachedHookResult(
  voterId: string | null | undefined,
  electionId: string | null | undefined,
  attempt: number,
) {
  if (attempt !== 0) return null;
  const cached = readEligibilityCache(voterId, electionId);
  if (!cached || !voterId || !electionId) return null;
  return {
    key: JSON.stringify([voterId, electionId, attempt]),
    eligibility: cached,
  };
}

export function useVoterEligibility({
  electionId,
  voterId,
  enabled,
  getToken,
}: {
  electionId: string | null | undefined;
  voterId: string | null | undefined;
  enabled: boolean;
  getToken: () => Promise<string | null>;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    eligibility: EligibilityResult;
  } | null>(() =>
    enabled ? cachedHookResult(voterId, electionId, 0) : null,
  );
  const key = enabled && voterId && electionId
    ? JSON.stringify([voterId, electionId, attempt])
    : null;

  const readEligibility = useEffectEvent(
    async (id: string, signal: AbortSignal): Promise<EligibilityResult> => {
      const token = await getToken();
      if (!token) return { status: "unavailable" };

      const eligibility = await fetchVoterEligibility({
        electionId: id,
        accessToken: token,
        signal,
      });
      return eligibility.registered
        ? { status: "eligible" }
        : {
            status: "denied",
            message: eligibility.message ||
              "Your matriculation number is not on the voter roster for this election.",
          };
    },
  );

  useEffect(() => {
    if (!key || !electionId || !voterId) return;

    const cached = attempt === 0 ? readEligibilityCache(voterId, electionId) : null;
    if (cached) {
      setResult({ key, eligibility: cached });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      if (!cached) {
        setResult({ key, eligibility: { status: "unavailable" } });
      }
      controller.abort();
    }, 15_000);
    const finish = (eligibility: EligibilityResult) => {
      clearTimeout(timeout);
      if (controller.signal.aborted) return;
      writeEligibilityCache(voterId, electionId, eligibility);
      setResult({ key, eligibility });
    };
    void readEligibility(electionId, controller.signal).then(
      finish,
      () => {
        if (cached) {
          clearTimeout(timeout);
          return;
        }
        finish({ status: "unavailable" });
      },
    );
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt, electionId, key, voterId]);

  const retry = useCallback(() => {
    if (voterId && electionId) {
      eligibilityCache.delete(eligibilityCacheKey(voterId, electionId));
    }
    setAttempt((current) => current + 1);
  }, [electionId, voterId]);

  const cached = enabled ? readEligibilityCache(voterId, electionId) : null;
  const eligibility: EligibilityState = !key
    ? { status: "idle" }
    : result?.key === key
      ? result.eligibility
      : cached
        ? cached
        : { status: "checking" };

  return { eligibility, retry };
}
