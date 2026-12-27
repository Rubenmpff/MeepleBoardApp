import api, { isTechnicalText } from "../../../services/api";
import i18n from "i18next";
import * as SecureStore from "expo-secure-store";
import axios, { AxiosError } from "axios";

import { tokenService } from "@/src/services/tokenService";
import { serverAvailability } from "@/src/services/server";
import { pushTokenState } from "@/src/services/pushTokenState";
import { refreshTokenHash } from "@/src/services/tokenHash";
import { store } from "@/src/store/store";
import { rememberEmail, setToken, setUser } from "@/src/features/auth/store/authSlice";
import type { User } from "@/src/features/users/types/User";

// Terminar sessão feito sem Internet, por enviar: só o hash do refresh token
// (não serve para renovar) e o token de push deste dispositivo.
const PENDING_LOGOUTS_KEY = "pending_offline_logouts";
const MAX_PENDING_LOGOUTS = 5;

type PendingLogout = { refreshTokenHash: string; expoPushToken: string | null };

async function readPendingLogouts(): Promise<PendingLogout[]> {
  try {
    const raw = await SecureStore.getItemAsync(PENDING_LOGOUTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function writePendingLogouts(list: PendingLogout[]): Promise<void> {
  if (list.length === 0) await SecureStore.deleteItemAsync(PENDING_LOGOUTS_KEY);
  else await SecureStore.setItemAsync(PENDING_LOGOUTS_KEY, JSON.stringify(list.slice(-MAX_PENDING_LOGOUTS)));
}

// ======================================================
// TYPES
// ======================================================

interface AuthResponse {
  success: boolean;
  message?: string;
  code?: string;
  token?: string;
  refreshToken?: string;
  errors?: string[];
  /** With code «account_suspended»: the end of the suspension, or null until review. */
  suspendedUntil?: string | null;
}

interface RegisterData {
  username: string;
  email: string;
  password: string;
  isMobile: boolean;
  /** C12/D8: the exact current versions accepted (none when no document is published yet). */
  acceptedLegalDocumentIds?: string[];
}

interface LoginData {
  email: string;
  password: string;
}

interface ResetPasswordData {
  email: string;
  token: string;
  password: string;
  confirmPassword: string;
}

interface LoginResponseData {
  success: boolean;
  token?: string;
  refreshToken?: string;
  user?: { id: string; email?: string };
  message?: string;
}

// ======================================================
// HELPERS
// ======================================================

function normalizeEmail(email: string): string {
  return email
    .trim()
    .toLowerCase();
}

// O token já chega descodificado da ligação (parseLinkParams); não se descodifica outra vez.
// Um token do Identity nunca tem espaços: se algum programa de correio trocou «+» por espaço, repõe-se.
function normalizeToken(token: string): string {
  return token.trim().replace(/\s/g, "+");
}

function extractErrors(
  value: unknown
): string[] | undefined {
  if (!value) {
    return undefined;
  }

  // Exemplo:
  // errors: ["erro 1", "erro 2"]
  if (Array.isArray(value)) {
    const errors = value
      .filter(
        (item): item is string =>
          typeof item === "string"
      )
      .map((item) => item.trim())
      .filter(Boolean);

    return errors.length > 0
      ? errors
      : undefined;
  }

  /*
   * ASP.NET ValidationProblemDetails pode devolver:
   *
   * errors: {
   *   Email: ["Email inválido"],
   *   Password: ["Password obrigatória"]
   * }
   */
  if (
    typeof value === "object" &&
    value !== null
  ) {
    const errors =
      Object.values(
        value as Record<string, unknown>
      )
        .flatMap((item) =>
          Array.isArray(item)
            ? item
            : [item]
        )
        .filter(
          (item): item is string =>
            typeof item === "string"
        )
        .map((item) => item.trim())
        .filter(Boolean);

    return errors.length > 0
      ? errors
      : undefined;
  }

  return undefined;
}

// ======================================================
// AUTH SERVICE
// ======================================================

export const authService = {
  /** PERF01: keeps the stored copy of the signed-in user in step after a change (the name). */
  rememberCurrentUser: async (user: User): Promise<void> => {
    store.dispatch(setUser(user));
    await SecureStore.setItemAsync("current_user", JSON.stringify(user));
  },

  // ====================================================
  // REGISTER
  // ====================================================

  register: async (
    data: RegisterData
  ): Promise<AuthResponse> => {
    try {
      // Waits for the server first (one shared check), then sends once: a write is never re-sent blindly.
      const notReady = await waitForServer();
      if (notReady) return notReady;
      const response =
        await api.post(
          "/auth/register",
          {
            ...data,
            username:
              data.username.trim(),

            email:
              normalizeEmail(
                data.email
              ),
          }
        );

      return {
        success: true,
        message:
          response.data?.message ??
          response.data?.Message,
      };
    } catch (error) {
      return handleError(
        error,
        "register"
      );
    }
  },

  // ====================================================
  // LOGIN
  // ====================================================

  login: async (
    loginData: LoginData,
    rememberMe: boolean
  ): Promise<AuthResponse> => {
    try {
      // Waits for the server first (one shared check), then sends once: a write is never re-sent blindly.
      const notReady = await waitForServer();
      if (notReady) return notReady;
      /*
       * O backend espera:
       *
       * {
       *   email,
       *   password,
       *   deviceInfo
       * }
       *
       * Não enviamos isMobile porque o LoginDto
       * atual do backend não necessita desse campo.
       */
      const response =
        await api.post<LoginResponseData>(
          "/auth/login",
          {
            email:
              normalizeEmail(
                loginData.email
              ),

            password:
              loginData.password,

            deviceInfo:
              "MeepleBoard Mobile App",
          }
        );

      const {
        success,
        token,
        refreshToken,
        user,
      } = response.data;

      if (
        !success ||
        !token ||
        !refreshToken ||
        !user
      ) {
        return {
          success: false,
          message: i18n.t("common:errors.server"),
        };
      }

      // ----------------------------------------------
      // GUARDAR TOKENS
      // ----------------------------------------------

      await tokenService.storeTokens(
        token,
        refreshToken,
        rememberMe
      );

      // ----------------------------------------------
      // REDUX
      // ----------------------------------------------

      store.dispatch(
        setToken(token)
      );
      // E8-03: the token has no email; the login answer has it.
      store.dispatch(rememberEmail({ id: String(user.id), email: user.email }));

      // ----------------------------------------------
      // UTILIZADOR ATUAL
      // ----------------------------------------------

      await SecureStore.setItemAsync(
        "current_user",
        JSON.stringify(user)
      );

      return {
        success: true,
      };
    } catch (error) {
      return handleError(
        error,
        "login"
      );
    }
  },

  // ====================================================
  // CONFIRM EMAIL
  // ====================================================

  confirmEmail: async (
    token: string,
    email: string
  ): Promise<AuthResponse> => {
    try {
      // Waits for the server first (one shared check), then sends once: a write is never re-sent blindly.
      const notReady = await waitForServer();
      if (notReady) return notReady;
      const cleanedToken =
        normalizeToken(token);

      const cleanEmail =
        normalizeEmail(email);

      const response =
        await api.get(
          "/auth/confirm-email",
          {
            params: {
              token:
                cleanedToken,

              email:
                cleanEmail,
            },
          }
        );

      return {
        success: true,
        message:
          response.data?.message ??
          response.data?.Message,
      };
    } catch (error) {
      return handleError(
        error,
        "confirmEmail"
      );
    }
  },

  // ====================================================
  // RESEND EMAIL CONFIRMATION
  // ====================================================

  resendConfirmationEmail:
    async (
      email: string
    ): Promise<AuthResponse> => {
      try {
        // Waits for the server first (one shared check), then sends once: a write is never re-sent blindly.
        const notReady = await waitForServer();
        if (notReady) return notReady;
        const response =
          await api.post(
            "/auth/resend-confirmation",
            {
              email:
                normalizeEmail(
                  email
                ),

              isMobile: true,
            }
          );

        return {
          success: true,
          message:
            response.data?.message ??
            response.data?.Message,
          code: response.data?.code,
        };
      } catch (error) {
        return handleError(
          error,
          "resendConfirmationEmail"
        );
      }
    },

  // ====================================================
  // FORGOT PASSWORD
  // ====================================================

  forgotPassword:
    async (
      email: string
    ): Promise<AuthResponse> => {
      try {
        // Waits for the server first (one shared check), then sends once: a write is never re-sent blindly.
        const notReady = await waitForServer();
        if (notReady) return notReady;
        const response =
          await api.post(
            "/auth/forgot-password",
            {
              email:
                normalizeEmail(
                  email
                ),

              isMobile: true,
            }
          );

        return {
          success: true,
          message:
            response.data?.message ??
            response.data?.Message,
          code: response.data?.code,
        };
      } catch (error) {
        return handleError(
          error,
          "forgotPassword"
        );
      }
    },

  // ====================================================
  // RESET PASSWORD
  // ====================================================

  resetPassword:
    async (
      data: ResetPasswordData
    ): Promise<AuthResponse> => {
      try {
        // Waits for the server first (one shared check), then sends once: a write is never re-sent blindly.
        const notReady = await waitForServer();
        if (notReady) return notReady;
        const response =
          await api.post(
            "/auth/reset-password",
            {
              email:
                normalizeEmail(
                  data.email
                ),

              token:
                normalizeToken(
                  data.token
                ),

              password:
                data.password,

              confirmPassword:
                data.confirmPassword,
            }
          );

        return {
          success: true,
          message:
            response.data?.message ??
            response.data?.Message,
        };
      } catch (error) {
        return handleError(
          error,
          "resetPassword"
        );
      }
    },

  // ====================================================
  // LOGOUT
  // ====================================================

  logout:
    async (): Promise<void> => {
      /*
       * Avisa o backend para revogar o refresh token
       * deste dispositivo e retirar o token de push,
       * para as notificações desta conta deixarem de
       * chegar a este telemóvel.
       *
       * Sem rede, a sessão local termina na mesma.
       * A limpeza fica centralizada no tokenService.
       */
      const refreshToken =
        await tokenService.getRefreshToken();
      const expoPushToken = pushTokenState.get();

      try {
        await api.post(
          "/auth/logout",
          {
            refreshToken,
            expoPushToken,
          },
          { timeout: 5000 }
        );
      } catch (error) {
        // Sem resposta (sem rede): a revogação fica para quando houver ligação,
        // guardando só o hash do refresh token, nunca o token.
        if (refreshToken && !(error as AxiosError)?.response) {
          try {
            const pending = await readPendingLogouts();
            await writePendingLogouts([
              ...pending,
              { refreshTokenHash: await refreshTokenHash(refreshToken), expoPushToken },
            ]);
          } catch {
            // Sem armazenamento: a sessão local termina na mesma.
          }
        }

        if (__DEV__) {
          console.warn(
            "Não foi possível terminar a sessão no servidor.",
            getSafeErrorDetails(error)
          );
        }
      } finally {
        pushTokenState.set(null);
        await tokenService.clearAll();
      }
    },

  // ====================================================
  // TERMINAR SESSÃO FEITO SEM INTERNET
  // ====================================================
  //
  // Chamado no arranque: envia as revogações pendentes.
  // Fica pendente só o que não chegou ao servidor (sem rede).

  sendPendingLogouts:
    async (): Promise<void> => {
      const pending = await readPendingLogouts();
      if (pending.length === 0) return;

      const left: PendingLogout[] = [];
      for (const item of pending) {
        try {
          await api.post("/auth/offline-logout", item, { timeout: 5000 });
        } catch (error) {
          if (!(error as AxiosError)?.response) left.push(item);
        }
      }

      try {
        await writePendingLogouts(left);
      } catch {
        // Tenta de novo no próximo arranque.
      }
    },

  // ====================================================
  // LOGOUT ALL DEVICES
  // ====================================================

  logoutAllDevices:
    async (): Promise<void> => {
      try {
        await api.post(
          "/auth/logout-all"
        );
      } catch (error) {
        /*
         * Mesmo que o backend esteja indisponível,
         * o utilizador deve conseguir terminar
         * a sessão local.
         *
         * Não bloqueamos o logout por causa disso.
         */
        if (__DEV__) {
          console.warn(
            "Não foi possível terminar as sessões remotas.",
            getSafeErrorDetails(error)
          );
        }
      } finally {
        await tokenService.clearAll();
      }
    },
};

// ======================================================
// SERVIDOR DISPONÍVEL
// ======================================================

/** null when the server can take the request; otherwise the answer to give without sending anything. */
async function waitForServer(): Promise<AuthResponse | null> {
  const outcome = await serverAvailability.ensureReady();
  if (outcome === "ready") return null;
  return outcome === "offline"
    ? { success: false, code: "offline", message: i18n.t("common:errors.offline") }
    : { success: false, code: "server_unavailable", message: i18n.t("common:errors.unavailable") };
}

// ======================================================
// ERROR HANDLING
// ======================================================

function handleError(
  error: unknown,
  action: string
): AuthResponse {
  if (!axios.isAxiosError(error)) {
    return {
      success: false,
      message: i18n.t("common:errors.generic"),
    };
  }

  const axiosError =
    error as AxiosError<any>;

  // ====================================================
  // SEM RESPOSTA DO SERVIDOR
  // ====================================================
  //
  // Exemplos:
  // - Internet desligada
  // - DNS
  // - timeout
  // - servidor indisponível
  // - URL incorreto

  if (!axiosError.response) {
    if (__DEV__) {
      console.warn(
        `API error during ${action}:`,
        getSafeErrorDetails(
          axiosError
        )
      );
    }

    // The shared checker knows whether the device is offline or the server is still not answering.
    const phase = serverAvailability.getPhase();
    if (phase === "offline") {
      return { success: false, code: "offline", message: i18n.t("common:errors.offline") };
    }
    if (phase === "unavailable") {
      return { success: false, code: "server_unavailable", message: i18n.t("common:errors.unavailable") };
    }

    if (
      axiosError.code ===
      "ECONNABORTED"
    ) {
      return {
        success: false,
        code: "timeout",
        message: i18n.t("common:errors.timeout"),
      };
    }

    return {
      success: false,
      code: "network_error",
      message: i18n.t("common:errors.network"),
    };
  }

  // ====================================================
  // RESPOSTA DO BACKEND
  // ====================================================

  const responseData =
    axiosError.response.data;

  const errors =
    extractErrors(
      responseData?.errors
    );

  // Server starting or briefly without its database: nothing was done, say so without technical detail.
  if (
    axiosError.response.status === 503 &&
    (responseData?.code === "server_starting" || responseData?.code === "server_unavailable")
  ) {
    return { success: false, code: "server_unavailable", message: i18n.t("common:errors.unavailable") };
  }

  // Recovery and resend limits: a stable code, the same whether or not the address has an account.
  if (responseData?.code === "too_many_requests") {
    return {
      success: false,
      code: "too_many_requests",
      message: i18n.t("auth:errors.tooManyEmailRequests"),
    };
  }

  // Administrative suspension: a stable code from the server; the app writes its own translated text.
  if (responseData?.code === "account_suspended") {
    return {
      success: false,
      code: "account_suspended",
      suspendedUntil: responseData.suspendedUntil ?? null,
      message: typeof responseData.message === "string" ? responseData.message : "",
    };
  }

  const serverMessage =
    typeof responseData?.message ===
    "string"
      ? responseData.message
      : typeof responseData?.Message ===
          "string"
        ? responseData.Message
        : typeof responseData?.error ===
            "string"
          ? responseData.error
          : undefined;

  // The server's own text is written in Portuguese: shown as is only in Portuguese, and never when it looks
  // technical; otherwise a translated message for the action. Codes are still detected from the server's text.
  const serverText =
    errors?.[0] ??
    serverMessage;

  // Recovery and resend never show the server's text: it is English and must not tell accounts apart.
  const showServerText =
    !OWN_TEXT_ACTIONS.has(action) &&
    !!serverText &&
    (i18n.language ?? "").startsWith("pt") &&
    !isTechnicalText(serverText);

  const message =
    showServerText
      ? serverText!
      : getDefaultErrorMessage(
          axiosError.response.status,
          action
        );

  // ERR01: the API's stable code decides (email_not_confirmed, invalid_credentials, email_taken, username_taken,
  // invalid_username, password_rules, content_filter, invalid_token, legal_stale…); never its wording.
  const code: string | undefined =
    typeof responseData?.code === "string" && responseData.code ? responseData.code
      : axiosError.response.status === 401 ? "unauthorized"
      : axiosError.response.status === 403 ? "forbidden"
      : axiosError.response.status >= 500 ? "server_error"
      : undefined;

  if (__DEV__) {
    console.warn(
      `API error during ${action}:`,
      {
        status:
          axiosError.response
            .status,

        code,

        message,
      }
    );
  }

  return {
    success: false,
    message:
      message.trim(),
    code,
    errors,
  };
}

// Actions whose messages always come from the app's own texts.
const OWN_TEXT_ACTIONS = new Set([
  "forgotPassword",
  "resendConfirmationEmail",
]);

// ======================================================
// DEFAULT ERROR MESSAGES
// ======================================================

function getDefaultErrorMessage(
  status: number,
  action: string
): string {
  switch (status) {
    case 401:
      return i18n.t("auth:errors.unauthorized");

    case 403:
      return i18n.t("common:errors.forbidden");

    case 404:
      return i18n.t("common:errors.notFound");

    case 409:
      return i18n.t("common:errors.conflict");

    case 429:
      return i18n.t("common:errors.tooMany");

    default:
      if (status >= 500) {
        return i18n.t("common:errors.server");
      }

      return getBadRequestMessage(
        action
      );
  }
}

function getBadRequestMessage(
  action: string
): string {
  switch (action) {
    case "login":
    case "register":
    case "forgotPassword":
    case "resetPassword":
    case "confirmEmail":
    case "resendConfirmationEmail":
      return i18n.t(`auth:errors.${action}`);

    default:
      return i18n.t("common:errors.invalid");
  }
}

// ======================================================
// SAFE DEBUG INFO
// ======================================================

function getSafeErrorDetails(
  error: unknown
) {
  if (
    !axios.isAxiosError(error)
  ) {
    return {
      message:
        "Unknown error",
    };
  }

  /*
   * Nunca devolvemos:
   * - Authorization
   * - access token
   * - refresh token
   * - password
   */

  return {
    message:
      error.message,

    code:
      error.code,

    status:
      error.response?.status,

    baseURL:
      error.config?.baseURL,

    url:
      error.config?.url,

    method:
      error.config?.method,
  };
}