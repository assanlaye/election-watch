import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";

import { registerForPushNotifications } from "@/lib/push";

/**
 * Registers Expo push token with the backend and deep-links
 * announcement taps to the in-app announcements screen.
 */
export function PushBootstrap() {
  const router = useRouter();
  const handledResponse = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web") return;

    void registerForPushNotifications();

    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as {
          type?: string;
        };
        if (data?.type === "announcement") {
          router.push("/announcements");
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
        router.push("/announcements");
      }
    });

    return () => {
      sub.remove();
    };
  }, [router]);

  return null;
}
