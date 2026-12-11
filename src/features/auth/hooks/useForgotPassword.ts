// Recuperar a palavra-passe: the email checked in place; the request accepted is said on this screen (D2), the same
// whether or not the address has an account; a new request waits 60 s, the daily limit is the server's.
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { authService } from "../services/authService";
import { isValidEmail } from "./useSignIn";

export const useForgotPassword = () => {
  const { t } = useTranslation("auth");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  async function handleSubmit() {
    const normalized = email.trim().toLowerCase();
    setMessage(null);
    if (!normalized) { setFieldError(t("forgotPasswordValidation.missingEmailDescription")); return; }
    if (!isValidEmail(normalized)) { setFieldError(t("forgotPasswordValidation.invalidEmailDescription")); return; }
    if (loading || cooldown > 0) return;
    setLoading(true);
    try {
      const response = await authService.forgotPassword(normalized);
      if (response.success) {
        setSentTo(normalized);
        setCooldown(60);
        if (timer.current) clearInterval(timer.current);
        timer.current = setInterval(() => setCooldown(v => { if (v <= 1) { if (timer.current) clearInterval(timer.current); return 0; } return v - 1; }), 1000);
      } else setMessage(response.message || t("forgotPasswordValidation.failedDescription"));
    } catch { setMessage(t("forgotPasswordValidation.unexpectedDescription")); }
    finally { setLoading(false); }
  }

  return { email, setEmail: (v: string) => { setEmail(v); setFieldError(null); }, loading, fieldError, message, sentTo, cooldown, handleSubmit };
};
