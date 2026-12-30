/**
 * Phase 6 — «Escolher um jogo» (evolution of C2): fixed rules, no AI and no draw.
 *
 * Criteria are of two kinds and never mixed:
 * - «Tem de ser» (requirements): how many play (judged by the box, or — phase 3 — by the BGG community's «Recomendado» or
 *   «Melhor»; without enough votes the box decides and the screen says so) and the time there is. A game that does not
 *   meet one is left out; a game without the data a requirement needs is left out too and counted apart, never guessed.
 * - «De preferência» (preferences): mode, weight, history, and BGG categories and mechanics. They only change the order;
 *   they never leave a game out.
 *
 * The order: more preferences met first, then (with a player count) what the community says of it — «Melhor» before
 * «Recomendado» before nothing — then the BGG rating, then the game played longest ago, then the name. When
 * nothing meets the requirements, `adjustments` proposes changes to one requirement with how many games each would
 * give; nothing is applied without the person choosing it.
 */
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { CollectionEntry, typicalMinutes, weightBand, WeightBand } from "./collectionHelpers";
import { communityVerdict, hasPlayerVotes, playerFit, PlayerLevel } from "./playerFit";

/** 6 means «6 or more». */
export type PlayersChoice = 1 | 2 | 3 | 4 | 5 | 6;
export type ModePreference = "competitive" | "cooperative";
export type HistoryPreference = "stale" | "never";

export interface ChooseCriteria {
  players?: PlayersChoice;
  /** Phase 3: how the count is judged; undefined = «Cabe na caixa». */
  playersLevel?: Exclude<PlayerLevel, "box">;
  /** Minutes available; undefined = «Sem limite». */
  maxMinutes?: number;
  mode?: ModePreference;
  weight?: WeightBand;
  history?: HistoryPreference;
  /** Phase 3: BGG categories and mechanics (original names); a game with any of them meets the preference. */
  categories?: string[];
  mechanics?: string[];
}

export const EMPTY_CRITERIA: ChooseCriteria = {};
export const PLAYER_CHOICES: PlayersChoice[] = [1, 2, 3, 4, 5, 6];
export const TIME_CHOICES = [30, 60, 120, 180] as const;
/** «Esquecido»: played, but not in the last 180 days (the same line as the library's «Não jogado há muito tempo»). */
export const STALE_DAYS = 180;
export const PAGE_SIZE = 3;

export type ReasonPart =
  | { kind: "players"; min?: number; max?: number }
  | { kind: "minutes"; value: number }
  | { kind: "mode"; value: ModePreference; met: boolean }
  | { kind: "weight"; value: WeightBand | null; met: boolean }
  | { kind: "history"; timesPlayed: number; days: number | null; met: boolean }
  /** What the BGG community says of the count asked for, with the poll's votes. */
  | { kind: "community"; verdict: "best" | "recommended"; players: PlayersChoice; votes: number }
  /** The categories and mechanics asked for that the game has. */
  | { kind: "terms"; names: string[] }
  /** With «Recomendado»/«Melhor», a game the community has no conclusion for: it met the count by its box only. */
  | { kind: "byBox" };

export interface Suggestion {
  entry: CollectionEntry;
  /** Preferences met (0 to 5). */
  score: number;
  reason: ReasonPart[];
}

export interface ChooseResult {
  /** Owned base games considered (expansions and wishes are never suggested). */
  pool: number;
  suggestions: Suggestion[];
  /** Left out only because a requirement needs data the game does not have (player count or playing time). */
  unknown: number;
  /** Suggested games judged by the box because the BGG community has no conclusion (only with «Recomendado»/«Melhor»). */
  byBox: number;
}

export type Adjustment =
  | { kind: "players"; value: PlayersChoice; count: number }
  | { kind: "anyPlayers"; count: number }
  | { kind: "time"; value: number; count: number }
  | { kind: "anyTime"; count: number }
  /** Phase 3: «Aceitar recomendado» (from «Melhor») or «Aceitar cabe na caixa». */
  | { kind: "level"; value: PlayerLevel; count: number };

const DAY = 86_400_000;
const daysSince = (iso?: string, now = Date.now()) => (iso ? Math.floor((now - new Date(iso).getTime()) / DAY) : null);

