// src/features/library/utils/collectionHelpers.ts
import { UserGameLibrary, PlayedGame } from "../types/UserGameLibrary";
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { playerFit, hasPlayerVotes } from "./playerFit";

export interface CollectionEntry {
  gameId: string;
  gameName: string;
  gameImageUrl?: string;
  bggId?: number;
  averageRating?: number;
  averageWeight?: number;
  minPlayers?: number;
  maxPlayers?: number;
  /** Catalogue playing time in minutes (BGG); null/undefined when unknown, never estimated. */
  minPlayTime?: number | null;
  maxPlayTime?: number | null;
  isExpansion?: boolean;
  isCooperative?: boolean;
  supportsSoloMode?: boolean;
  /** Phase 3: BGG community player counts ("3", "8+"), poll votes (null = not read from BGG yet), categories and mechanics. */
  bestPlayers?: string[];
  recommendedPlayers?: string[];
  playerPollVotes?: number | null;
  categories?: string[];
  mechanics?: string[];
  status?: GameLibraryStatus;
  pricePaid?: number;
  timesPlayed: number;
  lastPlayedAt?: string;
  addedAt?: string;
  /** ID da entrada na biblioteca — só existe se o jogo ainda estiver lá (Tenho/Quero) */
  libraryEntryId?: string;
  /** 7.4: the owner's personal tags on this game (own collection only). */
  tagIds?: string[];
}

/**
 * Junta a biblioteca (Tenho/Quero) com os jogos "só jogados" (que já não
 * estão na biblioteca) numa única lista, sem duplicados — a fonte para o
 * separador "Todos" e para as contagens do cabeçalho.
 */
export function buildCollectionEntries(
  library: UserGameLibrary[],
  playedGames: PlayedGame[]
): CollectionEntry[] {
  const merged = new Map<string, CollectionEntry>();

  // 1º: os jogos "só jogados" — ficam como base
  for (const p of playedGames) {
    merged.set(p.gameId, {
      gameId: p.gameId,
      gameName: p.gameName,
      gameImageUrl: p.gameImageUrl,
      averageRating: p.averageRating,
      minPlayers: p.minPlayers,
      maxPlayers: p.maxPlayers,
      minPlayTime: p.minPlayTime,
      maxPlayTime: p.maxPlayTime,
      isExpansion: p.isExpansion,
      isCooperative: p.isCooperative,
      supportsSoloMode: p.supportsSoloMode,
      averageWeight: p.averageWeight ?? undefined,
      bestPlayers: p.bestPlayers,
      recommendedPlayers: p.recommendedPlayers,
      playerPollVotes: p.playerPollVotes,
      categories: p.categories,
      mechanics: p.mechanics,
      status: undefined,
      pricePaid: p.pricePaid,
      timesPlayed: p.timesPlayed,
      lastPlayedAt: p.lastPlayedAt,
      addedAt: undefined,
      libraryEntryId: undefined,
    });
  }

  // 2º: a biblioteca (Tenho/Quero) — tem SEMPRE prioridade sobre o "só jogado"
  // para o mesmo jogo, para nunca perder o estado real (bug já visto: um jogo
  // que estava em "Tenho" a aparecer como "Já jogado" por a fonte errada ganhar).
  for (const entry of library) {
    const played = merged.get(entry.gameId);
    merged.set(entry.gameId, {
      gameId: entry.gameId,
      gameName: entry.gameName,
      gameImageUrl: entry.gameImageUrl,
      bggId: entry.bggId,
      averageRating: entry.game?.averageRating,
      averageWeight: entry.game?.averageWeight ?? played?.averageWeight ?? undefined,
      minPlayers: entry.game?.minPlayers,
      maxPlayers: entry.game?.maxPlayers,
      minPlayTime: entry.game?.minPlayTime ?? played?.minPlayTime,
      maxPlayTime: entry.game?.maxPlayTime ?? played?.maxPlayTime,
      isExpansion: entry.game?.isExpansion,
      isCooperative: entry.game?.isCooperative,
      supportsSoloMode: entry.game?.supportsSoloMode,
      bestPlayers: entry.game?.bestPlayers ?? played?.bestPlayers,
      recommendedPlayers: entry.game?.recommendedPlayers ?? played?.recommendedPlayers,
      playerPollVotes: entry.game?.playerPollVotes ?? played?.playerPollVotes,
      categories: entry.game?.categories ?? played?.categories,
      mechanics: entry.game?.mechanics ?? played?.mechanics,
      status: entry.status,
      pricePaid: entry.pricePaid,
      timesPlayed: entry.totalTimesPlayed ?? played?.timesPlayed ?? 0,
      lastPlayedAt: entry.lastPlayedAt ?? played?.lastPlayedAt,
      addedAt: entry.addedAt,
      libraryEntryId: entry.id,
    });
  }

  return Array.from(merged.values());
}

