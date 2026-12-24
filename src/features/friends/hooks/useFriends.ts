import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import { isOfflineError } from "@/src/services/networkError";

import {
  FriendLite,
  getMyFriends,
} from "../services/friendshipService";

const CACHE_TTL_MS = 5 * 60 * 1000;
let cachedFriends: FriendLite[] | null = null;
let cachedAt = 0;
let cachedToken: string | null = null;

// Lists already on screen (e.g. the Perfil tab, which stays mounted) reload when the friends change elsewhere:
// blocking someone or removing a friend must not leave them in a list or its count.
const mountedLists = new Set<() => void>();

/** On sign-out: drop the cached list without reloading the lists on screen (there is no account to load for). */
export function forgetFriendsCache() {
  cachedFriends = null;
  cachedAt = 0;
  cachedToken = null;
}

export function invalidateFriendsCache() {
  cachedFriends = null;
  cachedAt = 0;
  cachedToken = null;
  mountedLists.forEach(reload => reload());
}

export function useFriends() {
  const { t } = useTranslation("friends");

  const [friends, setFriends] = useState<FriendLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // E8-01: a failed reload keeps this account's last list (`stale`) and says whether the network was missing.
  const [offline, setOffline] = useState(false);
  const [stale, setStale] = useState(false);

  const refetch = useCallback(async (force = true) => {
    let sameAccount = false;
    try {
      setLoading(true);
      setError(null);
      setOffline(false);
      setStale(false);
      const token = await SecureStore.getItemAsync("secure_token");
      sameAccount = !!token && token === cachedToken;
      if (!force && token && token === cachedToken && cachedFriends && Date.now() - cachedAt < CACHE_TTL_MS) {
        setFriends(cachedFriends);
        return;
      }
      if (!sameAccount) setFriends([]);

      const data = await getMyFriends();
      // An in-flight request must not repopulate another account's cache.
      if (token !== await SecureStore.getItemAsync("secure_token")) return;

      setFriends(data ?? []);
      cachedFriends = data ?? [];
      cachedAt = Date.now();
      cachedToken = token;
    } catch (error) {
      console.error(
        "Erro ao carregar amigos:",
        error
      );

      const keep = sameAccount && cachedFriends ? cachedFriends : null;
      setFriends(keep ?? []);
      setStale(!!keep?.length);
      setOffline(isOfflineError(error));
      setError(isOfflineError(error) ? t("common:errors.network") : t("errors.load"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refetch(true);
  }, [refetch]);

  useEffect(() => {
    const reload = () => { void refetch(true); };
    mountedLists.add(reload);
    return () => { mountedLists.delete(reload); };
  }, [refetch]);

  return {
    friends,
    loading,
    error,
    offline,
    stale,
    refetch,
  };
}
