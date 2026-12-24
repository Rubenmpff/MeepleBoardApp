import { useCallback, useEffect, useState } from "react";
import personalTagsService from "../services/personalTagsService";
import { PersonalTag } from "../types/PersonalTag";

// 7.4: the person's own tags with the games that have each one; reloaded after every change.
export function usePersonalTags() {
  const [tags, setTags] = useState<PersonalTag[] | null>(null);
  const [error, setError] = useState(false);
  const reload = useCallback(async () => {
    try { setTags(await personalTagsService.list()); setError(false); } catch { setError(true); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  const act = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => { try { return await fn(); } finally { await reload(); } }, [reload]);
  return {
    tags, error, reload,
    create: (name: string) => act(() => personalTagsService.create(name)),
    rename: (id: string, name: string) => act(() => personalTagsService.rename(id, name)),
    remove: (id: string) => act(() => personalTagsService.remove(id)),
    setGameTags: (gameId: string, tagIds: string[]) => act(() => personalTagsService.setGameTags(gameId, tagIds)),
  };
}
