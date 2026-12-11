// Nova palavra-passe (from the recovery link): the registration rule, both fields with «Mostrar / Ocultar».
import { useTranslation } from "react-i18next";
import { Button } from "@/src/ui/components";
import { useThemeScheme } from "@/src/ui/theme";
import AuthLayout from "../../components/AuthLayout";
import PasswordField from "../../components/PasswordField";
import { useResetPassword } from "../../hooks/useResetPassword";

export default function ResetPasswordScreen() {
  useThemeScheme();
  const { t } = useTranslation("auth");
  const { cancel, newPassword, confirmPassword, setNewPassword, setConfirmPassword, loading, handleReset } = useResetPassword();
  return <AuthLayout title={t("resetPassword.title")} subtitle={t("resetPassword.subtitle")} onBack={cancel} cancelForm={!!newPassword || !!confirmPassword || loading}
    backAccessibilityLabel={t("resetPassword.backAccessibility")}>
    <PasswordField label={t("resetPassword.newPassword")} value={newPassword} onChangeText={setNewPassword} textContentType="newPassword" autoComplete="new-password"
      help={t("registerValidation.weakPasswordDescription")} accessibilityLabel={t("resetPassword.newPasswordAccessibility")}
      showLabel={t("resetPassword.showPassword")} hideLabel={t("resetPassword.hidePassword")} />
    <PasswordField label={t("resetPassword.confirmPassword")} value={confirmPassword} onChangeText={setConfirmPassword} textContentType="newPassword" autoComplete="new-password"
      accessibilityLabel={t("resetPassword.confirmPasswordAccessibility")} showLabel={t("resetPassword.showConfirmPassword")} hideLabel={t("resetPassword.hideConfirmPassword")} />
    <Button variant="primary" title={t("resetPassword.button")} onPress={handleReset} loading={loading} accessibilityLabel={t("resetPassword.submitAccessibility")} />
  </AuthLayout>;
}
