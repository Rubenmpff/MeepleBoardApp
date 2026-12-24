/**
 * E8-02: screens that stay mounted (the tabs, a game page under the match just registered, a campaign under its new
 * encounter) reload when they come back into view — but only if something they show changed since they last loaded,
 * so returning to a screen never repeats requests for nothing.
 *
 * «play»: matches (registration, result, duration, expansions, diary), sessions and campaigns.
 */
export type DataTopic = "play";

const revisions: Record<DataTopic, number> = { play: 0 };
const PLAY_WRITE = /^\/?(matches|session|campaigns|friend-rankings)(\/|$|\?)/i;

export const currentRevision = (topic: DataTopic): number => revisions[topic];
export const bumpRevision = (topic: DataTopic): void => { revisions[topic]++; };

/** Called for every successful answer; only writes count. */
export function noteWrite(method?: string, url?: string): void {
  if (!method || !url || method.toLowerCase() === "get") return;
  const path = url.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/MeepleBoard/i, "");
  if (PLAY_WRITE.test(path)) bumpRevision("play");
}
