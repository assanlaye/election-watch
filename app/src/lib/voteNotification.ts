import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

import { requestNotificationPrompt } from "@/lib/notificationPromptBus";
import { ensureAndroidAnnouncementChannel } from "@/lib/push";

const TITLE = "Vote recorded";
const BODY =
  "Your ballot was submitted successfully. Thank you for voting.";

/** A vote was recorded while notifications were off; send it once they are on. */
let awaitingPermission = false;

/** Send the held confirmation after the voter enables notifications. */
export async function sendHeldVoteNotification(): Promise<void> {
  if (!awaitingPermission) return;
  const granted =
    Platform.OS === "web"
      ? typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      : (await Notifications.getPermissionsAsync()).status === "granted";
  if (granted) await notifyVoteRecorded();
}

/** The voter declined, so a later opt-in must not send an old confirmation. */
export function dropHeldVoteNotification() {
  awaitingPermission = false;
}

/**
 * Local confirmation after a successful cast.
 * If notifications are off, asks the voter to enable them and holds the
 * confirmation until they do.
 */
export async function notifyVoteRecorded(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") {
        awaitingPermission = true;
        requestNotificationPrompt();
        return;
      }
      awaitingPermission = false;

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
      awaitingPermission = true;
      requestNotificationPrompt();
      return;
    }
    awaitingPermission = false;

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
