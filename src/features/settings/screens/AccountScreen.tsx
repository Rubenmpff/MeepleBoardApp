/**
 * PERF01: the account's name (the same rules as registration; the server says when it is taken) and its email,
 * which is shown and not changed here.
 */
import { useState } from "react";
import { Alert, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import ScreenLayout from "@/src/ui/ScreenLayout";
import { Button, Field, List, Note, Row, Section } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { updateProfile } from "@/src/features/users/services/userService";
import { authService } from "@/src/features/auth/services/authService";

export const userNameProblem = (name: string): "length" | null => {
  const n = name.trim();
  return n.length < 3 || n.length > 30 ? "length" : null;
};

export default function AccountScreen() {
  useThemeScheme();
  const { t } = useTranslation("settings");
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const [name, setName] = useState(user?.userName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const changed = name.trim() !== (user?.userName ?? "");

  async function save() {
    if (!user || saving) return;
    if (userNameProblem(name)) { setError(t("account.nameLength")); return; }
    setSaving(true); setError(null);
    try {
      await updateProfile(name);
      const updated = { ...user, userName: name.trim() };
      await authService.rememberCurrentUser(updated).catch(() => undefined);
      Alert.alert(t("account.savedTitle"), t("account.saved"), [{ text: "OK", onPress: () => router.back() }]);
    } catch (err: any) {
      const status = err?.response?.status, data = err?.response?.data;
      setError(status === 409 ? t("account.nameTaken") : data?.message ?? t("account.saveError"));
    } finally { setSaving(false); }
  }

  return <ScreenLayout title={t("account.title")} keyboard>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Section title={t("account.nameSection")}>
        <Field label={t("account.name")} value={name} onChangeText={v => { setName(v); setError(null); }} autoCapitalize="none" autoCorrect={false} maxLength={30}
          help={t("account.nameHelp")} error={error ?? undefined} />
        <Button variant="primary" title={t("account.save")} onPress={save} loading={saving} disabled={!changed || saving} />
      </Section>
      <Section title={t("account.emailSection")}>
        <List><Row first title={t("account.email")} value={user?.email ?? "—"} /></List>
        <Note>{t("account.emailNote")}</Note>
      </Section>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({ content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg } }));
