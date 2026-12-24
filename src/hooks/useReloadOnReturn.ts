import { useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { currentRevision, DataTopic } from "@/src/services/dataRevision";

/**
 * E8-02: reloads when the screen comes back into view after its data changed elsewhere (a match registered, a diary
 * saved…). The first view is the screen's own load; an unchanged return makes no request. Returns `markFresh`, for a
 * screen that reloads itself after its own changes, so the next return does not load the same data again.
 */
export function useReloadOnReturn(topic: DataTopic, reload: () => void): () => void {
  const seen = useRef(currentRevision(topic));
  const latest = useRef(reload);
  latest.current = reload;
  useFocusEffect(useCallback(() => {
    const now = currentRevision(topic);
    if (now === seen.current) return;
    seen.current = now;
    latest.current();
  }, [topic]));
  return useCallback(() => { seen.current = currentRevision(topic); }, [topic]);
}
