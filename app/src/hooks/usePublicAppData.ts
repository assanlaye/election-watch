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
  const refreshStore = usePublicStore((state) => state.refresh);

  useEffect(() => {
    void refreshStore();
  }, [refreshStore]);

  const refresh = useCallback(async () => {
    await refreshStore();
  }, [refreshStore]);

  return {
    data,
    isLoading,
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
