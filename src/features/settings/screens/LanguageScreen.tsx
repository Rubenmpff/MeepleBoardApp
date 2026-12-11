/**
 * Idioma: device, Português or English. D02: the choice shown is always the one in use — after a change the
 * effective language is checked, and a failure goes back to what is stored and says so.
 */
import { useEffect, useState } from "react";
import { Alert, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import ScreenLayout from "@/src/ui/ScreenLayout";
import { List, Note, Row, Section } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { AppLanguage, changeAppLanguage, getStoredLanguage, getSystemLanguage } from "@/src/i18n";

const OPTIONS: { value: AppLanguage; key: string }[] = [{ value: "system", key: "language.system" }, { value: "pt", key: "language.portuguese" }, { value: "en", key: "language.english" }];

export default function LanguageScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");
  const [selected, setSelected] = useState<AppLanguage | null>(null);
  const [changing, setChanging] = useState(false);
  useEffect(() => { getStoredLanguage().then(setSelected).catch(() => setSelected("system")); }, []);

  async function choose(language: AppLanguage) {
    if (changing || language === selected) return;
    setChanging(true);
    try {
      const effective = await changeAppLanguage(language);
      const expected = language === "system" ? getSystemLanguage() : language;
      if (effective !== expected) throw new Error("language mismatch");
      setSelected(language);
    } catch {
      setSelected(await getStoredLanguage().catch(() => "system" as AppLanguage));
      Alert.alert(tCommon("error"), t("language.changeError"));
    } finally { setChanging(false); }
  }

  const inUse = (i18n.resolvedLanguage ?? i18n.language) === "en" ? t("language.english") : t("language.portuguese");
  return <ScreenLayout title={t("language.title")}>
    <ScrollView contentContainerStyle={styles.content}>
      <Section>
        <List>{OPTIONS.map((o, i) => <Row key={o.value} first={i === 0} end="check" selected={selected === o.value} title={t(o.key)}
          subtitle={o.value === "system" ? t("language.systemIs", { language: getSystemLanguage() === "en" ? t("language.english") : t("language.portuguese") }) : undefined}
          onPress={() => choose(o.value)} />)}</List>
        <Note>{t("language.inUse", { language: inUse })}</Note>
        <Note>{t("language.description")}</Note>
      </Section>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({ content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg } }));
