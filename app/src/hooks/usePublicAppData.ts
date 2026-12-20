import { useCallback, useEffect, useMemo } from "react";

import type { UserAppData } from "@/data/types";
import {
  filterCampsForUnion,
  filterCandidatesForUnion,
} from "@/lib/electionIsolation";
import { usePublicStore } from "@/store/publicStore";

function emptyFor(union: string, year: string): UserAppData {
  return {
    electionId: "",
    electionYear: year,
    electionType: union,
    status: "live",
    resultsPublishedAt: null,
    closesAt: null,
    votingOpen: false,
    candidates: [],
    positions: [],
    announcements: [],
    partyCamps: [],
    pollingStations: [],
    recordedTotalVotes: 0,
    recordedInvalidVotes: 0,
    registeredVoters: 0,
    approvedStationVoteTotalsByName: {},
  };
}

export function usePublicAppData() {
  const data = usePublicStore((state) => state.data);
  const isLoading = usePublicStore((state) => state.isLoading);
  const selectedYear = usePublicStore((state) => state.selectedYear);
  const selectedUnion = usePublicStore((state) => state.selectedUnion);
  const setSelectedYear = usePublicStore((state) => state.setSelectedYear);
  const setSelectedUnion = usePublicStore((state) => state.setSelectedUnion);
  const source = usePublicStore((state) => state.source);
  const cachedAt = usePublicStore((state) => state.cachedAt);
  const error = usePublicStore((state) => state.error);
  const hasResolvedDefaultYear = usePublicStore(
    (state) => state.hasResolvedDefaultYear,
  );
  const hasBootstrapped = usePublicStore((state) => state.hasBootstrapped);
  const bootstrap = usePublicStore((state) => state.bootstrap);
  const refreshStore = usePublicStore((state) => state.refresh);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const refresh = useCallback(async () => {
    await refreshStore();
  }, [refreshStore]);

  // Never surface another union's slate under the selected association.
  // Missing electionType is a reject — blank used to leak UTGSU Alliance/Coalition.
  const scopedData = useMemo(() => {
    const want = selectedUnion.trim().toUpperCase();
    if (!want) return data;
    const got = String(data.electionType || "").trim().toUpperCase();
    if (!got || got !== want) {
      return emptyFor(selectedUnion, selectedYear);
    }
    return {
      ...data,
      partyCamps: filterCampsForUnion(want, data.partyCamps ?? []),
      candidates: filterCandidatesForUnion(want, data.candidates ?? []),
    };
  }, [data, selectedUnion, selectedYear]);

  /** True until we know which election to show (no UTGSU flash). */
  const awaitingElection =
    !hasResolvedDefaultYear ||
    !selectedYear ||
    (!scopedData.electionId && isLoading);

  return {
    data: scopedData,
    isLoading,
    awaitingElection,
    hasBootstrapped,
    selectedYear,
    selectedUnion,
    setSelectedYear,
    setSelectedUnion,
    source,
    cachedAt,
    error,
    refresh,
  };
}

export type PublicAppDataHook = ReturnType<typeof usePublicAppData>;
