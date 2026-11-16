import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

import { requestNotificationPrompt } from "@/lib/notificationPromptBus";
import { ensureAndroidAnnouncementChannel } from "@/lib/push";

const TITLE = "Vote recorded";
const BODY =
  "Your ballot was submitted successfully. Thank you for voting.";

/**
 * Local confirmation after a successful cast.
 * If notifications are off, prompts the voter to enable them.
 */
export async function notifyVoteRecorded(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") {
        requestNotificationPrompt();
        return;
      }

      const reg =
        "serviceWorker" in navigator
          ? await navigator.serviceWorker.getRegistration("/push-sw.js")
          : undefined;

      if (reg) {
        await reg.showNotification(TITLE, {
          body: BODY,
          data: { type: "vote-recorded" },
          tag: "vote-recorded",
        });
        return;
      }

      // Fallback when no SW is registered yet.
      // eslint-disable-next-line no-new
      new Notification(TITLE, { body: BODY, tag: "vote-recorded" });
      return;
    }

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") {
      requestNotificationPrompt();
      return;
    }

    await ensureAndroidAnnouncementChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: TITLE,
        body: BODY,
        data: { type: "vote-recorded" },
        sound: "default",
      },
      trigger: null,
    });
  } catch (err) {
    console.warn("[push] vote-recorded notification failed:", err);
  }
}
