// The app's single server-availability checker (see serverAvailability.ts), wired to the network and app state.
import axios, { isCancel } from "axios";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { AppState } from "react-native";
import getEnvVars from "../constants/env";
import { createServerAvailability, type ReadyProbe } from "./serverAvailability";

const { API_URL } = getEnvVars();
const PROBE_TIMEOUT_MS = 6000;

const online = (state: NetInfoState) => state.isConnected === true && state.isInternetReachable !== false;

/** Retry-After in seconds (the API's form) or as an HTTP date. */
export function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

export async function probeReady(signal: AbortSignal): Promise<ReadyProbe> {
  try {
    // A plain axios call: no auth header, no refresh, no retry interceptors.
    const res = await axios.get(`${API_URL}/health/ready`, { signal, timeout: PROBE_TIMEOUT_MS, validateStatus: () => true, headers: { Accept: "application/json" } });
    // 404: an API without the health endpoints cannot say, so it does not hold the app back.
    if (res.status === 200 || res.status === 404) return { kind: "ready" };
    if (res.status === 503) return { kind: "starting", retryAfterMs: parseRetryAfter(res.headers?.["retry-after"]) };
    return { kind: "starting" };
  } catch (error) {
    if (isCancel(error)) throw error;
    return { kind: "noAnswer" };
  }
}

export const serverAvailability = createServerAvailability({
  probe: probeReady,
  isOnline: async () => online(await NetInfo.fetch()),
  onBackOnline: listener => NetInfo.addEventListener(state => { if (online(state)) listener(); }),
  sleep: (ms, signal) => new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); reject(Object.assign(new Error("aborted"), { name: "AbortError" })); }, { once: true });
  }),
  now: () => Date.now(),
});

/** Checks as soon as the app opens; pauses in the background and checks again (only if needed) when it returns. */
export function startServerAvailability(): () => void {
  serverAvailability.start();
  const subscription = AppState.addEventListener("change", state => {
    if (state === "active") serverAvailability.resume();
    else if (state === "background") serverAvailability.pause();
  });
  return () => subscription.remove();
}
