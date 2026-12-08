/**
 * A friend's collection and yours, as collection entries (the library's own shape and filters). F05: your collection
 * failing never hides theirs (it only loses «Também tens»); theirs private (403) is said as such, never as an error.
 */
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import libraryService from "@/src/features/library/services/libraryService";
import { UserGameLibrary } from "@/src/features/library/types/UserGameLibrary";
import { buildCollectionEntries, CollectionEntry } from "@/src/features/library/utils/collectionHelpers";
import { adapt } from "@/src/features/library/store/librarySlice";

export type FriendCollections = { theirs: CollectionEntry[] | null; mine: CollectionEntry[] | null; privateCollection: boolean; error: boolean; mineError: boolean; loading: boolean; reload: () => void };

// The API's entries go through the library's own adapter (players, playing time, modes). A friend's price paid is
// theirs alone: it never reaches the screen.
const entries = (library: any[], keepPrice: boolean) => buildCollectionEntries((Array.isArray(library) ? library : []).map(adapt) as UserGameLibrary[], [])
  .map(e => keepPrice ? e : { ...e, pricePaid: undefined });

export function useFriendCollections(friendId: string | undefined, canView: boolean): FriendCollections {
  const me = useSelector((state: RootState) => state.auth.user?.id);
  const [state, setState] = useState<Omit<FriendCollections, "reload">>({ theirs: null, mine: null, privateCollection: !canView, error: false, mineError: false, loading: canView });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!friendId) return;
    let active = true;
    setState(s => ({ ...s, loading: true, error: false }));
    Promise.allSettled([canView ? libraryService.getUserLibrary(friendId) : Promise.reject({ response: { status: 403 } }), me ? libraryService.getUserLibrary(me) : Promise.resolve([])]).then(([theirs, mine]) => {
      if (!active) return;
      const privateCollection = theirs.status === "rejected" && (theirs.reason as any)?.response?.status === 403;
      setState({
        theirs: theirs.status === "fulfilled" ? entries(theirs.value, false) : null,
        mine: mine.status === "fulfilled" ? entries(mine.value, true) : null,
        privateCollection, error: theirs.status === "rejected" && !privateCollection, mineError: mine.status === "rejected", loading: false,
      });
    });
    return () => { active = false; };
  }, [friendId, canView, me, attempt]);
  const reload = useCallback(() => setAttempt(n => n + 1), []);
  return { ...state, reload };
}
