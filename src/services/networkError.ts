import axios from "axios";

/**
 * E8-01: no answer at all (no network, server unreachable) — not a refusal, a timeout or a cancellation. Also accepts
 * the serialized error of a Redux thunk (`{ code }`).
 */
export function isOfflineError(error: unknown): boolean {
  const e = error as any;
  if (!e || axios.isCancel(e)) return false;
  if (e.isAxiosError) return !e.response && e.code !== "ECONNABORTED";
  return e.code === "ERR_NETWORK";
}
