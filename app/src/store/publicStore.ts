import { create } from "zustand";

import { dummyUserAppData } from "@/data/dummy";
import type { UserAppData } from "@/data/types";

type PublicStore = {
  data: UserAppData;
  isLoading: boolean;
  refresh: () => void;
};

export const usePublicStore = create<PublicStore>((set) => ({
  data: dummyUserAppData,
  isLoading: false,
  refresh: () => {
    set({ data: dummyUserAppData, isLoading: false });
  },
}));
