import { GameSessionPlayer } from "./GameSessionPlayer";
import { MatchDto } from "../../matches/types/MatchForm";

export type GameSessionStatus = "Upcoming" | "Active" | "Closed" | "Cancelled";

export interface GameSession {
  id: string;
  name: string;

  organizerId: string;
  organizerUserName: string;

  scheduledStartDate?: string | null;

  /**
   * Data limite para os convidados responderem.
   * Se null, usa scheduledStartDate como limite.
   */
  responseDeadline?: string | null;

  /** Data efectiva de deadline (responseDeadline ?? scheduledStartDate) */
  effectiveDeadline?: string | null;

  startDate?: string | null;
  endDate?: string | null;
  /** SESS-ESQ01: until when a forgotten match can still be registered in this ended session. */
  lateRegistrationUntil?: string | null;

  /** Hora a que termina sozinha: 24 h após a hora marcada, ou a escolhida pelo organizador. */
  autoCloseAt?: string | null;
  /** Limite para prolongar: 48 h após a hora marcada. */
  latestCloseAt?: string | null;
  closeTimeChosen?: boolean;
  closedAutomatically?: boolean;

  location?: string | null;

  /** Jogo previsto (opcional); não limita os jogos registados na sessão. */
  plannedGameId?: string | null;
  plannedGameName?: string | null;
  plannedGameImageUrl?: string | null;

  /** Upcoming | Active | Closed | Cancelled */
  status: GameSessionStatus;

  /** Número de aceitações além do organizer */
  acceptedGuestCount?: number;
  /** False when the reader's pending invitation can no longer be accepted (the app shows a neutral text). */
  inviteAvailable?: boolean;

  players: GameSessionPlayer[];
  /** Who left or was removed; sessionService merges them into `players` (SESS-COMPAT01). */
  formerPlayers?: GameSessionPlayer[];
  /** Only in the detail; the list leaves it empty. */
  matches: MatchDto[];
  /** S-LIST02: matches the reader played in this session, counted by the API (zero included), in the list and the detail. */
  matchCount?: number;

  /** legado — não usar em código novo */
  isActive?: boolean;
  isCancelled?: boolean;
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

/** The reader's matches in the session: the API count, or the loaded matches for an older answer. */
export const sessionMatchCount = (s: Pick<GameSession, "matchCount" | "matches">): number => s.matchCount ?? s.matches?.length ?? 0;

export const gameSessionGuards = {
  isActive:    (s: GameSession) => s.status === "Active",
  isUpcoming:  (s: GameSession) => s.status === "Upcoming",
  isClosed:    (s: GameSession) => s.status === "Closed",
  isCancelled: (s: GameSession) => s.status === "Cancelled",
  /** Matches can be registered: while it runs, or a forgotten one within 48 h of its end. */
  acceptsMatches: (s: GameSession, now = Date.now()) => s.status === "Active" || (s.status === "Closed" && !!s.lateRegistrationUntil && new Date(s.lateRegistrationUntil).getTime() > now),
};
