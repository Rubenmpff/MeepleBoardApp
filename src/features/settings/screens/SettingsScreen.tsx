import {
  useEffect,
  useState,
} from "react";
import { Alert, Linking, ScrollView, View } from "react-native";
import Constants from "expo-constants";
import { Text } from "@/src/ui/Text";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import ScreenLayout from "@/src/ui/ScreenLayout";
import { List, Note, Row, Section, SwitchRow } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { authService } from "@/src/features/auth/services/authService";
import {
  AppLanguage,
  changeAppLanguage,
  getStoredLanguage,
} from "@/src/i18n";
import { getCurrentUser, NotificationPreferences, updateDurationSharing, updateLibraryPrivacy, updateNotificationPreferences } from "@/src/features/users/services/userService";
import { LibraryPrivacy } from "@/src/features/users/types/User";
import { forgetAccountMemory } from "@/src/shared/hooks/useAccountMemory";


type LanguageOption = {
  value: AppLanguage;
  translationKey:
  | "language.system"
  | "language.portuguese"
  | "language.english";
};

const PRIVACY_OPTIONS: { value: LibraryPrivacy; label: string; description: string }[] = [
  { value: LibraryPrivacy.Private, label: "privacy.private", description: "privacy.privateDescription" },
  { value: LibraryPrivacy.FriendsOnly, label: "privacy.friends", description: "privacy.friendsDescription" },
  { value: LibraryPrivacy.Public, label: "privacy.public", description: "privacy.publicDescription" },
];

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    value: "system",
    translationKey: "language.system",
  },
  {
    value: "pt",
    translationKey: "language.portuguese",
  },
  {
    value: "en",
    translationKey: "language.english",
  },
];

