import { useEffect, useState } from "react";
import gameService, { type SearchSortOption, type SuggestionSummary } from "../services/gameService";

type Options = { isExpansion?: boolean; playerCount?: number; minBggRating?: number; sort?: SearchSortOption };

// FILT-TOTAL01: how many games the search finds for the query and the applied filters, counted by the API with the same
// criteria as the pages, and what it could not do (BGG not reached, filters or orders BGG's search cannot answer).
// Null while unknown (short query, offline, loading or failed) so nothing is ever estimated.
export function useSuggestionSummary(query: string, options: Options, enabled: boolean, delayMs = 450): SuggestionSummary | null {
  const [summary, setSummary] = useState<SuggestionSummary | null>(null);
  const { isExpansion, playerCount, minBggRating, sort } = options;
  useEffect(() => {
    setSummary(null);
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      gameService.getSuggestionsSummary(query, { isExpansion, playerCount, minBggRating, sort }, { signal: controller.signal })
        .then(value => { if (!controller.signal.aborted) setSummary(value); })
        .catch(() => { if (!controller.signal.aborted) setSummary(null); });
    }, delayMs);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, isExpansion, playerCount, minBggRating, sort, enabled, delayMs]);
  return summary;
}

/** The total alone (null while unknown). */
export function useSuggestionTotal(query: string, options: Options, enabled: boolean, delayMs = 450): number | null {
  return useSuggestionSummary(query, options, enabled, delayMs)?.total ?? null;
}