/** The games that can be suggested: the ones you have, never an expansion. */
export const choosablePool = (entries: CollectionEntry[]) =>
  entries.filter(e => e.status === GameLibraryStatus.Owned && !e.isExpansion);

type Fit = "yes" | "no" | "unknown";

function playersFit(e: CollectionEntry, c: ChooseCriteria): Fit {
  if (c.players == null) return "yes";
  return playerFit(e, c.players, c.playersLevel ?? "box", c.players === 6).fit;
}

function timeFit(e: CollectionEntry, maxMinutes?: number): Fit {
  if (maxMinutes == null) return "yes";
  const minutes = typicalMinutes(e);
  if (minutes == null) return "unknown";
  return minutes <= maxMinutes ? "yes" : "no";
}

function meets(e: CollectionEntry, c: ChooseCriteria): Fit {
  const fits = [playersFit(e, c), timeFit(e, c.maxMinutes)];
  return fits.includes("no") ? "no" : fits.includes("unknown") ? "unknown" : "yes";
}

/** How many games meet the requirements (used for «Ver sugestões · N jogos servem» and for the adjustments). */
export function countMatching(entries: CollectionEntry[], c: ChooseCriteria): number {
  return choosablePool(entries).filter(e => meets(e, c) === "yes").length;
}

export function recommend(entries: CollectionEntry[], c: ChooseCriteria, now = Date.now()): ChooseResult {
  const pool = choosablePool(entries);
  let unknown = 0, byBox = 0;
  const suggestions: Suggestion[] = [];
  for (const entry of pool) {
    const fit = meets(entry, c);
    if (fit === "unknown") unknown++;
    if (fit !== "yes") continue;
    const judgedByBox = c.players != null && !!c.playersLevel && !hasPlayerVotes(entry);
    if (judgedByBox) byBox++;
    const days = daysSince(entry.lastPlayedAt, now);
    const reason: ReasonPart[] = [];
    let score = 0;
    if (entry.minPlayers != null || entry.maxPlayers != null) reason.push({ kind: "players", min: entry.minPlayers, max: entry.maxPlayers });
    const verdict = c.players != null ? communityVerdict(entry, c.players, c.players === 6) : null;
    if (verdict) reason.push({ kind: "community", verdict, players: c.players!, votes: entry.playerPollVotes ?? 0 });
    if (judgedByBox) reason.push({ kind: "byBox" });
    const minutes = typicalMinutes(entry);
    if (minutes != null) reason.push({ kind: "minutes", value: minutes });
    if (c.mode) {
      const met = c.mode === "cooperative" ? !!entry.isCooperative : !entry.isCooperative;
      if (met) score++;
      reason.push({ kind: "mode", value: c.mode, met });
    }
    if (c.weight) {
      const band = weightBand(entry.averageWeight);
      const met = band === c.weight;
      if (met) score++;
      reason.push({ kind: "weight", value: band, met });
    }
    const terms = [...(c.categories ?? []).filter(n => entry.categories?.includes(n)), ...(c.mechanics ?? []).filter(n => entry.mechanics?.includes(n))];
    if (c.categories?.length && c.categories.some(n => entry.categories?.includes(n))) score++;
    if (c.mechanics?.length && c.mechanics.some(n => entry.mechanics?.includes(n))) score++;
    if (terms.length) reason.push({ kind: "terms", names: terms });
    const played = entry.timesPlayed > 0;
    const historyMet = c.history === "never" ? !played : c.history === "stale" ? played && (days == null || days > STALE_DAYS) : false;
    if (historyMet) score++;
    // The history is always said (it is what people remember a game by); «met» only when it was asked for.
    reason.push({ kind: "history", timesPlayed: entry.timesPlayed, days: played ? days : null, met: historyMet });
    suggestions.push({ entry, score, reason });
  }
  const community = (s: Suggestion) => {
    const part = s.reason.find(p => p.kind === "community");
    return part?.kind === "community" ? (part.verdict === "best" ? 2 : 1) : 0;
  };
  suggestions.sort((a, b) =>
    b.score - a.score
    || community(b) - community(a)
    || (b.entry.averageRating ?? 0) - (a.entry.averageRating ?? 0)
    || stalenessOf(b.entry, now) - stalenessOf(a.entry, now)
    || a.entry.gameName.localeCompare(b.entry.gameName));
  return { pool: pool.length, suggestions, unknown, byBox };
}

