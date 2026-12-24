import { useEffect, useState } from "react";
import gameService, { type SearchSortOption } from "../services/gameService";

type Options = { isExpansion?: boolean; playerCount?: number; minBggRating?: number; sort?: SearchSortOption };

// FILT-TOTAL01: how many games Descobrir finds for the query and the applied filters, counted by the API with the same
// criteria as the pages. Null while unknown (short query, offline, loading or failed) so nothing is ever estimated.
export function useSuggestionTotal(query: string, options: Options, enabled: boolean, delayMs = 450): number | null {
  const [total, setTotal] = useState<number | null>(null);
  const { isExpansion, playerCount, minBggRating, sort } = options;
  useEffect(() => {
    setTotal(null);
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      gameService.getSuggestionsTotal(query, { isExpansion, playerCount, minBggRating, sort }, { signal: controller.signal })
        .then(value => { if (!controller.signal.aborted) setTotal(value); })
        .catch(() => { if (!controller.signal.aborted) setTotal(null); });
    }, delayMs);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, isExpansion, playerCount, minBggRating, sort, enabled, delayMs]);
  return total;
}
