// src/features/games/hooks/usePendingJournal.ts

import { useCallback, useEffect, useState } from "react";
import matchService from "../services/matchService";
import { MatchDto } from "../types/MatchForm";

export function usePendingJournal() {
  const [count, setCount] = useState(0);
  // The most recent match still to rate (Início → «Avaliar agora»).
  const [latest, setLatest] = useState<MatchDto | null>(null);
  const [loading, setLoading] = useState(false);
  // E8-01: a failed check keeps the last count (it is not «nothing to rate») and says it failed.
  const [error, setError] = useState<unknown>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      const matches = await matchService.getPendingJournalMatches();
      setCount(matches.length);
      setLatest([...matches].sort((a, b) => Date.parse(b.matchDate) - Date.parse(a.matchDate))[0] ?? null);
      setError(null);
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { count, latest, loading, error, refetch: fetch };
}