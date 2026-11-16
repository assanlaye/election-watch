import { useEffect } from "react";
import { Platform } from "react-native";
import { useRouter } from "expo-router";

import { usePublicStore } from "@/store/publicStore";

/**
 * When the service worker receives / opens an announcement push,
 * refresh app-data so the Announcements list updates immediately.
 */
export function WebPushRefreshListener() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS !== "web" || typeof navigator === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        open?: boolean;
      } | null;
      if (data?.type !== "announcement-push") return;

      void usePublicStore.getState().refresh();
      if (data.open) {
        router.push("/announcements");
      }
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [router]);

  return null;
}
