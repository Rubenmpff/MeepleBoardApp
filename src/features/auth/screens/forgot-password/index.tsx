// Recuperar a palavra-passe: the email, then the request accepted said on this same screen (D2), the same whether or not
// the address has an account; sending again waits 60 s.
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button, List, Row } from "@/src/ui/components";
import { useThemeScheme } from "@/src/ui/theme";
import AuthLayout from "../../components/AuthLayout";
import AuthField from "../../components/AuthField";
import AuthMessage from "../../components/AuthMessage";
import { useForgotPassword } from "../../hooks/useForgotPassword";

export default function ForgotPasswordScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("auth");
  const f = useForgotPassword();
  const leave = () => router.canGoBack() ? router.back() : router.replace("/signin");
  return <AuthLayout title={t("forgotPassword.title")} subtitle={t("forgotPassword.subtitle")} onBack={leave} backAccessibilityLabel={t("forgotPassword.backAccessibility")}>
    <AuthField label={t("forgotPassword.email")} placeholder={t("signIn.emailPlaceholder")} value={f.email} onChangeText={f.setEmail} error={f.fieldError ?? undefined}
      keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={f.handleSubmit} />
    {!!f.sentTo && <AuthMessage variant="success">{t("forgotPassword.sent", { email: f.sentTo })}</AuthMessage>}
    {!!f.message && <AuthMessage>{f.message}</AuthMessage>}
    <Button variant="primary" title={f.sentTo ? (f.cooldown > 0 ? t("forgotPassword.again", { seconds: f.cooldown }) : t("forgotPassword.sendAgain")) : t("forgotPassword.button")}
      onPress={f.handleSubmit} loading={f.loading} disabled={f.loading || f.cooldown > 0} accessibilityLabel={t("forgotPassword.buttonAccessibility")} />
    <List><Row first title={t("forgotPassword.backToSignIn")} tone="link" onPress={() => router.replace("/signin")} /></List>
  </AuthLayout>;
}
