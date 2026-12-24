import { useCallback, useEffect } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { RootState } from "@/src/store/store";
import { PlayedGame } from "../types/UserGameLibrary";
import { fetchPlayedGames } from "../store/librarySlice";

const NONE: PlayedGame[] = [];

/** The signed-in person's played games, with the same account and refresh rules as useUserLibrary (E8-01). */
export function usePlayedGames({ refresh = false }: { refresh?: boolean } = {}) {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const me = useSelector((state: RootState) => state.auth.user?.id);

  const mine = useSelector((state: RootState) => !!me && state.library.playedOwner === me);
  const items = useSelector((state: RootState) => state.library.playedGames);
  const playedGames = mine ? items : NONE;
  const loading = useSelector((state: RootState) => state.library.playedGamesLoading);
  const error = useSelector((state: RootState) => state.library.playedRequested === me ? state.library.playedGamesError : null);
  const offline = useSelector((state: RootState) => state.library.playedRequested === me && state.library.playedGamesOffline);

  const refetch = useCallback(() => {
    if (!me) return;
    return dispatch(fetchPlayedGames(me) as any);
  }, [dispatch, me]);

  useEffect(() => {
    if (!me) return;
    const state = store.getState().library;
    const ready = state.playedOwner === me || (state.playedGamesLoading && state.playedRequested === me);
    if (refresh || !ready) void refetch();
  }, [me, refresh, refetch, store]);

  return { playedGames, loaded: mine, loading, error, offline, refetch };
}
