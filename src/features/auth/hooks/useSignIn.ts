// src/features/auth/hooks/useSignIn.ts
// Entrar: errors by field (D1) and from the API's stable codes (ERR01); leaving never asks to discard (D3).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/src/ui/format";
import { authService } from "../services/authService";

const RESEND_COOLDOWN_SECONDS = 60;
export type SignInField = "email" | "password";
export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const useSignIn = () => {
  const router = useRouter();
  const { t, i18n } = useTranslation("auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showResend, setShowResend] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignInField, string>>>({});
  const [resendMessage, setResendMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const clearField = (field: SignInField) => setFieldErrors(e => ({ ...e, [field]: undefined }));

  async function handleLogin() {
    const errors: Partial<Record<SignInField, string>> = {};
    if (!email.trim()) errors.email = t("signInValidation.emailRequired");
    else if (!isValidEmail(email)) errors.email = t("signInValidation.invalidEmail");
    if (!password) errors.password = t("signInValidation.passwordRequired");
    setFieldErrors(errors); setErrorMessage(""); setShowResend(false); setResendMessage(null);
    if (Object.keys(errors).length) return;
    setLoading(true);
    try {
      const result = await authService.login({ email: email.trim().toLowerCase(), password }, rememberMe);
      if (result.success) { router.replace("/dashboard"); return; }
      switch (result.code) {
        case "account_suspended":
          setErrorMessage((result.suspendedUntil ? t("signInValidation.suspendedUntil", { date: formatDateTime(result.suspendedUntil, i18n.language) })
            : t("signInValidation.suspendedReview")) + " " + t("signInValidation.suspendedHelp")); break;
        case "email_not_confirmed": setShowResend(true); setErrorMessage(t("signInValidation.emailNotConfirmed")); break; // A04
        case "invalid_credentials": setErrorMessage(t("signInValidation.invalidCredentials")); break;
        case "too_many_attempts": setErrorMessage(result.message || t("signInValidation.tooManyAttempts")); break;
        default: setErrorMessage(result.message || t("signInValidation.loginFailed"));
      }
    } catch { setErrorMessage(t("signInValidation.unexpectedError")); }
    finally { setLoading(false); }
  }

  function startCooldown() {
    if (timer.current) clearInterval(timer.current);
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    timer.current = setInterval(() => setResendCooldown(v => {
      if (v <= 1) { if (timer.current) clearInterval(timer.current); timer.current = null; return 0; }
      return v - 1;
    }), 1000);
  }

  // The daily limit is the server's (too_many_requests); here only the 60 s between requests (A03).
  async function handleResendConfirmation() {
    if (resendCooldown > 0 || resendLoading) return;
    setResendLoading(true);
    try {
      const result = await authService.resendConfirmationEmail(email.trim().toLowerCase());
      if (result.success) { setResendMessage({ ok: true, text: t("resendConfirmation.successDescription") }); startCooldown(); }
      else setResendMessage({ ok: false, text: result.message || t("resendConfirmation.failedDescription") });
    } catch { setResendMessage({ ok: false, text: t("resendConfirmation.unexpectedDescription") }); }
    finally { setResendLoading(false); }
  }

  return {
    email, setEmail: (v: string) => { setEmail(v); clearField("email"); },
    password, setPassword: (v: string) => { setPassword(v); clearField("password"); },
    rememberMe, setRememberMe, loading, errorMessage, fieldErrors,
    showResend, resendLoading, resendCooldown, resendMessage,
    handleLogin, handleResendConfirmation,
    cancel: () => router.back(),
  };
};
