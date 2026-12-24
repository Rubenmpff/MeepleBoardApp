// C12/D8: legal documents by version, and what this account accepted (recorded on the server, never on the phone).
import api from "@/src/services/api";

export type LegalKind = "Terms" | "CommunityRules" | "Privacy";
export type LegalDocument = { id: string; kind: LegalKind; version: string; title: string; url: string; requiresAcceptance: boolean; publishedAt: string };
export type LegalStatusItem = { document: LegalDocument; accepted: boolean; acceptedAt?: string | null; acceptedVersion?: string | null };
export type LegalStatus = { documents: LegalStatusItem[]; pending: boolean };

let inFlight: Promise<LegalStatus> | null = null;

const legalService = {
  /** The current version of each document (also before signing in). */
  async current(): Promise<LegalDocument[]> { return (await api.get("/legal/current")).data ?? []; },
  /** What this account accepted, and whether a current version must be accepted now. */
  // E8-09: the legal gate and the screen that opens with it share one request instead of asking twice.
  mine(): Promise<LegalStatus> {
    inFlight ??= api.get("/legal/me").then(r => r.data as LegalStatus).finally(() => { inFlight = null; });
    return inFlight;
  },
  /** Accepts exact current versions; 409 (legal_stale) when one is no longer current. */
  async accept(documentIds: string[]): Promise<void> { await api.post("/legal/me/accept", { documentIds }); },
};

export default legalService;
