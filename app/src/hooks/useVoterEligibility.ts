import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { fetchVoterEligibility } from "@/lib/api";

type EligibilityResult =
  | { status: "eligible" }
  | { status: "denied"; message: string }
  | { status: "unavailable" };

type EligibilityState = EligibilityResult | { status: "idle" | "checking" };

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
  } | null>(null);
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
    if (!key || !electionId) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setResult({ key, eligibility: { status: "unavailable" } });
      controller.abort();
    }, 15_000);
    const finish = (eligibility: EligibilityResult) => {
      clearTimeout(timeout);
      if (!controller.signal.aborted) setResult({ key, eligibility });
    };
    void readEligibility(electionId, controller.signal).then(
      finish,
      () => finish({ status: "unavailable" }),
    );
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [electionId, key]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  const eligibility: EligibilityState = !key
    ? { status: "idle" }
    : result?.key === key
      ? result.eligibility
      : { status: "checking" };

  return { eligibility, retry };
}
