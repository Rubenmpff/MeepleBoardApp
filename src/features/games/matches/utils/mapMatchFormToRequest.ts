// src/features/games/utils/mapMatchFormToRequest.ts

import { MatchFormData, GameMode, MatchOutcome } from "../types/MatchForm";
import { MatchPlayerDto } from "../types/MatchPlayer";
import { validatePlayerScore } from "../../../users/utils/playerMappers";

export interface CreateMatchRequest {
  gameId: string;
  gameName: string;

  /** Se preenchido, match pertence a uma sessão de jogo */
  gameSessionId?: string;

  /** Campaign of the match: its members are the players allowed (outside sessions). */
  campaignId?: string;
  /** P2: the match is a campaign encounter, stored with it in this one request. */
  addToCampaign?: boolean;
  /** «Título do encontro» (with addToCampaign). */
  campaignSessionTitle?: string;

  matchDate: string;
  winnerId?: string;
  isSoloGame: boolean;
  durationInMinutes?: number;
  durationMethod?: "Measured" | "Estimated" | "Unknown" | "Pending";
  location?: string;
  scoreSummary?: string;
  scoresEnabled?: boolean;

  /** Idempotency key: a repeat returns the match already saved; the same key with other data is refused. */
  clientRequestId?: string;

  /** Apenas IDs, sem duplicados */
  playerIds: string[];
  playerScores?: { userId: string; score: number }[];

  gameMode?: GameMode;
  result?: MatchOutcome;
  resultPlayerIds?: string[];
  sharedVictoryAllowed?: boolean;
  /** Expansions of the game used in the match; only compatible ones are accepted. */
  expansionIds?: string[];
  /** Expansions not in MeepleBoard yet, by BGG id (listed by BGG for this game); imported when the match is saved. */
  expansionBggIds?: number[];

  // ── Diário de partida ──────────────────────────────────────────────────
  /** Avaliação pessoal (0–10). */
  personalRating?: number;

  /** «Avaliar depois» (no rating now). */
  ratingDeferred?: boolean;

  /** Notas livres sobre a partida. */
  notes?: string;

  /** Tags separadas por vírgula. */
  tags?: string;

  /** Justificação para modo não oficial (não conta para rankings). */
  unofficialModeJustification?: string;
}

function uniq(ids: string[]) {
  return Array.from(new Set(ids));
}

function normalizeId(v?: string | null) {
  const s = (v ?? "").trim();
  return s.length ? s : null;
}

function extractPlayerIds(players: MatchPlayerDto[] | undefined): string[] {
  if (!players?.length) return [];
  const ids = players
    .map((p) => normalizeId(p.userId))
    .filter((x): x is string => !!x);
  return uniq(ids);
}

function inferWinnerId(form: MatchFormData): string | undefined {
  if (form.result !== undefined) {
    if (form.result !== "Win" || form.gameMode === "COOPERATIVE") return undefined;
    if (form.gameMode === "SOLO") return form.players[0]?.userId;
    return form.resultPlayerIds?.length === 1 ? form.resultPlayerIds[0] : undefined;
  }
  if (form.isSoloGame) return undefined;

  const direct = normalizeId(form.winnerId);
  if (direct) return direct;

  const inferred = form.players?.find((p) => p.isWinner)?.userId;
  return normalizeId(inferred) ?? undefined;
}

/**
 * Converte o modelo da UI (MatchFormData) num payload de API.
 * - Extrai playerIds de players[]
 * - Infere winnerId por isWinner se não vier direto
 * - Garante winnerId ∈ playerIds (quando existe)
 * - Mapeia sessionId → gameSessionId
 * - Inclui campos de diário (personalRating, notes, tags)
 * - Inclui justificação de modo não oficial
 */
export function mapMatchFormToRequest(form: MatchFormData): CreateMatchRequest {
  const playerIds = extractPlayerIds(form.players);
  const winnerId = inferWinnerId(form);
  if (form.result !== undefined && (form.resultPlayerIds ?? []).some(id => !playerIds.includes(id))) {
    throw new Error("A seleção de resultado deve conter participantes da partida.");
  }
  const playerScores = form.scoresEnabled === false ? [] : form.players.flatMap((player) => {
    if (player.score == null) {
      if (form.scoresEnabled) throw new Error("Indica a pontuação de todos os jogadores.");
      return [];
    }
    validatePlayerScore(player.score);
    const userId = normalizeId(player.userId);
    if (!userId) throw new Error("O participante da pontuação é inválido.");
    return [{ userId, score: player.score }];
  });

  const finalPlayerIds =
    form.result === undefined && winnerId && !playerIds.includes(winnerId)
      ? uniq([...playerIds, winnerId])
      : playerIds;

  return {
    gameId: form.gameId,
    gameName: form.gameName,

    gameSessionId: normalizeId(form.sessionId) ?? undefined,
    campaignId: normalizeId(form.campaignId) ?? undefined,
    addToCampaign: form.addToCampaign || undefined,
    campaignSessionTitle: form.addToCampaign ? form.campaignSessionTitle?.trim() || undefined : undefined,

    matchDate: form.matchDate,
    winnerId,

    isSoloGame: form.isSoloGame,
    durationInMinutes: form.durationInMinutes,
    durationMethod: form.durationMethod,
    location: form.location?.trim() || undefined,
    scoreSummary: form.scoreSummary?.trim() || undefined,

    clientRequestId: form.clientRequestId,
    scoresEnabled: form.scoresEnabled,
    playerIds: finalPlayerIds,
    playerScores: playerScores.length ? playerScores : undefined,

    gameMode: form.gameMode,
    result: form.result,
    resultPlayerIds: form.resultPlayerIds,
    sharedVictoryAllowed: form.sharedVictoryAllowed,
    expansionIds: form.expansionIds?.length ? form.expansionIds : undefined,
    expansionBggIds: form.expansionBggIds?.length ? form.expansionBggIds : undefined,

    // ── Diário ─────────────────────────────────────────────────────────
    personalRating: form.personalRating,
    ratingDeferred: form.ratingDeferred || undefined,
    notes: form.notes?.trim() || undefined,
    tags: form.tags?.trim() || undefined,

    // ── Modo não oficial ────────────────────────────────────────────────
    unofficialModeJustification: form.unofficialModeJustification?.trim() || undefined,
  };
}
