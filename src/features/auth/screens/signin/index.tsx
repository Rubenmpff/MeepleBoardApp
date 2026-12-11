// Entrar: email and password with errors under each field, «Manter sessão iniciada» (the whole row), the API's
// refusals as one message, and «Reenviar email de confirmação» when the address is not confirmed yet.
import { useEffect } from "react";
import { BackHandler, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button, List, Row, SwitchRow } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import AuthLayout from "../../components/AuthLayout";
import AuthField from "../../components/AuthField";
import PasswordField from "../../components/PasswordField";
import AuthMessage from "../../components/AuthMessage";
import { useSignIn } from "../../hooks/useSignIn";

export default function SignInScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("auth");
  const s = useSignIn();
  const leave = () => router.canGoBack() ? router.back() : router.replace("/welcome");
  useEffect(() => { const sub = BackHandler.addEventListener("hardwareBackPress", () => { leave(); return true; }); return () => sub.remove(); });

  const resendTitle = s.resendLoading ? t("signIn.resend.sending") : s.resendCooldown > 0 ? t("signIn.resend.wait", { seconds: s.resendCooldown }) : t("signIn.resend.action");
  return <AuthLayout title={t("visual.signInTitle")} subtitle={t("visual.signInSubtitle")} onBack={leave} backAccessibilityLabel={t("signIn.back")}>
    <AuthField label={t("signIn.email")} placeholder={t("signIn.emailPlaceholder")} value={s.email} onChangeText={s.setEmail} error={s.fieldErrors.email}
      keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
    <PasswordField label={t("signIn.password")} placeholder={t("signIn.passwordPlaceholder")} value={s.password} onChangeText={s.setPassword} error={s.fieldErrors.password}
      autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={s.handleLogin}
      showLabel={t("signIn.showPassword")} hideLabel={t("signIn.hidePassword")} />
    <List>
      <SwitchRow first title={t("signIn.rememberMe")} value={s.rememberMe} onChange={s.setRememberMe} />
      <Row title={t("signIn.forgotPassword")} tone="link" onPress={() => router.push("/forgot-password")} />
    </List>
    {!!s.errorMessage && <AuthMessage>{s.errorMessage}</AuthMessage>}
    {s.showResend && <View style={styles.resend}>
      <Button title={resendTitle} onPress={s.handleResendConfirmation} loading={s.resendLoading} disabled={s.resendLoading || s.resendCooldown > 0} />
      {!!s.resendMessage && <AuthMessage variant={s.resendMessage.ok ? "success" : "error"}>{s.resendMessage.text}</AuthMessage>}
    </View>}
    <Button variant="primary" title={t("signIn.button")} onPress={s.handleLogin} loading={s.loading} accessibilityLabel={t("signIn.button")} />
    <List><Row first title={t("signIn.createAccountRow")} tone="link" onPress={() => router.replace("/signup")} /></List>
  </AuthLayout>;
}

const styles = themedStyles(() => ({ resend: { gap: space.sm } }));
