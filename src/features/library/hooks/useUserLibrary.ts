import { useCallback, useEffect } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";

import { RootState } from "@/src/store/store";

import {
  addLocalEntry,
  fetchUserLibrary,
  removeLocalEntry,
} from "../store/librarySlice";
import { UserGameLibrary } from "../types/UserGameLibrary";

const NONE: UserGameLibrary[] = [];

/**
 * The signed-in person's library (Redux). E8-01: only that person's list is ever returned; a screen that mounts loads it
 * only when it is not loaded (or loading) for this account yet, unless it asks to `refresh` (the library tab). A failed
 * refresh keeps the last list: `error` says it failed, `offline` whether the network was missing.
 */
export function useUserLibrary({ refresh = false }: { refresh?: boolean } = {}) {
  const { t } = useTranslation("library");
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const me = useSelector((state: RootState) => state.auth.user?.id);

  const mine = useSelector((state: RootState) => !!me && state.library.owner === me);
  const items = useSelector((state: RootState) => state.library.items);
  const library = mine ? items : NONE;
  const loading = useSelector((state: RootState) => state.library.loading);
  const error = useSelector((state: RootState) => state.library.requested === me ? state.library.error : null);
  const offline = useSelector((state: RootState) => state.library.requested === me && state.library.errorOffline);

  const load = useCallback(async (announce: boolean) => {
    if (!me) return;
    try {
      await dispatch(fetchUserLibrary(me) as any).unwrap();
    } catch {
      if (announce) Toast.show({ type: "error", text1: t("toast.loadErrorTitle"), text2: t("toast.loadErrorDescription") });
    }
  }, [dispatch, t, me]);

  /** An explicit reload (pull to refresh, «Tentar novamente»). */
  const refetch = useCallback(() => load(true), [load]);

  const addEntry = useCallback((entry: UserGameLibrary) => dispatch(addLocalEntry(entry)), [dispatch]);
  const removeEntry = useCallback((gameId: string) => dispatch(removeLocalEntry(gameId)), [dispatch]);

  useEffect(() => {
    if (!me) return;
    const state = store.getState().library;
    const ready = state.owner === me || (state.loading && state.requested === me);
    if (refresh || !ready) void load(false);
  }, [me, refresh, load, store]);

  return {
    library,
    loading,
    error,
    offline,
    refetch,
    addLocalEntry: addEntry,
    removeLocalEntry: removeEntry,
  };
}