/** "há 9 dias", "hoje", "ontem" */
export function formatRelativeDate(dateStr?: string): string | null {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return null;

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "hoje";
  if (diffDays === 1) return "ontem";
  if (diffDays < 30) return `há ${diffDays} dias`;
  if (diffDays < 365) return `há ${Math.floor(diffDays / 30)} meses`;
  return `há ${Math.floor(diffDays / 365)} anos`;
}

export function formatBggRating(rating?: number): string {
  if (rating == null || rating <= 0) return "Sem nota BGG";
  return rating.toFixed(1);
}

// ── Filtros ──────────────────────────────────────────────────────────────
// Between groups every filter must match; inside «modes», at least one. A game without the data a filter needs
// is left out of that filter (never treated as a match or as «no»), and unknownForFilters says how many.

export type HistoryFilter = "never" | "recent" | "stale";
/** Modes known from the catalogue. «Competitivo» is not a BGG classification, so it is not deduced. */
export type ModeFilter = "cooperative" | "solo";

/** C7: up to 30, 60, 90, 120 minutes, or more than 120; or a custom range (minimum and maximum, either optional). */
export interface DurationFilter { min?: number; max?: number }
export const DURATION_TIERS: DurationFilter[] = [{ max: 30 }, { max: 60 }, { max: 90 }, { max: 120 }, { min: 121 }];

export interface CollectionFilters {
  playerCount?: number; // "vamos ser N": 1-4, ou 5 para "5+"
  minBggRating?: number; // 7, 8, 9
  modes?: ModeFilter[];
  history?: HistoryFilter;
  duration?: DurationFilter;
  /** 7.4: personal tags (own collection only), matching any (default) or all of them. */
  tagIds?: string[];
  tagMatch?: TagMatch;
  /** Phase 5: the BGG weight, in three bands (see weightBand); several match any of them. */
  weights?: WeightBand[];
  /** Phase 3: with «Vamos ser N», how the count is judged: the box (default), or the BGG community's recommendation. */
  playerLevel?: "recommended" | "best";
  /** Phase 3: BGG categories and mechanics (original names); inside each group, any of them. */
  categories?: string[];
  mechanics?: string[];
}
export type TagMatch = "any" | "all";
export type WeightBand = "light" | "medium" | "heavy";
export const WEIGHT_BANDS: WeightBand[] = ["light", "medium", "heavy"];
/** BGG weight (1–5) in three bands: light below 2, medium from 2 to below 3, heavy from 3. Unknown when BGG has none. */
export const weightBand = (weight?: number | null): WeightBand | null =>
  weight == null || !(weight >= 1) ? null : weight < 2 ? "light" : weight < 3 ? "medium" : "heavy";

/** The game's usual length: the catalogue maximum, or its minimum when only that is known. */
export const typicalMinutes = (e: Pick<CollectionEntry, "minPlayTime" | "maxPlayTime">): number | null => {
  const v = e.maxPlayTime || e.minPlayTime;
  return v && v > 0 ? v : null;
};
export const sameDuration = (a?: DurationFilter, b?: DurationFilter) => (a?.min ?? null) === (b?.min ?? null) && (a?.max ?? null) === (b?.max ?? null);
export const isTier = (d?: DurationFilter) => !!d && DURATION_TIERS.some(t => sameDuration(t, d));

export const EMPTY_FILTERS: CollectionFilters = {};

export function countActiveFilters(filters: CollectionFilters): number {
  let count = 0;
  if (filters.playerCount != null) count++;
  if (filters.minBggRating != null) count++;
  count += filters.modes?.length ?? 0;
  if (filters.history != null) count++;
  if (filters.duration && (filters.duration.min != null || filters.duration.max != null)) count++;
  if (filters.tagIds?.length) count++;
  if (filters.weights?.length) count++;
  if (filters.categories?.length) count++;
  if (filters.mechanics?.length) count++;
  return count;
}