export default function SettingsScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");

  const [selectedLanguage, setSelectedLanguage] =
    useState<AppLanguage>("system");

  const [isChangingLanguage, setIsChangingLanguage] =
    useState(false);

  const [libraryPrivacy, setLibraryPrivacy] =
    useState<LibraryPrivacy | null>(null);

  const [isChangingPrivacy, setIsChangingPrivacy] =
    useState(false);

  // Contribution to community duration statistics: off by default, changed only by this account.
  const [sharesDurations, setSharesDurations] = useState<boolean | null>(null);
  const [isChangingSharing, setIsChangingSharing] = useState(false);
  // NOT01: which kinds of notification (server) and whether this phone may show them (system).
  const [notify, setNotify] = useState<NotificationPreferences | null>(null);
  const [permission, setPermission] = useState<"granted" | "denied" | "undetermined" | "unavailable" | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadPreference() {
      const preference = await getStoredLanguage();

      if (isMounted) {
        setSelectedLanguage(preference);
      }
    }

    async function loadPrivacy() {
      try {
        const me = await getCurrentUser();
        if (isMounted) {
          setLibraryPrivacy(me.libraryPrivacy ?? LibraryPrivacy.Public);
          setSharesDurations(me.contributesDurationStats ?? false);
          setNotify({ invitations: me.notifyInvitations ?? true, friendRequests: me.notifyFriendRequests ?? true, matchActivity: me.notifyMatchActivity ?? true });
        }
      } catch (error) {
        console.error("Erro ao carregar a privacidade da coleção:", error);
      }
    }

    void loadPreference();
    void loadPrivacy();
    if (Constants.appOwnership === "expo") setPermission("unavailable");
    else import("@/src/services/notificationService").then(service => service.pushPermissionStatus()).then(status => { if (isMounted) setPermission(status); }).catch(() => { if (isMounted) setPermission("unavailable"); });

    return () => {
      isMounted = false;
    };
  }, []);

  async function handlePrivacyChange(privacy: LibraryPrivacy) {
    if (isChangingPrivacy || privacy === libraryPrivacy) return;

    const previous = libraryPrivacy;
    setLibraryPrivacy(privacy);
    setIsChangingPrivacy(true);

    try {
      await updateLibraryPrivacy(privacy);
    } catch (error) {
      console.error("Erro ao alterar a privacidade da coleção:", error);
      setLibraryPrivacy(previous ?? null);
      Alert.alert(tCommon("error"), t("privacy.changeError"));
    } finally {
      setIsChangingPrivacy(false);
    }
  }

  async function handleSharingChange(enabled: boolean) {
    if (isChangingSharing || sharesDurations === null || enabled === sharesDurations) return;
    setSharesDurations(enabled);
    setIsChangingSharing(true);
    try {
      await updateDurationSharing(enabled);
    } catch (error) {
      console.error("Erro ao alterar a contribuição para as durações:", error);
      setSharesDurations(!enabled);
      Alert.alert(tCommon("error"), t("durationSharing.changeError"));
    } finally {
      setIsChangingSharing(false);
    }
  }

  async function handleNotifyChange(key: keyof NotificationPreferences, enabled: boolean) {
    if (!notify) return;
    const previous = notify;
    setNotify({ ...notify, [key]: enabled });
    try { await updateNotificationPreferences({ [key]: enabled }); }
    catch { setNotify(previous); Alert.alert(tCommon("error"), t("notifications.changeError")); }
  }

  async function handlePermission() {
    if (permission === "denied") { void Linking.openSettings(); return; }
    if (permission !== "undetermined") return;
    const service = await import("@/src/services/notificationService");
    setPermission(await service.enablePushNotifications());
  }

  async function handleLanguageChange(
    language: AppLanguage
  ) {
    if (
      isChangingLanguage ||
      language === selectedLanguage
    ) {
      return;
    }

    const previousLanguage = selectedLanguage;

    setSelectedLanguage(language);
    setIsChangingLanguage(true);

    try {
      await changeAppLanguage(language);
    } catch (error) {
      console.error(
        "Erro ao alterar o idioma:",
        error
      );

      setSelectedLanguage(previousLanguage);

      Alert.alert(
        tCommon("error"),
        t("language.changeError")
      );
    } finally {
      setIsChangingLanguage(false);
    }
  }

  function handleLogout() {
    Alert.alert(
      t("logout.title"),
      t("logout.confirmation"),
      [
        {
          text: tCommon("cancel"),
          style: "cancel",
        },
        {
          text: t("logout.button"),
          style: "destructive",
          onPress: async () => {
            try {
              await authService.logout();
              // Filters, searches and positions kept for this session are not carried to the next account.
              forgetAccountMemory();
              router.replace("/welcome");
            } catch (error) {
              console.error(
                "Erro ao terminar sessão:",
                error
              );

              Alert.alert(
                tCommon("error"),
                t("logout.error")
              );
            }
          },
        },
      ]
    );
  }

  return (
    <ScreenLayout title={t("title")}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
        <Section title={t("language.title")}>
          <List>
            {LANGUAGE_OPTIONS.map((option, index) => <Row key={option.value} first={index === 0} end="check"
              selected={selectedLanguage === option.value} title={t(option.translationKey)} accessibilityLabel={t(option.translationKey)}
              onPress={() => handleLanguageChange(option.value)} />)}
          </List>
          <Note inset>{t("language.description")}</Note>
        </Section>

        <Section title={t("privacy.title")}>
          <List>
            {PRIVACY_OPTIONS.map((option, index) => <Row key={option.value} first={index === 0} end="check"
              selected={libraryPrivacy === option.value} title={t(option.label)} subtitle={t(option.description)}
              accessibilityLabel={t(option.label)} accessibilityHint={t(option.description)}
              onPress={() => handlePrivacyChange(option.value)} />)}
          </List>
          <Note inset>{t("privacy.description")}</Note>
        </Section>

        <Section title={t("community.title")}>
          <List>
            <Row first title={t("community.blocked")} accessibilityLabel={t("community.blocked")} onPress={() => router.push("/settings/blocked" as never)} />
          </List>
        </Section>

        <Section title={t("notifications.title")}>
          <List>
            <Row first title={t("notifications.phone")} value={permission ? t(`notifications.permission.${permission}`) : undefined}
              end={permission === "undetermined" || permission === "denied" ? "chevron" : "none"}
              onPress={permission === "undetermined" || permission === "denied" ? handlePermission : undefined} />
            {(["invitations", "friendRequests", "matchActivity"] as const).map(key => <SwitchRow key={key} title={t(`notifications.kinds.${key}`)} subtitle={t(`notifications.kinds.${key}Hint`)}
              value={notify?.[key] ?? true} disabled={!notify} onChange={enabled => handleNotifyChange(key, enabled)} />)}
          </List>
          <Note>{t("notifications.always")}</Note>
        </Section>

        <Section title={t("durationSharing.title")}>
          <List>
            <SwitchRow first title={t("durationSharing.label")} subtitle={t(sharesDurations ? "durationSharing.on" : "durationSharing.off")}
              value={!!sharesDurations} disabled={sharesDurations === null || isChangingSharing} onChange={handleSharingChange} />
          </List>
          <View>
            <View style={styles.explain}>
              {(["used", "never", "when", "how", "offEffect"] as const).map(key => <Text key={key} style={type.caption}>{t(`durationSharing.${key}`)}</Text>)}
            </View>
          </View>
        </Section>

        <Section>
          <List>
            <Row first title={t("logout.button")} tone="danger" end="none" accessibilityLabel={t("logout.button")} onPress={handleLogout} />
            <Row title={t("deleteAccount.title")} tone="danger" end="none" accessibilityLabel={t("deleteAccount.title")} onPress={() => router.push("/settings/delete-account" as never)} />
          </List>
        </Section>

        {/* Development only (not in published builds): the component catalogue. */}
        {__DEV__ && <Section title="Desenvolvimento">
          <List><Row first title="Catálogo de componentes" subtitle="Claro, escuro e texto grande" onPress={() => router.push("/dev-kit" as never)} /></List>
        </Section>}
      </ScrollView>
    </ScreenLayout>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { padding: space.lg, paddingTop: space.xs, paddingBottom: 32, gap: space.xl },
  explain: { gap: space.sm },
}));
