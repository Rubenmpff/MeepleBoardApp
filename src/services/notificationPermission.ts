/**
 * NOT01: the notification permission is asked where it helps — after sending or accepting a friend request, after
 * inviting people to a session — never when the app opens. One short explanation first; once a person answers (or the
 * system already decided) it is not asked again in this run. Not in Expo Go (no remote notifications there).
 */
import { Alert } from "react-native";
import Constants from "expo-constants";
import i18n from "i18next";

let askedThisRun = false;

export async function askForNotificationsInContext(context: "friends" | "sessions"): Promise<void> {
  if (askedThisRun || Constants.appOwnership === "expo") return;
  try {
    const service = await import("./notificationService");
    if (await service.pushPermissionStatus() !== "undetermined") return;
    askedThisRun = true;
    Alert.alert(i18n.t(`settings:notifications.ask.${context}.title`), i18n.t(`settings:notifications.ask.${context}.message`), [
      { text: i18n.t("settings:notifications.ask.notNow"), style: "cancel" },
      { text: i18n.t("settings:notifications.ask.allow"), onPress: () => { void service.enablePushNotifications(); } },
    ]);
  } catch { /* notifications are optional */ }
}
