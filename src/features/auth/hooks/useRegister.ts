// src/features/auth/hooks/useRegister.ts
// Criar conta: every problem shown at once, under its field (D1); the API's refusals by stable code (ERR01); the
// legal versions in force are the ones accepted (C12/D8). Success leads to «Confirma o teu email» (D2).
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import { isStrongPassword } from "@/src/features/auth/utils/passwordRules";
import legalService, { LegalDocument } from "@/src/features/legal/services/legalService";
import { requiredIds } from "@/src/features/legal/utils/legal";
import { authService } from "../services/authService";
import { isValidEmail } from "./useSignIn";

export type RegisterField = "username" | "email" | "password" | "confirmPassword" | "terms";
type Errors = Partial<Record<RegisterField, string>>;

/** All the problems of the form at once (D1). `needsTerms` only when a version requiring acceptance is in force. */
export function registerProblems(v: { username: string; email: string; password: string; confirmPassword: string; acceptTerms: boolean }, needsTerms: boolean, t: (k: string) => string): Errors {
  const e: Errors = {};
  const name = v.username.trim();
  if (!name) e.username = t("registerValidation.usernameRequired");
  else if (name.length < 3 || name.length > 30) e.username = t("registerValidation.usernameLength");
  if (!v.email.trim()) e.email = t("registerValidation.emailRequired");
  else if (!isValidEmail(v.email)) e.email = t("registerValidation.invalidEmailDescription");
  if (!v.password) e.password = t("registerValidation.passwordRequired");
  else if (!isStrongPassword(v.password)) e.password = t("registerValidation.weakPasswordDescription");
  if (v.password && v.confirmPassword !== v.password) e.confirmPassword = t("registerValidation.passwordMismatchDescription");
  if (needsTerms && !v.acceptTerms) e.terms = t("registerValidation.termsDescription");
  return e;
}

export const useRegister = () => {
  const router = useRouter();
  const { t } = useTranslation("auth");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  // C12/D8: the current versions shown and accepted here; none published yet means nothing is recorded.
  const [legal, setLegal] = useState<LegalDocument[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const loadLegal = () => legalService.current().then(d => setLegal(Array.isArray(d) ? d : [])).catch(() => setLegal([]));
  useEffect(() => { void loadLegal(); }, []);
  const needsTerms = requiredIds(legal).length > 0;

  const navigationGuard = useUnsavedChanges(!!username || !!email || !!password || !!confirmPassword || acceptTerms, loading, "/welcome");
  const set = (field: RegisterField, setter: (v: any) => void) => (v: any) => { setter(v); setErrors(e => ({ ...e, [field]: undefined })); };

  async function handleSignUp() {
    const found = registerProblems({ username, email, password, confirmPassword, acceptTerms }, needsTerms, t);
    setErrors(found); setMessage(null);
    if (Object.keys(found).length || loading) return;
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const response = await authService.register({ username: username.trim(), email: normalizedEmail, password, isMobile: true,
        ...(needsTerms ? { acceptedLegalDocumentIds: requiredIds(legal) } : {}) });
      if (response.success) {
        navigationGuard.allowExit();
        router.replace({ pathname: "/check-email", params: { email: normalizedEmail } } as never);
        return;
      }
      // ERR01: the API's stable code puts the problem under its field.
      switch (response.code) {
        case "email_taken": case "invalid_email": setErrors({ email: t(`registerValidation.codes.${response.code}`) }); break;
        case "username_taken": case "invalid_username": case "content_filter": setErrors({ username: t(`registerValidation.codes.${response.code}`) }); break;
        case "password_rules": setErrors({ password: t("registerValidation.weakPasswordDescription") }); break;
        case "legal_stale": await loadLegal(); setAcceptTerms(false); setErrors({ terms: t("registerValidation.codes.legal_stale") }); break;
        default: setMessage(response.message || t("registerValidation.failedDescription"));
      }
    } catch { setMessage(t("registerValidation.unexpectedDescription")); }
    finally { setLoading(false); }
  }

  return {
    cancel: navigationGuard.cancel,
    username, setUsername: set("username", setUsername),
    email, setEmail: set("email", setEmail),
    password, setPassword: set("password", setPassword),
    confirmPassword, setConfirmPassword: set("confirmPassword", setConfirmPassword),
    acceptTerms, setAcceptTerms: set("terms", setAcceptTerms),
    loading, handleSignUp, legal, needsTerms, errors, message,
  };
};
