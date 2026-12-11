// Criar conta: name, email, password and its confirmation with every problem under its field at once (D1); the legal
// versions in force with one acceptance (only when published); success leads to «Confirma o teu email» (D2).
import { useEffect } from "react";
import { BackHandler, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import { Button, List, Note, Row, SwitchRow } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import AuthLayout from "../../components/AuthLayout";
import AuthField from "../../components/AuthField";
import PasswordField from "../../components/PasswordField";
import AuthMessage from "../../components/AuthMessage";
import LegalLinks from "../../components/LegalLinks";
import { useRegister } from "../../hooks/useRegister";

export default function SignUpScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("auth");
  const r = useRegister();
  useEffect(() => { const sub = BackHandler.addEventListener("hardwareBackPress", () => { r.cancel(); return true; }); return () => sub.remove(); });
  const dirty = !!r.username || !!r.email || !!r.password || !!r.confirmPassword || r.acceptTerms || r.loading;
  return <AuthLayout title={t("visual.signUpTitle")} subtitle={t("visual.signUpSubtitle")} onBack={r.cancel} cancelForm={dirty} backAccessibilityLabel={t("signUp.backAccessibility")}>
    <AuthField label={t("signUp.username")} placeholder={t("signUp.usernamePlaceholder")} value={r.username} onChangeText={r.setUsername} error={r.errors.username}
      autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username" maxLength={30} help={t("signUp.usernameHelp")} />
    <AuthField label={t("signUp.email")} placeholder={t("signIn.emailPlaceholder")} value={r.email} onChangeText={r.setEmail} error={r.errors.email}
      keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
    <PasswordField label={t("signUp.password")} value={r.password} onChangeText={r.setPassword} error={r.errors.password} autoComplete="new-password" textContentType="newPassword"
      help={t("registerValidation.weakPasswordDescription")} showLabel={t("signUp.showPassword")} hideLabel={t("signUp.hidePassword")} />
    <PasswordField label={t("signUp.confirmPassword")} value={r.confirmPassword} onChangeText={r.setConfirmPassword} error={r.errors.confirmPassword} autoComplete="new-password"
      textContentType="newPassword" showLabel={t("signUp.showConfirmPassword")} hideLabel={t("signUp.hideConfirmPassword")} />
    {r.needsTerms ? <View style={styles.legal}>
      <LegalLinks documents={r.legal} />
      <List><SwitchRow first title={t("signUp.accept")} value={r.acceptTerms} onChange={r.setAcceptTerms} /></List>
      {!!r.errors.terms && <Text style={[type.caption, { color: colors.danger }]} accessibilityRole="alert">{r.errors.terms}</Text>}
    </View> : <Note>{t("signUp.legalLater")}</Note>}
    {!!r.message && <AuthMessage>{r.message}</AuthMessage>}
    <Button variant="primary" title={t("signUp.button")} onPress={r.handleSignUp} loading={r.loading} accessibilityLabel={t("signUp.createAccessibility")} />
    <List><Row first title={t("signUp.signInRow")} tone="link" onPress={() => router.replace("/signin")} /></List>
  </AuthLayout>;
}

const styles = themedStyles(() => ({ legal: { gap: space.sm } }));
