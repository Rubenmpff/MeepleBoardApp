// src/features/games/types/MatchForm.ts
import type { DurationMethod } from "../utils/matchDuration";

import { MatchPlayerDto } from "./MatchPlayer";

/** Tipos de modo de jogo suportados */
export type MatchOutcome = "Win" | "Loss" | "Draw" | "Undefined";
export type GameMode = "SOLO" | "COOPERATIVE" | "COMPETITIVE";

/* ============================================================
   📥 Modelo usado para ENVIAR dados para o backend
   ============================================================ */
export interface MatchFormData {
  /** Idempotency key of the draft (the same in every attempt to save it). */
  clientRequestId?: string;

  gameId: string;
  gameName: string;

  /** Para match dentro de sessão de jogo */
  sessionId?: string;

  /** Para match dentro de uma campanha */
  campaignId?: string;
  /** P2: a campaign encounter — the match and its place in the campaign are saved together. */
  addToCampaign?: boolean;
  campaignSessionNumber?: number;
  campaignSessionTitle?: string;

  matchDate: string;
  winnerId?: string;
  isSoloGame: boolean;
  durationInMinutes?: number;
  /** How the duration was obtained; «Unknown» = «Não sei» (no minutes). */
  durationMethod?: DurationMethod;
  location?: string;
  scoreSummary?: string;
  /** Explicit only for new registration; old read DTOs stay unchanged. */
  scoresEnabled?: boolean;
  players: MatchPlayerDto[];
  gameMode?: GameMode;
  result?: MatchOutcome;
  resultPlayerIds?: string[];
  sharedVictoryAllowed?: boolean;
  /** Expansions of the game used in the match (EXP01). */
  expansionIds?: string[];
  /** Expansions BoardGameGeek lists for this game that are not in MeepleBoard yet; imported when saving. */
  expansionBggIds?: number[];

  // ── Diário de partida ──────────────────────────────────────────────────
  /** Avaliação pessoal (0–10). A média dá o rating pessoal do jogo. */
  personalRating?: number;

  /** «Avaliar depois»: no rating now; the match waits in the pending ratings. */
  ratingDeferred?: boolean;

  /** Notas livres — momentos épicos, estratégias, história. */
  notes?: string;

  /** Tags separadas por vírgula (ex: "épico,reviravolta,campanha"). */
  tags?: string;

  /** Justificação para modo não oficial (não conta para rankings). */
  unofficialModeJustification?: string;
}

/* ============================================================
   📤 Modelo retornado pelo backend (espelha o MatchDto C#)
   ============================================================ */
export interface MatchDto {
  /** Expansions used in the match (EXP01), in name order. */
  expansions?: { id: string; name: string; imageUrl?: string | null }[];
  /** When it was registered (a forgotten match can be registered after its session ended). */
  createdAt?: string;
  id: string;
  creatorId?: string | null;
  /** The session it was registered in, if any: who may be added are its accepted participants. */
  gameSessionId?: string | null;
  /** On the detail only: its campaign, if any: who may be added are its members. */
  campaignId?: string | null;
  matchDate: string;
  gameId: string;
  gameName: string;
  gameImageUrl?: string | null;
  winnerId?: string;
  winnerName?: string;
  isSoloGame: boolean;
  gameMode?: GameMode | null;
  result?: MatchOutcome | null;
  resultSource?: "Legacy" | "Explicit";
  resultPlayerIds?: string[] | null;
  winnerIds?: string[];
  sharedVictoryAllowed?: boolean | null;
  durationInMinutes?: number;
  /** Null for matches recorded before the question existed («método não indicado»). */
  durationMethod?: DurationMethod | null;
  location?: string;
  scoreSummary?: string;
  players: MatchPlayerDto[];

  // ── Diário de partida ──────────────────────────────────────────────────
  /** Avaliação pessoal do utilizador (0–10). */
  personalRating?: number | null;

  /** Notas livres sobre a partida. */
  personalNotes?: string | null;

  /** Tags separadas por vírgula. */
  tags?: string | null;

  /** Se true, esta partida não conta para rankings. */
  isOfficialMode?: boolean;

  /** Justificação do modo não oficial. */
  unofficialModeJustification?: string | null;

  // ── Estado do diário ──────────────────────────────────────────────────
  /**
   * Estado do diário desta partida.
   * "Open"   → à espera que todos os jogadores avaliem
   * "Closed" → fechado (manual, automático após 1 dia, ou todos avaliaram)
   */
  journalStatus?: "Open" | "Closed";

  /** Data em que o diário foi fechado. */
  closedAt?: string | null;
}

/* ============================================================
   📌 Última partida
   ============================================================ */
export interface LastMatch {
  gameMode?: GameMode | null;
  result?: MatchOutcome | null;
  winnerNames?: string[];
  name: string;
  date: string;
  winner: string;
  imageUrl?: string | null;
}