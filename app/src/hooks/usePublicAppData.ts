import { useCallback } from "react";

import { usePublicStore } from "@/store/publicStore";

export function usePublicAppData() {
  const data = usePublicStore((state) => state.data);
  const isLoading = usePublicStore((state) => state.isLoading);
  const refreshStore = usePublicStore((state) => state.refresh);

  const refresh = useCallback(async () => {
    refreshStore();
  }, [refreshStore]);

  return {
    data,
    isLoading,
    source: "dummy" as const,
    refresh,
  };
}
