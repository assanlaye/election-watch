import { useCallback } from "react";

import { usePublicStore } from "@/store/publicStore";

export function usePublicAppData() {
  const data = usePublicStore((state) => state.data);
  const isLoading = usePublicStore((state) => state.isLoading);
  const selectedYear = usePublicStore((state) => state.selectedYear);
  const setSelectedYear = usePublicStore((state) => state.setSelectedYear);
  const refreshStore = usePublicStore((state) => state.refresh);

  const refresh = useCallback(async () => {
    refreshStore();
  }, [refreshStore]);

  return {
    data,
    isLoading,
    selectedYear,
    setSelectedYear,
    source: "dummy" as const,
    refresh,
  };
}
