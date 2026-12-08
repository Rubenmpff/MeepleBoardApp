/**
 * The match being registered, shared by the quick and the full registration: the same draft, the same result rules,
 * the same validation and the same request. The quick registration hands its draft to the full one («Pontos, duração e
 * avaliação») so nothing typed is lost.
 *
 * Rules (decisions): the result is always chosen, never computed from scores; solo has one participant and never
 * happens in a session; a competitive draw needs two players; more than one winner is a shared victory and must be
 * confirmed; cooperative and solo results apply to everyone.
 */
import { v4 as uuidv4 } from "uuid";
import type { Game } from "../../catalog/types/Game";
import type { GameMode as UiMode } from "../../catalog/types/GameSuggestion";
import type { PlayerState } from "../../../users/types/PlayerState";
import type { GameMode, MatchFormData, MatchOutcome } from "../types/MatchForm";

export type SoloResult = "player_win" | "game_win" | "draw" | "none";
export type TeamResult = "win" | "loss" | "draw" | null;
export type CompetitiveResult = "Win" | "Draw" | "Undefined";

export type MatchDraft = {
  game: Game | null;
  mode: UiMode;
  /** Participants, the person registering included; isWinner marks the selected winners (or the tied players). */
  players: PlayerState[];
  competitiveResult: CompetitiveResult;
  soloResult: SoloResult;
  teamResult: TeamResult;
  sharedVictoryAllowed: boolean;
  /** Expansions of the game used in the match (EXP01); cleared when the game changes. */
  expansions: Pick<Game, "id" | "name">[];
  matchDate: Date;
  sessionId?: string;
  /**
   * Idempotency key of this draft: made once, kept by the quick and the full registration and sent in every attempt to
   * save it, so a retry after a lost response returns the match already saved instead of a second one.
   */
  requestId: string;
};

export const newRequestId = (): string => uuidv4();

export const emptyDraft = (sessionId?: string, game: Game | null = null): MatchDraft => ({
  game, mode: "multiplayer", players: [], competitiveResult: "Win", soloResult: "none", teamResult: null,
  sharedVictoryAllowed: false, expansions: [], matchDate: new Date(), sessionId, requestId: newRequestId(),
});

/** The chosen result as the API stores it, and who it applies to. */
export function draftResult(d: Pick<MatchDraft, "mode" | "players" | "competitiveResult" | "soloResult" | "teamResult">) {
  const solo = d.mode === "solo", team = d.mode === "cooperative";
  const result: MatchOutcome = solo
    ? d.soloResult === "player_win" ? "Win" : d.soloResult === "game_win" ? "Loss" : d.soloResult === "draw" ? "Draw" : "Undefined"
    : team ? d.teamResult === "win" ? "Win" : d.teamResult === "loss" ? "Loss" : d.teamResult === "draw" ? "Draw" : "Undefined"
    : d.competitiveResult;
  const resultPlayerIds = !solo && !team && result !== "Undefined" ? d.players.filter(p => p.isWinner).map(p => p.id) : [];
  const outcomeFor = (id: string): MatchOutcome => solo || team || result === "Undefined" ? result : resultPlayerIds.includes(id) ? result : "Loss";
  return { result, resultPlayerIds, outcomeFor };
}

export type DraftProblem = "game" | "twoPlayers" | "sessionNoSolo" | "selectWinner" | "twoDrawPlayers" | "sharedRequired" | "date";

/** Participants: exactly one in solo, at least two otherwise; never solo in a session. */
export function participantsProblem(d: Pick<MatchDraft, "mode" | "players" | "sessionId">): DraftProblem | null {
  if (d.sessionId && d.mode === "solo") return "sessionNoSolo";
  const distinct = new Set(d.players.map(p => p.id).filter(Boolean)).size;
  return (d.mode === "solo" ? distinct === 1 : distinct >= 2) ? null : "twoPlayers";
}

/** The result needs its players: one winner (or confirmed shared victory), two tied players for a draw. */
export function resultProblem(d: Pick<MatchDraft, "mode" | "players" | "competitiveResult" | "soloResult" | "teamResult" | "sharedVictoryAllowed">): DraftProblem | null {
  if (d.mode !== "multiplayer") return null;
  const { result, resultPlayerIds } = draftResult(d);
  if (result === "Undefined") return null;
  if (resultPlayerIds.length < (result === "Draw" ? 2 : 1)) return result === "Draw" ? "twoDrawPlayers" : "selectWinner";
  if (result === "Win" && resultPlayerIds.length > 1 && !d.sharedVictoryAllowed) return "sharedRequired";
  return null;
}

/** Everything the quick registration checks before saving (the full one adds scores, rating and duration). */
export function draftProblem(d: MatchDraft): DraftProblem | null {
  if (!d.game) return "game";
  const date = d.matchDate.getTime();
  return participantsProblem(d) ?? resultProblem(d) ?? (!Number.isFinite(date) || date > Date.now() + 60000 ? "date" : null);
}

const apiMode = (mode: UiMode): GameMode => mode === "solo" ? "SOLO" : mode === "cooperative" ? "COOPERATIVE" : "COMPETITIVE";

/**
 * The request for a draft. The quick registration leaves the rating for later («Avaliar depois») and the duration
 * «por indicar»; the full registration passes what was filled in.
 */
export function draftToForm(d: MatchDraft, extra: Partial<MatchFormData> = {}): MatchFormData {
  if (!d.game) throw new Error("game");
  const { result, resultPlayerIds, outcomeFor } = draftResult(d);
  const competitive = d.mode === "multiplayer";
  return {
    gameId: d.game.id, gameName: d.game.name, matchDate: d.matchDate.toISOString(),
    isSoloGame: d.mode === "solo", gameMode: apiMode(d.mode), result, resultPlayerIds,
    sharedVictoryAllowed: competitive && result === "Win" && d.sharedVictoryAllowed,
    players: d.players.map(p => ({ userId: p.id, userName: p.username, isWinner: outcomeFor(p.id) === "Win", outcome: outcomeFor(p.id) })),
    sessionId: d.sessionId || undefined,
    expansionIds: (d.expansions ?? []).map(e => e.id),
    clientRequestId: d.requestId,
    ...extra,
  };
}

/** Quick registration: no scores, rating later, duration «por indicar». */
export const quickForm = (d: MatchDraft): MatchFormData =>
  draftToForm(d, { scoresEnabled: false, ratingDeferred: true, durationMethod: "Pending" });

/** You first, then anyone already chosen (a friend from their profile); never twice. */
export function startingPlayers(me: { id: string; userName: string } | undefined, chosen: { id: string; userName: string }[] = []) {
  return [...(me ? [me] : []), ...chosen.filter(p => p.id !== me?.id)].map(p => ({ id: p.id, username: p.userName, isWinner: false }));
}