/** Never played counts as the longest ago; otherwise the days since the last match. */
const stalenessOf = (e: CollectionEntry, now: number) => (e.timesPlayed > 0 ? daysSince(e.lastPlayedAt, now) ?? 0 : Number.MAX_SAFE_INTEGER);

/**
 * When nothing meets the requirements: one requirement changed at a time, the nearest first, each with the games it
 * would give. Only changes that give at least one game; preferences are never proposed (they never leave games out).
 */
export function adjustments(entries: CollectionEntry[], c: ChooseCriteria): Adjustment[] {
  const out: Adjustment[] = [];
  if (c.maxMinutes != null) {
    const longer = TIME_CHOICES.find(m => m > c.maxMinutes!);
    if (longer != null) {
      const count = countMatching(entries, { ...c, maxMinutes: longer });
      if (count) out.push({ kind: "time", value: longer, count });
    }
    const anyTime = countMatching(entries, { ...c, maxMinutes: undefined });
    if (anyTime && !out.some(a => a.kind === "time" && a.count === anyTime)) out.push({ kind: "anyTime", count: anyTime });
  }
  if (c.players != null && c.playersLevel) {
    // First relax how the count is judged (same count): «Melhor» → «Recomendado» → «Cabe na caixa».
    for (const value of (c.playersLevel === "best" ? ["recommended", "box"] : ["box"]) as PlayerLevel[]) {
      const count = countMatching(entries, { ...c, playersLevel: value === "box" ? undefined : (value as "recommended") });
      if (count && !out.some(a => a.kind === "level" && a.count === count)) out.push({ kind: "level", value, count });
    }
  }
  if (c.players != null) {
    for (const value of [c.players - 1, c.players + 1] as PlayersChoice[]) {
      if (value < 1 || value > 6) continue;
      const count = countMatching(entries, { ...c, players: value });
      if (count) out.push({ kind: "players", value, count });
    }
    if (!out.some(a => a.kind === "players")) {
      const count = countMatching(entries, { ...c, players: undefined });
      if (count) out.push({ kind: "anyPlayers", count });
    }
  }
  return out;
}

/** Applies a chosen adjustment (only when the person taps it). */
export function applyAdjustment(c: ChooseCriteria, a: Adjustment): ChooseCriteria {
  switch (a.kind) {
    case "time": return { ...c, maxMinutes: a.value };
    case "anyTime": return { ...c, maxMinutes: undefined };
    case "players": return { ...c, players: a.value };
    case "anyPlayers": return { ...c, players: undefined, playersLevel: undefined };
    case "level": return { ...c, playersLevel: a.value === "box" ? undefined : (a.value as "recommended" | "best") };
  }
}

/** The page of three to show; past the end it starts again from the first. */
export function pageOf<T>(items: T[], page: number, size = PAGE_SIZE): T[] {
  if (!items.length) return [];
  const pages = Math.ceil(items.length / size);
  const p = ((page % pages) + pages) % pages;
  return items.slice(p * size, p * size + size);
}

export const hasCriteria = (c: ChooseCriteria) => Object.values(c).some(v => v != null && !(Array.isArray(v) && v.length === 0));

/**
 * Phase 7 — «Para jogar» on Início: games you have that wait for you. First the ones you played most but not in the last
 * 180 days (the forgotten favourites), then the ones never played, the best BGG rating first. Empty when nothing waits.
 */
export function waitingGames(entries: CollectionEntry[], limit: number, now = Date.now()): CollectionEntry[] {
  const pool = choosablePool(entries);
  const forgotten = pool.filter(e => e.timesPlayed > 0 && (daysSince(e.lastPlayedAt, now) ?? 0) > STALE_DAYS)
    .sort((a, b) => b.timesPlayed - a.timesPlayed || a.gameName.localeCompare(b.gameName));
  const never = pool.filter(e => e.timesPlayed === 0)
    .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0) || a.gameName.localeCompare(b.gameName));
  return [...forgotten, ...never].slice(0, limit);
}
