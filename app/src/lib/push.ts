import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";

import { apiBaseUrl } from "@/lib/api";
import { getHomeUnit } from "@/lib/storage";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function projectId(): string | undefined {
  return (
    Constants.easConfig?.projectId ||
    (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
      ?.projectId
  );
}

export async function ensureAndroidAnnouncementChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("announcements", {
    name: "Announcements",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#d50000",
  });
}

export async function registerForPushNotifications(opts?: {
  homeUnit?: string | null;
  clerkUserId?: string | null;
}): Promise<string | null> {
  if (Platform.OS === "web") return null;
  if (!Device.isDevice) {
    console.warn("[push] Physical device required for push notifications");
    return null;
  }

  await ensureAndroidAnnouncementChannel();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") {
    console.warn("[push] Notification permission not granted");
    return null;
  }

  const eid = projectId();
  if (!eid) {
    console.warn("[push] Missing EAS projectId");
    return null;
  }

  const push = await Notifications.getExpoPushTokenAsync({ projectId: eid });
  const token = push.data;
  const homeUnit =
    opts?.homeUnit !== undefined ? opts.homeUnit : await getHomeUnit();

  try {
    await fetch(`${apiBaseUrl().replace(/\/$/, "")}/api/public/push-token`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        token,
        platform: Platform.OS,
        homeUnit: homeUnit || null,
        clerkUserId: opts?.clerkUserId ?? null,
      }),
    });
  } catch (err) {
    console.warn("[push] Failed to register token with backend:", err);
  }

  return token;
}

/** Re-register with an updated home association (e.g. after /vote picker). */
export async function syncPushHomeUnit(homeUnit: string) {
  if (Platform.OS === "web") return;
  await registerForPushNotifications({ homeUnit });
}
