// «Confirma o teu email» (D2): after creating an account, where the link was sent, sending it again (60 s between
// requests; the daily limit is the server's) and the way to Entrar once confirmed.
import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button, List, Note, Row } from "@/src/ui/components";
import { useThemeScheme } from "@/src/ui/theme";
import AuthLayout from "../../components/AuthLayout";
import AuthMessage from "../../components/AuthMessage";
import { authService } from "../../services/authService";

export default function CheckEmailScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("auth");
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  async function resend() {
    if (!email || sending || cooldown > 0) return;
    setSending(true);
    try {
      const response = await authService.resendConfirmationEmail(email);
      setResult(response.success ? { ok: true, text: t("resendConfirmation.successDescription") } : { ok: false, text: response.message || t("resendConfirmation.failedDescription") });
      if (response.success) {
        setCooldown(60);
        timer.current = setInterval(() => setCooldown(v => { if (v <= 1) { if (timer.current) clearInterval(timer.current); return 0; } return v - 1; }), 1000);
      }
    } catch { setResult({ ok: false, text: t("resendConfirmation.unexpectedDescription") }); }
    finally { setSending(false); }
  }
  return <AuthLayout title={t("checkEmail.title")} subtitle={email ? t("checkEmail.sentTo", { email }) : t("checkEmail.sent")}>
    <Note>{t("checkEmail.hint")}</Note>
    {!!result && <AuthMessage variant={result.ok ? "success" : "error"}>{result.text}</AuthMessage>}
    <Button variant="primary" title={t("checkEmail.signIn")} onPress={() => router.replace("/signin")} />
    {!!email && <Button title={cooldown > 0 ? t("signIn.resend.wait", { seconds: cooldown }) : t("checkEmail.resend")} onPress={resend} loading={sending} disabled={sending || cooldown > 0} />}
    <List><Row first title={t("checkEmail.welcome")} tone="link" onPress={() => router.replace("/welcome")} /></List>
  </AuthLayout>;
}
