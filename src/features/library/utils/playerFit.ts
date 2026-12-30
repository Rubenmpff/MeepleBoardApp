/**
 * Phase 3 — the BGG community's player-count recommendation in filters, cards and «Escolher um jogo».
 *
 * The API stores the raw votes and the conclusions with the rules approved in October (at least 10 votes; «Melhor com N»
 * when Best has more votes than each other answer; «Recomendado com N» when Best + Recommended > Not recommended; a tie
 * gives nothing). Here they are only read, never recomputed or guessed:
 * - «Cabe na caixa»: the publisher's range (min–max on the box).
 * - «Recomendado» / «Melhor»: the community's conclusion. A game without enough votes is judged by the box, and the
 *   screens say how many were (`byBox`).
 */
export type PlayerLevel = "box" | "recommended" | "best";
export const PLAYER_LEVELS: PlayerLevel[] = ["box", "recommended", "best"];

export interface PlayerData {
  minPlayers?: number;
  maxPlayers?: number;
  /** Player counts as BGG names them: "3", or "8+" for more than 8. */
  bestPlayers?: string[];
  recommendedPlayers?: string[];
  /** Votes in BGG's player-count poll; null/undefined when the game was not read from BGG since these data exist. */
  playerPollVotes?: number | null;
}

/** Below this many votes the API gives no conclusion (MeepleBoard criterion, not BGG's). */
export const MIN_POLL_VOTES = 10;

/** True when the community gave a conclusion we can use (enough votes and at least one recommended count). */
export const hasPlayerVotes = (g: PlayerData) =>
  (g.playerPollVotes ?? 0) >= MIN_POLL_VOTES && ((g.recommendedPlayers?.length ?? 0) > 0 || (g.bestPlayers?.length ?? 0) > 0);

/** The lowest count a BGG key stands for: "4" is 4, "8+" is 9 (more than 8). Null when it is not a count. */
const lowestOf = (key: string): number | null => {
  const m = /^(\d+)(\+)?$/.exec(key.trim());
  return m ? Number(m[1]) + (m[2] ? 1 : 0) : null;
};

/** Whether the counts cover `n` players; with `orMore` («6+», «5+»), any count from `n` up. */
export function covers(keys: string[] | undefined, n: number, orMore = false): boolean {
  return (keys ?? []).some(key => {
    const low = lowestOf(key);
    if (low == null) return false;
    if (orMore) return low >= n || key.endsWith("+");
    return key.endsWith("+") ? n >= low : low === n;
  });
}

export type Fit = "yes" | "no" | "unknown";

/** The box: the publisher's range. Unknown without min and max. */
export function boxFit(g: PlayerData, n: number, orMore = false): Fit {
  if (g.minPlayers == null && g.maxPlayers == null) return "unknown";
  const min = g.minPlayers ?? g.maxPlayers!;
  const max = g.maxPlayers ?? g.minPlayers!;
  return (orMore ? max >= n : n >= min && n <= max) ? "yes" : "no";
}

/**
 * Whether a game suits `n` players at a level. `byBox` says the community had no conclusion and the box decided.
 */
export function playerFit(g: PlayerData, n: number, level: PlayerLevel = "box", orMore = false): { fit: Fit; byBox: boolean } {
  if (level === "box" || !hasPlayerVotes(g)) return { fit: boxFit(g, n, orMore), byBox: level !== "box" };
  const keys = level === "best" ? g.bestPlayers : g.recommendedPlayers;
  return { fit: covers(keys, n, orMore) ? "yes" : "no", byBox: false };
}

/** What the community says for `n` players: «best», «recommended» or nothing (also without enough votes). */
export function communityVerdict(g: PlayerData, n: number, orMore = false): "best" | "recommended" | null {
  if (!hasPlayerVotes(g)) return null;
  if (covers(g.bestPlayers, n, orMore)) return "best";
  if (covers(g.recommendedPlayers, n, orMore)) return "recommended";
  return null;
}

/** "3", "6, 8", "3–4" or "4–8+": consecutive counts joined into ranges, as BGG writes them. */
export function formatCounts(keys: string[] | undefined): string {
  const items = (keys ?? []).map(k => ({ key: k, low: lowestOf(k) })).filter((x): x is { key: string; low: number } => x.low != null)
    .sort((a, b) => a.low - b.low);
  const parts: string[] = [];
  let i = 0;
  while (i < items.length) {
    let j = i;
    while (j + 1 < items.length && items[j + 1].low === items[j].low + 1) j++;
    parts.push(j > i ? `${items[i].key}–${items[j].key}` : items.slice(i, j + 1).map(x => x.key).join(", "));
    i = j + 1;
  }
  return parts.join(", ");
}
