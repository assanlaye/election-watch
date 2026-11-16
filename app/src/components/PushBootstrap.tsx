import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";

import { registerForPushNotifications } from "@/lib/push";
import { usePublicStore } from "@/store/publicStore";

/**
 * Registers Expo push only when permission is already granted
 * (soft prompt handles first-time enable). Deep-links announcement taps.
 */
export function PushBootstrap() {
  const router = useRouter();
  const handledResponse = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web") return;

    void (async () => {
      const { status } = await Notifications.getPermissionsAsync();
      if (status === "granted") {
        await registerForPushNotifications();
      }
    })();

    const goAnnouncements = () => {
      void usePublicStore.getState().refresh();
      router.push("/announcements");
    };

    const received = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = notification.request.content.data as { type?: string };
        if (data?.type === "announcement") {
          void usePublicStore.getState().refresh();
        }
      },
    );

    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as {
          type?: string;
        };
        if (data?.type === "announcement") {
          goAnnouncements();
        }
      },
    );

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (handledResponse.current || !response) return;
      handledResponse.current = true;
      const data = response.notification.request.content.data as {
        type?: string;
      };
      if (data?.type === "announcement") {
        goAnnouncements();
      }
    });

    return () => {
      received.remove();
      sub.remove();
    };
  }, [router]);

  return null;
}
