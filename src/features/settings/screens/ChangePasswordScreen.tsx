/**
 * PERF01: change the password with the current one; the new one follows the registration rule. Every session ends
 * (other devices too); this phone signs in again with the new password, keeping «Manter sessão iniciada».
 */
import { useState } from "react";
import { Alert, ScrollView } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import ScreenLayout from "@/src/ui/ScreenLayout";
import { Button, Field, Note, Section } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { changePassword } from "@/src/features/users/services/userService";
import { authService } from "@/src/features/auth/services/authService";
import { tokenService } from "@/src/services/tokenService";
import { isStrongPassword } from "@/src/features/auth/utils/passwordRules";
import { forgetSessionMemory } from "@/src/features/auth/services/forgetSession";

type Problem = "current" | "rule" | "same" | "confirm";
export function passwordProblem(current: string, next: string, confirm: string): Problem | null {
  if (!current) return "current";
  if (!isStrongPassword(next)) return "rule";
  if (next === current) return "same";
  return next === confirm ? null : "confirm";
}

export default function ChangePasswordScreen() {
  useThemeScheme();
  const { t } = useTranslation("settings");
  const router = useRouter();
  const email = useSelector((state: RootState) => state.auth.user?.email);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [problem, setProblem] = useState<Problem | "wrong" | "server" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (saving) return;
    const found = passwordProblem(current, next, confirm);
    setProblem(found); setMessage(null);
    if (found) return;
    setSaving(true);
    try {
      await changePassword(current, next);
    } catch (err: any) {
      const data = err?.response?.data;
      setProblem(data?.code === "current_password" ? "wrong" : "server");
      setMessage(data?.code === "current_password" ? null : data?.message ?? null);
      setSaving(false);
      return;
    }
    // Every session ended on the server: sign in again here with the new password.
    const remember = await tokenService.isRememberMeEnabled().catch(() => false);
    const again = email ? await authService.login({ email, password: next }, remember).catch(() => ({ success: false })) : { success: false };
    setSaving(false);
    if (!again.success) {
      await authService.logout().catch(() => undefined); forgetSessionMemory();
      Alert.alert(t("password.changedTitle"), t("password.signInAgain"), [{ text: "OK", onPress: () => router.replace("/welcome") }]);
      return;
    }
    if (Constants.appOwnership !== "expo") void import("@/src/services/notificationService").then(s => s.initPushNotifications()).catch(() => undefined);
    Alert.alert(t("password.changedTitle"), t("password.changed"), [{ text: "OK", onPress: () => router.back() }]);
  }

  const err = (p: Problem | "wrong") => problem === p ? t(`password.errors.${p}`) : undefined;
  return <ScreenLayout title={t("password.title")} keyboard>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Section>
        <Field label={t("password.current")} value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" textContentType="password" error={err("current") ?? err("wrong")} />
        <Field label={t("password.new")} value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" textContentType="newPassword" help={t("password.rule")} error={err("rule") ?? err("same")} />
        <Field label={t("password.confirm")} value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" textContentType="newPassword" error={err("confirm")} />
        {problem === "server" && <Note>{message ?? t("password.errors.server")}</Note>}
        <Button variant="primary" title={t("password.save")} onPress={save} loading={saving} disabled={saving} />
      </Section>
      <Note>{t("password.sessionsNote")}</Note>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({ content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg } }));
