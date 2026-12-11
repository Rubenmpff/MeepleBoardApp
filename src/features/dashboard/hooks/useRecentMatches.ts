// Início → «Recente»: the latest matches as the history shows them (result as recorded, what still waits), from the
// list that already backs the history — one small request, no separate «last match» call.
import { useCallback, useEffect, useState } from "react";
import statisticsService from "@/src/features/statistics/services/statisticsService";
import { rangeQuery } from "@/src/features/games/matches/screens/MatchHistoryScreen";
import { SupportingMatch } from "@/src/features/statistics/types/Statistics";

export const RECENT = 2;

export function useRecentMatches() {
  const [items, setItems] = useState<SupportingMatch[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);
  const fetch = useCallback(async () => {
    try {
      const page = await statisticsService.matches(rangeQuery("all", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), "all", 0, undefined, undefined, { limit: RECENT });
      setItems(page.items.slice(0, RECENT)); setTotal(page.total); setError(false);
    } catch { setError(true); setItems(current => current ?? []); }
  }, []);
  useEffect(() => { void fetch(); }, [fetch]);
  return { items, total, error, refetch: fetch };
}
