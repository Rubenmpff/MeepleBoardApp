/**
 * Privacidade: who sees your collection and whether your matches count towards community durations. D01: a failed
 * load is said with a retry (never only in the console), and a late answer never replaces a choice made meanwhile.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { List, Note, Row, Section, SwitchRow } from "@/src/ui/components";
import { space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { getCurrentUser, updateDurationSharing, updateLibraryPrivacy } from "@/src/features/users/services/userService";
import { LibraryPrivacy } from "@/src/features/users/types/User";

const PRIVACY_OPTIONS: { value: LibraryPrivacy; label: string; description: string }[] = [
  { value: LibraryPrivacy.Private, label: "privacy.private", description: "privacy.privateDescription" },
  { value: LibraryPrivacy.FriendsOnly, label: "privacy.friends", description: "privacy.friendsDescription" },
  { value: LibraryPrivacy.Public, label: "privacy.public", description: "privacy.publicDescription" },
];

export default function PrivacyScreen() {
  useThemeScheme();
  const { t } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");
  const [libraryPrivacy, setLibraryPrivacy] = useState<LibraryPrivacy | null>(null);
  const [sharesDurations, setSharesDurations] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const touched = useRef(false);

  const load = useCallback(() => {
    setLoadError(false);
    getCurrentUser().then(me => {
      if (touched.current) return; // D01: a choice made while loading wins.
      setLibraryPrivacy(me.libraryPrivacy ?? LibraryPrivacy.Public);
      setSharesDurations(me.contributesDurationStats ?? false);
    }).catch(() => { if (!touched.current) setLoadError(true); });
  }, []);
  useEffect(load, [load]);

  async function changePrivacy(privacy: LibraryPrivacy) {
    if (busy || privacy === libraryPrivacy) return;
    touched.current = true;
    const previous = libraryPrivacy;
    setLibraryPrivacy(privacy); setBusy(true);
    try { await updateLibraryPrivacy(privacy); }
    catch { setLibraryPrivacy(previous); Alert.alert(tCommon("error"), t("privacy.changeError")); }
    finally { setBusy(false); }
  }
  async function changeSharing(enabled: boolean) {
    if (busy || sharesDurations === null || enabled === sharesDurations) return;
    touched.current = true;
    setSharesDurations(enabled); setBusy(true);
    try { await updateDurationSharing(enabled); }
    catch { setSharesDurations(!enabled); Alert.alert(tCommon("error"), t("durationSharing.changeError")); }
    finally { setBusy(false); }
  }

  const title = t("privacyScreen.title");
  if (loadError) return <ScreenLayout title={title}><ScreenState error message={t("privacyScreen.loadError")} onRetry={load} retryLabel={tCommon("retry")} /></ScreenLayout>;
  return <ScreenLayout title={title}>
    <ScrollView contentContainerStyle={styles.content}>
      <Section title={t("privacy.title")}>
        <List>{PRIVACY_OPTIONS.map((o, i) => <Row key={o.value} first={i === 0} end="check" selected={libraryPrivacy === o.value} title={t(o.label)} subtitle={t(o.description)}
          accessibilityLabel={t(o.label)} accessibilityHint={t(o.description)} onPress={() => changePrivacy(o.value)} />)}</List>
        <Note>{t("privacy.description")}</Note>
      </Section>
      <Section title={t("durationSharing.title")}>
        <List><SwitchRow first title={t("durationSharing.label")} subtitle={t(sharesDurations ? "durationSharing.on" : "durationSharing.off")}
          value={!!sharesDurations} disabled={sharesDurations === null || busy} onChange={changeSharing} /></List>
        <View style={styles.explain}>{(["used", "never", "when", "how", "offEffect"] as const).map(key => <Text key={key} style={type.caption}>{t(`durationSharing.${key}`)}</Text>)}</View>
      </Section>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({
  content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg },
  explain: { gap: space.xs },
}));
