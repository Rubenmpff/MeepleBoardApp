/**
 * Definições, by category: Conta (perfil, palavra-passe), Aparência (tema, idioma), Privacidade e segurança,
 * Notificações, Legal e informação, and the session (terminar sessão, eliminar conta). Each category opens its own
 * screen; only the theme changes here, at once.
 */
import { useCallback, useState } from "react";
import { Alert, ScrollView } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import ScreenLayout from "@/src/ui/ScreenLayout";
import { Avatar, LeadIcon, List, Row, Section, Segmented } from "@/src/ui/components";
import { getThemePreference, personTints, space, themedStyles, ThemePreference, useThemeScheme } from "@/src/ui/theme";
import { saveThemePreference } from "@/src/ui/themePreference";
import { ROUTES } from "@/src/constants/routes";
import { authService } from "@/src/features/auth/services/authService";
import { AppLanguage, getStoredLanguage } from "@/src/i18n";
import { forgetSessionMemory } from "@/src/features/auth/services/forgetSession";
import legalService from "@/src/features/legal/services/legalService";

export default function SettingsScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");
  const user = useSelector((state: RootState) => state.auth.user);
  const [theme, setTheme] = useState<ThemePreference>(getThemePreference());
  const [language, setLanguage] = useState<AppLanguage | null>(null);
  const [legalPending, setLegalPending] = useState(false);
  useFocusEffect(useCallback(() => {
    getStoredLanguage().then(setLanguage).catch(() => setLanguage(null));
    legalService.mine().then(s => setLegalPending(s.pending)).catch(() => setLegalPending(false));
  }, []));

  const go = (path: string) => () => router.push(path as never);
  const chooseTheme = (next: ThemePreference) => { setTheme(next); void saveThemePreference(next); };
  function handleLogout() {
    Alert.alert(t("logout.title"), t("logout.confirmation"), [
      { text: tCommon("cancel"), style: "cancel" },
      { text: t("logout.button"), style: "destructive", onPress: async () => {
        try { await authService.logout(); forgetSessionMemory(); router.replace("/welcome"); }
        catch { Alert.alert(tCommon("error"), t("logout.error")); }
      } },
    ]);
  }

  const languageLabel = language === "pt" ? t("language.portuguese") : language === "en" ? t("language.english") : language === "system" ? t("language.system") : undefined;
  return <ScreenLayout title={t("title")}>
    <ScrollView contentContainerStyle={styles.content}>
      <Section title={t("groups.account")}>
        <List>
          <Row first inset={68} strongTitle lead={<Avatar name={user?.userName ?? "?"} tint={personTints([], user?.id)(user?.id)} size={44} />} title={user?.userName ?? ""} subtitle={user?.email ?? undefined}
            accessibilityHint={t("account.editHint")} onPress={go("/settings/account")} />
          <Row inset={68} lead={<LeadIcon name="lock-outline" />} title={t("password.title")} onPress={go("/settings/password")} />
        </List>
      </Section>

      <Section title={t("groups.appearance")}>
        <Segmented role="button" value={theme} onChange={chooseTheme} items={[
          { key: "system", label: t("theme.system") }, { key: "light", label: t("theme.light") }, { key: "dark", label: t("theme.dark") }]} />
        <List><Row first inset={68} lead={<LeadIcon name="translate" />} title={t("language.title")} value={languageLabel} onPress={go("/settings/language")} /></List>
      </Section>

      <Section title={t("groups.privacy")}>
        <List>
          <Row first inset={68} lead={<LeadIcon name="shield-account-outline" />} title={t("privacyScreen.title")} subtitle={t("privacyScreen.hint")} onPress={go("/settings/privacy")} />
          <Row inset={68} lead={<LeadIcon name="account-cancel-outline" />} title={t("community.blocked")} onPress={go("/settings/blocked")} />
        </List>
      </Section>

      <Section title={t("groups.notifications")}>
        <List><Row first inset={68} lead={<LeadIcon name="bell-outline" />} title={t("notifications.title")} subtitle={t("notifications.hint")} onPress={go("/settings/notifications")} /></List>
      </Section>

      <Section title={t("groups.legal")}>
        <List>
          <Row first inset={68} lead={<LeadIcon name="file-document-outline" tone={legalPending ? "pending" : "neutral"} />} title={t("legal.title")}
            value={legalPending ? t("legal.pendingShort") : undefined} onPress={go("/settings/legal")} />
          <Row inset={68} lead={<LeadIcon name="information-outline" />} title={t("about.title")} onPress={go(ROUTES.ABOUT)} />
        </List>
      </Section>

      {__DEV__ && <Section title="Desenvolvimento">
        <List><Row first title="Catálogo de componentes" subtitle="Claro, escuro e texto grande" onPress={() => router.push("/dev-kit" as never)} /></List>
      </Section>}

      <Section>
        <List>
          <Row first title={t("logout.button")} tone="danger" end="none" accessibilityLabel={t("logout.button")} onPress={handleLogout} />
          <Row title={t("deleteAccount.title")} tone="danger" end="none" accessibilityLabel={t("deleteAccount.title")} onPress={go("/settings/delete-account")} />
        </List>
      </Section>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({
  content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg },
}));
