import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

import { STORAGE_KEYS } from "@/constants/storageKeys";

/** Enough history for every election a student can browse, without growing forever. */
const MAX_SEEN = 500;

type AnnouncementReadStore = {
  /** Account the seen list belongs to; null until its saved list has loaded. */
  accountId: string | null;
  seenIds: ReadonlySet<string>;
  load: (accountId: string) => Promise<void>;
  markSeen: (ids: string[]) => void;
};

const storageKey = (accountId: string) =>
  `${STORAGE_KEYS.announcementsSeen}:${accountId}`;

/** Most recent account asked for; a slower read for another one is dropped. */
let loadingAccount: string | null = null;

export const useAnnouncementReadStore = create<AnnouncementReadStore>(
  (set, get) => ({
    accountId: null,
    seenIds: new Set(),

    load: async (accountId) => {
      loadingAccount = accountId;
      if (get().accountId === accountId) return;
      set({ accountId: null, seenIds: new Set() });

      let ids: string[] = [];
      try {
        const raw = await AsyncStorage.getItem(storageKey(accountId));
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          ids = parsed.filter((id): id is string => typeof id === "string");
        }
      } catch {
        // Unreadable history only means older announcements count as new again.
      }
      if (loadingAccount !== accountId || get().accountId === accountId) return;
      set({ accountId, seenIds: new Set(ids) });
    },

    markSeen: (ids) => {
      const { accountId, seenIds } = get();
      if (!accountId) return;
      const added = ids.filter((id) => !seenIds.has(id));
      if (!added.length) return;

      const next = [...seenIds, ...added].slice(-MAX_SEEN);
      set({ seenIds: new Set(next) });
      void AsyncStorage.setItem(
        storageKey(accountId),
        JSON.stringify(next),
      ).catch(() => {
        // Still cleared for this session.
      });
    },
  }),
);