const knownPlayers = (e: CollectionEntry) => e.minPlayers != null || e.maxPlayers != null;

function matches(e: CollectionEntry, filters: CollectionFilters): boolean {
  if (filters.playerCount != null && playerFit(e, filters.playerCount, filters.playerLevel ?? "box", filters.playerCount === 5).fit !== "yes") return false;
  if (filters.minBggRating != null && !(e.averageRating && e.averageRating >= filters.minBggRating)) return false;
  if (filters.modes?.length) {
    const known: ModeFilter[] = [];
    if (e.isCooperative) known.push("cooperative");
    if (e.supportsSoloMode) known.push("solo");
    if (!filters.modes.some(m => known.includes(m))) return false;
  }
  if (filters.history) {
    const days = e.lastPlayedAt ? Math.floor((Date.now() - new Date(e.lastPlayedAt).getTime()) / 86400000) : null;
    if (filters.history === "never" && e.timesPlayed > 0) return false;
    if (filters.history === "recent" && (days == null || days > 30)) return false;
    if (filters.history === "stale" && (days == null || days <= 180)) return false;
  }
  if (filters.duration && (filters.duration.min != null || filters.duration.max != null)) {
    const minutes = typicalMinutes(e);
    if (minutes == null) return false;
    if (filters.duration.min != null && minutes < filters.duration.min) return false;
    if (filters.duration.max != null && minutes > filters.duration.max) return false;
  }
  if (filters.weights?.length) {
    const band = weightBand(e.averageWeight);
    if (!band || !filters.weights.includes(band)) return false;
  }
  if (filters.categories?.length && !filters.categories.some(c => e.categories?.includes(c))) return false;
  if (filters.mechanics?.length && !filters.mechanics.some(m => e.mechanics?.includes(m))) return false;
  if (filters.tagIds?.length) {
    const own = e.tagIds ?? [];
    const has = (id: string) => own.includes(id);
    if (!(filters.tagMatch === "all" ? filters.tagIds.every(has) : filters.tagIds.some(has))) return false;
  }
  return true;
}

/** Drops tags that no longer exist (deleted elsewhere) from remembered filters; the same object when nothing changes. */
export function withKnownTags(filters: CollectionFilters, known: string[]): CollectionFilters {
  if (!filters.tagIds?.length) return filters;
  const kept = filters.tagIds.filter(id => known.includes(id));
  if (kept.length === filters.tagIds.length) return filters;
  return { ...filters, tagIds: kept.length ? kept : undefined, tagMatch: kept.length > 1 ? filters.tagMatch : undefined };
}

export function applyFilters(entries: CollectionEntry[], filters: CollectionFilters): CollectionEntry[] {
  return entries.filter(e => matches(e, filters));
}

/** Read from BGG since categories, mechanics and votes are kept (before that, the game has none of them yet). */
export const bggTermsKnown = (e: CollectionEntry) => e.playerPollVotes != null;

/**
 * Games left out only because they lack the data a filter needs (player count, BGG rating, playing time, weight, or
 * categories and mechanics not read from BGG yet).
 */
export function unknownForFilters(entries: CollectionEntry[], filters: CollectionFilters): number {
  const duration = !!filters.duration && (filters.duration.min != null || filters.duration.max != null);
  const terms = !!filters.categories?.length || !!filters.mechanics?.length;
  return entries.filter(e => (filters.playerCount != null && !knownPlayers(e)) || (filters.minBggRating != null && !e.averageRating)
    || (duration && typicalMinutes(e) == null) || (!!filters.weights?.length && weightBand(e.averageWeight) == null)
    || (terms && !bggTermsKnown(e))).length;
}

/** Shown games judged by the box because the BGG community has no conclusion for them (only with a community level). */
export function judgedByBox(shown: CollectionEntry[], filters: CollectionFilters): number {
  if (filters.playerCount == null || !filters.playerLevel) return 0;
  return shown.filter(e => !hasPlayerVotes(e)).length;
}

