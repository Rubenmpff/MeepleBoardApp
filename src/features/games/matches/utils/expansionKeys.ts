/**
 * Expansions of a match (EXP01) are chosen among the ones in MeepleBoard (their id) and the ones BoardGameGeek lists for
 * the game that are not imported yet (keyed «bgg:<id>» until the match is saved, when the API imports them).
 */
import type { GameSuggestion } from "../../catalog/types/GameSuggestion";

export const BGG_EXPANSION_KEY = "bgg:";

/** The key of an expansion option: its id, or «bgg:<id>» when it is not in MeepleBoard yet. Null when it has neither. */
export const expansionKey = (e: Pick<GameSuggestion, "id" | "bggId">): string | null =>
  e.id ? e.id : (e.bggId ?? 0) > 0 ? `${BGG_EXPANSION_KEY}${e.bggId}` : null;

/** What the API receives: expansions in MeepleBoard by id, the others by BGG id. */
export const expansionRequest = (chosen: { id: string }[]): { expansionIds: string[]; expansionBggIds: number[] } => ({
  expansionIds: chosen.filter(e => !e.id.startsWith(BGG_EXPANSION_KEY)).map(e => e.id),
  expansionBggIds: chosen.filter(e => e.id.startsWith(BGG_EXPANSION_KEY))
    .map(e => Number(e.id.slice(BGG_EXPANSION_KEY.length))).filter(n => Number.isInteger(n) && n > 0),
});
