/**
 * «O que podemos jogar» (C11) from a friend's profile: the games «Ambos têm», «Tens tu» and «Tem <amigo>», with the
 * collection's own filters («Vamos ser», starting at 2; duration; mode) and «Já jogaram juntos». Each game leads to
 * registering a match or planning a session with this friend. Existing endpoints only: both libraries and the shared
 * matches. A private collection shows only your games.
 */
import { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import GameCover from "@/src/ui/GameCover";
import Sheet from "@/src/ui/Sheet";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { Badge, LeadIcon, List, Note, Row, Segmented, icons } from "@/src/ui/components";
import { ListToolbar, NoResults } from "@/src/ui/Filters";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { ROUTES } from "@/src/constants/routes";
import { CollectionQuickFilters } from "@/src/features/library/components/CollectionQuickFilters";
import { CollectionFiltersSheet } from "@/src/features/library/components/CollectionFiltersSheet";
import { entryFacts } from "@/src/features/library/components/CollectionListItem";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";
import { applyFilters, CollectionEntry, CollectionFilters, countActiveFilters, unknownForFilters } from "@/src/features/library/utils/collectionHelpers";
import { useFriendCollections } from "../hooks/useFriendCollections";
import { getSharedMatches } from "../services/friendshipService";

type Owner = "both" | "mine" | "theirs";
const PAGE = 50, MAX_PAGES = 4;

/** How many matches you played together, per game (the shared matches, up to 200). */
async function playedTogether(friendId: string): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await getSharedMatches(friendId, page, PAGE);
    result.items.forEach(m => counts.set(m.gameId, (counts.get(m.gameId) ?? 0) + 1));
    if ((page + 1) * PAGE >= result.totalCount) break;
  }
  return counts;
}

export default function WhatCanWePlayScreen() {
  useThemeScheme();
  const { t } = useTranslation("friends");
  const { t: tl } = useTranslation("library");
  const router = useRouter();
  const { id, name = "", canView } = useLocalSearchParams<{ id: string; name?: string; canView?: string }>();
  const collections = useFriendCollections(id, canView !== "0");
  const [together, setTogether] = useState<Map<string, number>>(new Map());
  const [owner, setOwner] = useState<Owner>("both");
  const [filters, setFilters] = useState<CollectionFilters>({ playerCount: 2 });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chosen, setChosen] = useState<CollectionEntry | null>(null);
  useEffect(() => { if (id) playedTogether(id).then(setTogether).catch(() => setTogether(new Map())); }, [id]);

  const groups = useMemo(() => {
    const owned = (list: CollectionEntry[] | null) => (list ?? []).filter(e => e.status === GameLibraryStatus.Owned && !e.isExpansion);
    const mine = owned(collections.mine), theirs = owned(collections.theirs);
    const theirIds = new Set(theirs.map(e => e.gameId)), myIds = new Set(mine.map(e => e.gameId));
    // «Já jogaram juntos» replaces each owner's own play count: «Nunca jogado» then means never played together.
    const withTogether = (e: CollectionEntry) => ({ ...e, timesPlayed: together.get(e.gameId) ?? 0, lastPlayedAt: undefined });
    return {
      both: mine.filter(e => theirIds.has(e.gameId)).map(withTogether),
      mine: mine.filter(e => !theirIds.has(e.gameId)).map(withTogether),
      theirs: theirs.filter(e => !myIds.has(e.gameId)).map(withTogether),
    };
  }, [collections.mine, collections.theirs, together]);
  const all = groups[owner];
  const shown = applyFilters(all, filters).sort((a, b) => b.timesPlayed - a.timesPlayed || a.gameName.localeCompare(b.gameName));
  const unknown = unknownForFilters(all, filters);
  const theirsHidden = collections.privateCollection && owner !== "mine";

  const go = (pathname: string, params: Record<string, string>) => { setChosen(null); router.push({ pathname, params } as never); };
  const title = t("people.whatCanWePlay");
  if (collections.loading) return <ScreenLayout title={title}><ScreenState loading message={t("card.loading")} /></ScreenLayout>;
  if (collections.error) return <ScreenLayout title={title}><ScreenState error message={t("text.unableToLoadTheCollection")} onRetry={collections.reload} retryLabel={t("text.retry")} /></ScreenLayout>;

  return <ScreenLayout title={title}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Note>{t("people.withFriend", { name })}</Note>
      <Segmented role="button" value={owner} onChange={setOwner} items={[
        { key: "both", label: t("people.bothHave"), count: collections.privateCollection ? "—" : String(groups.both.length) },
        { key: "mine", label: t("people.youHave"), count: String(groups.mine.length) },
        { key: "theirs", label: t("people.theyHave", { name }), count: collections.privateCollection ? "—" : String(groups.theirs.length) },
      ]} />
      {theirsHidden ? <Note>{t("people.privateCollection", { name })}</Note> : <>
        <CollectionQuickFilters filters={filters} onChange={setFilters} showDuration />
        <ListToolbar filterCount={countActiveFilters(filters)} onFilters={() => setFiltersOpen(true)} count={t("people.gamesCount", { count: shown.length })} />
        {collections.mineError && owner !== "theirs" && <Note>{t("people.yourCollectionFailed")}</Note>}
        {shown.length ? <List>{shown.map((e, i) => <Row key={e.gameId} first={i === 0} inset={72} strongTitle title={e.gameName}
          lead={<GameCover uri={e.gameImageUrl} size={44} />} subtitle={entryFacts(e, tl) || undefined}
          detail={e.timesPlayed > 0 ? <View style={styles.badge}><Badge label={t("people.playedTogether", { count: e.timesPlayed })} tone="info" /></View> : undefined}
          onPress={() => setChosen(e)} accessibilityHint={t("people.chooseAction")} />)}</List>
          : all.length ? <NoResults detail={t("people.noneForFilters")} onAdjust={() => setFiltersOpen(true)} onClear={() => setFilters({})} />
          : <Note>{t(owner === "both" ? "people.noneBoth" : owner === "mine" ? "people.noneMine" : "people.noneTheirs", { name })}</Note>}
        {unknown > 0 && <Note>{t("people.unknownLeftOut", { count: unknown })}</Note>}
      </>}
    </ScrollView>
    <CollectionFiltersSheet visible={filtersOpen} filters={filters} entries={all} onApply={next => { setFilters(next); setFiltersOpen(false); }} onClose={() => setFiltersOpen(false)} />
    <Sheet visible={!!chosen} title={chosen?.gameName ?? ""} onClose={() => setChosen(null)} closeLabel={t("text.cancel")} left={{ label: t("text.cancel"), onPress: () => setChosen(null) }}>
      {chosen && <List>
        <Row first inset={68} lead={<LeadIcon name={icons.add} tone="primary" />} title={t("people.registerWith", { name })}
          onPress={() => go(ROUTES.REGISTER_MATCH, { gameId: chosen.gameId, friendId: id, friendName: name })} />
        <Row inset={68} lead={<LeadIcon name="calendar-plus" tone="info" />} title={t("people.planSession", { name })}
          onPress={() => go(ROUTES.SESSION_CREATE, { gameId: chosen.gameId, gameName: chosen.gameName, ...(chosen.gameImageUrl ? { gameImageUrl: chosen.gameImageUrl } : {}), inviteId: id })} />
        <Row inset={68} lead={<LeadIcon name="information-outline" />} title={t("people.openGame")} onPress={() => go(ROUTES.GAME_DETAILS, { id: chosen.gameId })} />
      </List>}
    </Sheet>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({
  content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.md },
  badge: { flexDirection: "row", marginTop: 4 },
}));