export interface TermOption { name: string; count: number }
/** The categories or mechanics present in these games, the most frequent first (only terms already stored). */
export function termOptions(entries: CollectionEntry[], key: "categories" | "mechanics"): TermOption[] {
  const counts = new Map<string, number>();
  for (const e of entries) for (const name of new Set(e[key] ?? [])) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** BL01: the value registered counts only the games you have («Tenho»); how many of them have a price. */
export function priceSummary(entries: CollectionEntry[]) {
  const owned = entries.filter(e => e.status === GameLibraryStatus.Owned);
  const priced = owned.filter(e => e.pricePaid != null);
  // A price of 0 € is a known price (a gift, a free copy); no price stated is unknown — never counted as 0 €.
  return { total: priced.reduce((sum, e) => sum + (e.pricePaid ?? 0), 0), priced: priced.length, free: priced.filter(e => e.pricePaid === 0).length,
    unknown: owned.length - priced.length, owned: owned.length };
}

/** C2: a game to play from the filtered list — only games you have, never the one just suggested when there is another. */
export function pickToPlay(entries: CollectionEntry[], previous?: string | null, random: () => number = Math.random): CollectionEntry | null {
  const owned = entries.filter(e => e.status === GameLibraryStatus.Owned && !e.isExpansion);
  const pool = owned.length > 1 ? owned.filter(e => e.gameId !== previous) : owned;
  return pool.length ? pool[Math.floor(random() * pool.length)] : null;
}

// ── Ordenação ────────────────────────────────────────────────────────────

export type SortOption =
  | "recent_added" | "name_asc" | "bgg_rating" | "most_played" | "least_played"
  | "recently_played" | "stale_played" | "price_high" | "price_low";

export const SORT_LABELS: Record<SortOption, string> = {
  recent_added: "Adicionados recentemente",
  name_asc: "Nome A–Z",
  bgg_rating: "Nota BGG",
  most_played: "Mais jogados",
  least_played: "Menos jogados",
  recently_played: "Jogados recentemente",
  stale_played: "Não jogados há mais tempo",
  price_high: "Preço mais alto",
  price_low: "Preço mais baixo",
};

/** Opções de ordenação disponíveis, conforme o separador ativo. */
export function sortOptionsForTab(tab: "ALL" | GameLibraryStatus.Owned | GameLibraryStatus.Wishlist | "PLAYED"): SortOption[] {
  if (tab === GameLibraryStatus.Owned) {
    return ["recent_added", "name_asc", "bgg_rating", "most_played", "stale_played", "price_high", "price_low"];
  }
  if (tab === GameLibraryStatus.Wishlist) {
    return ["recent_added", "bgg_rating", "name_asc"];
  }
  if (tab === "PLAYED") {
    return ["recently_played", "most_played", "bgg_rating"];
  }
  return ["name_asc", "bgg_rating", "recent_added", "most_played"];
}

export function sortEntries(entries: CollectionEntry[], sort: SortOption): CollectionEntry[] {
  const arr = [...entries];
  const dateOrEpoch = (d?: string) => (d ? new Date(d).getTime() : 0);

  switch (sort) {
    case "recent_added":
      return arr.sort((a, b) => dateOrEpoch(b.addedAt) - dateOrEpoch(a.addedAt));
    case "name_asc":
      return arr.sort((a, b) => a.gameName.localeCompare(b.gameName));
    case "bgg_rating":
      return arr.sort((a, b) => (b.averageRating ?? -1) - (a.averageRating ?? -1));
    case "most_played":
      return arr.sort((a, b) => b.timesPlayed - a.timesPlayed);
    case "least_played":
      return arr.sort((a, b) => a.timesPlayed - b.timesPlayed);
    case "recently_played":
      return arr.sort((a, b) => dateOrEpoch(b.lastPlayedAt) - dateOrEpoch(a.lastPlayedAt));
    case "stale_played":
      return arr.sort((a, b) => dateOrEpoch(a.lastPlayedAt) - dateOrEpoch(b.lastPlayedAt));
    case "price_high":
      return arr.sort((a, b) => (b.pricePaid ?? -1) - (a.pricePaid ?? -1));
    case "price_low":
      return arr.sort((a, b) => (a.pricePaid ?? Infinity) - (b.pricePaid ?? Infinity));
    default:
      return arr;
  }
}