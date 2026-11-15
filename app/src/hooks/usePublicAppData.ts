import { useCallback, useEffect } from "react";

import { usePublicStore } from "@/store/publicStore";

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

  /** True until we know which election to show (no UTGSU flash). */
  const awaitingElection =
    !hasResolvedDefaultYear || (!data.electionId && isLoading);

  return {
    data,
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
