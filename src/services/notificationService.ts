// src/services/notificationService.ts
//
// Serviço de notificações push via Expo Notifications.
//
// Fluxo:
//   1. App abre → registerForPushNotificationsAsync() obtém o token
//   2. Token é enviado ao backend → guardado no User.ExpoPushToken
//   3. Backend envia notificações quando há eventos relevantes
//   4. App recebe e navega para o ecrã correto

import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import api from "./api";
import { pushTokenState } from "./pushTokenState";

// ── Configuração global de como as notificações aparecem ────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ── Regista o dispositivo e obtém o token ───────────────────────────────────

/**
 * NOT01: at launch (`ask` false) only a permission already given is used; the system question is asked in context
 * (see notificationPermission.ts) or from Definições.
 */
export async function registerForPushNotificationsAsync(ask = false): Promise<string | null> {
  // Notificações push só funcionam em dispositivos físicos
  if (!Device.isDevice) {
    console.log("ℹ️ Push notifications não disponíveis no emulador.");
    return null;
  }

  // Verifica e pede permissão
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    if (!ask) return null;
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    console.log("⚠️ Permissão de notificações negada.");
    return null;
  }

  // Obtém o Expo Push Token
  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    if (!projectId) {
      console.warn("⚠️ Expo projectId não encontrado. Configura o eas.projectId no app.json.");
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData.data;

    console.log("✅ Expo Push Token obtido:", token);

    // Configuração específica para Android
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "MeepleBoard",
        // eslint-disable-next-line import/namespace -- exported through a type re-export the import plugin does not follow; TypeScript checks it
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    return token;
  } catch (err) {
    console.error("❌ Erro ao obter Expo Push Token:", err);
    return null;
  }
}

// ── Envia o token ao backend ─────────────────────────────────────────────────

export async function syncPushTokenWithBackend(token: string): Promise<void> {
  try {
    await api.post("/users/push-token", { expoPushToken: token });
    pushTokenState.set(token);
    console.log("✅ Push token sincronizado com o backend.");
  } catch (err) {
    // Silencioso — não deve bloquear o utilizador
    console.warn("⚠️ Erro ao sincronizar push token:", err);
  }
}

// ── Inicializa notificações (chama no _layout.tsx) ───────────────────────────

export async function initPushNotifications(): Promise<void> {
  const token = await registerForPushNotificationsAsync(false);
  if (token) {
    await syncPushTokenWithBackend(token);
  }
}

/** Asks the system (when it may still ask) and registers the token; the resulting permission. */
export async function enablePushNotifications(): Promise<"granted" | "denied" | "undetermined"> {
  const token = await registerForPushNotificationsAsync(true);
  if (token) await syncPushTokenWithBackend(token);
  return (await Notifications.getPermissionsAsync()).status as "granted" | "denied" | "undetermined";
}

export async function pushPermissionStatus(): Promise<"granted" | "denied" | "undetermined"> {
  return (await Notifications.getPermissionsAsync()).status as "granted" | "denied" | "undetermined";
}

// ── Handlers de notificação recebida ─────────────────────────────────────────

export type NotificationData = {
  type: "match_created" | "journal_entry_added" | "journal_closed" | "campaign_invite" | "friend_request" | "friend_accepted" | "session_invite" | "session_update";
  matchId?: string;
  campaignId?: string;
  userId?: string;
  sessionId?: string;
};

/**
 * Retorna a rota para navegar quando o utilizador carrega na notificação.
 */
export function getRouteFromNotification(data: NotificationData): string | null {
  switch (data.type) {
    case "match_created":
    case "journal_entry_added":
    case "journal_closed":
      if (data.matchId)
        return `/(app)/games/matches/${data.matchId}/journal`;
      return "/(app)/games/pending-journal";

    case "campaign_invite":
      return "/(app)/games/campaigns";

    case "friend_request":
      return "/(app)/friends/requests";

    case "friend_accepted":
      return data.userId ? `/(app)/friends/${data.userId}` : "/(app)/friends";

    case "session_invite":
    case "session_update":
      return data.sessionId ? `/(app)/games/sessions/${data.sessionId}` : "/(app)/games/sessions";

    default:
      return null;
  }
}