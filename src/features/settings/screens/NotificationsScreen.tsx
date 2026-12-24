/**
 * NOT01: which kinds of notification this account receives (kept on the server) and whether this phone may show them.
 */
import { useEffect, useState } from "react";
import { Alert, Linking, ScrollView } from "react-native";
import Constants from "expo-constants";
import { useTranslation } from "react-i18next";
import ScreenLayout from "@/src/ui/ScreenLayout";
import { List, Note, Row, Section, SwitchRow } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { getCurrentUser, NotificationPreferences, updateNotificationPreferences } from "@/src/features/users/services/userService";

export default function NotificationsScreen() {
  useThemeScheme();
  const { t } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");
  const [notify, setNotify] = useState<NotificationPreferences | null>(null);
  const [permission, setPermission] = useState<"granted" | "denied" | "undetermined" | "unavailable" | null>(null);
  useEffect(() => {
    let active = true;
    getCurrentUser().then(me => { if (active) setNotify({ invitations: me.notifyInvitations ?? true, friendRequests: me.notifyFriendRequests ?? true, matchActivity: me.notifyMatchActivity ?? true }); })
      .catch(() => { if (active) setNotify(null); });
    if (Constants.appOwnership === "expo") setPermission("unavailable");
    else import("@/src/services/notificationService").then(s => s.pushPermissionStatus()).then(st => { if (active) setPermission(st); }).catch(() => { if (active) setPermission("unavailable"); });
    return () => { active = false; };
  }, []);

  async function change(key: keyof NotificationPreferences, enabled: boolean) {
    if (!notify) return;
    const previous = notify;
    setNotify({ ...notify, [key]: enabled });
    try { await updateNotificationPreferences({ [key]: enabled }); }
    catch { setNotify(previous); Alert.alert(tCommon("error"), t("notifications.changeError")); }
  }
  async function askPhone() {
    if (permission === "denied") { void Linking.openSettings(); return; }
    if (permission !== "undetermined") return;
    const service = await import("@/src/services/notificationService");
    setPermission(await service.enablePushNotifications());
  }

  const actionable = permission === "undetermined" || permission === "denied";
  return <ScreenLayout title={t("notifications.title")}>
    <ScrollView contentContainerStyle={styles.content}>
      <Section>
        <List><Row first title={t("notifications.phone")} value={permission ? t(`notifications.permission.${permission}`) : undefined} end={actionable ? "chevron" : "none"} onPress={actionable ? askPhone : undefined} /></List>
        {/* E8-16: the switches below keep the choice, but nothing arrives while the phone blocks notifications. */}
        {permission === "denied" && <Note>{t("notifications.deniedNote")}</Note>}
      </Section>
      <Section title={t("notifications.kindsTitle")}>
        <List>{(["invitations", "friendRequests", "matchActivity"] as const).map((key, i) => <SwitchRow key={key} first={i === 0} title={t(`notifications.kinds.${key}`)} subtitle={t(`notifications.kinds.${key}Hint`)}
          value={notify?.[key] ?? true} disabled={!notify} onChange={enabled => change(key, enabled)} />)}</List>
        <Note>{t("notifications.always")}</Note>
      </Section>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({ content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg } }));
