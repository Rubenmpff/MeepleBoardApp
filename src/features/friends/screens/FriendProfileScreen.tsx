/**
 * A person's profile. For a friend: what you can do together (register a match, plan a session, «O que podemos
 * jogar») and three areas — Resumo (your shared history: games, latest matches, sessions, games you both own),
 * Partidas (every match together) and Coleção (theirs, as their privacy allows, with «Também tens»). For anyone else:
 * the relationship action (add, accept, decline, cancel) and their public totals. Online only between friends (API);
 * the comparison of results lives in Estatísticas → Companhia, computed by the API.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { Avatar, Badge, Button, FilterChips, Hero, List, Note, RankBar, Row, SearchField, Section, Segmented, icons } from "@/src/ui/components";
import { ListToolbar } from "@/src/ui/Filters";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDuration, formatMonthYear } from "@/src/ui/format";
import { ROUTES } from "@/src/constants/routes";
import { entryFacts } from "@/src/features/library/components/CollectionListItem";
import { GameLibraryStatus, getStatusTranslationKey } from "@/src/features/library/types/GameLibraryStatus";
import { rangeQuery } from "@/src/features/games/matches/screens/MatchHistoryScreen";
import { invalidateFriendsCache } from "../hooks/useFriends";
import { useFriendCollections } from "../hooks/useFriendCollections";
import { acceptFriendRequest, cancelFriendRequest, getSharedMatches, getUserProfile, rejectFriendRequest, removeFriend, sendFriendRequest, SharedMatchDetail, UserProfile } from "../services/friendshipService";
import { FriendActionsMenu } from "../components/FriendActionsMenu";
import ReasonReportSheet from "../components/ReasonReportSheet";
import RelationshipAction from "../components/RelationshipAction";
import SharedMatchRow from "../components/SharedMatchRow";
import OnlineDot from "../components/OnlineDot";
import communityService from "../services/communityService";
import { PERSON_REPORT_REASONS } from "../types/Community";
import { askForNotificationsInContext } from "@/src/services/notificationPermission";

type Tab = "summary" | "matches" | "collection";
type CollectionFilter = "all" | "owned" | "wishlist" | "common";

export default function FriendProfileScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("friends");
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("summary");
  const [reporting, setReporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(!id);

  // F04: without an id the screen says so instead of loading forever.
  const load = useCallback(async () => {
    if (!id) { setLoadError(true); setLoading(false); return; }
    setLoadError(false);
    try { setProfile(await getUserProfile(id)); }
    catch { setLoadError(true); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  async function change(action: () => Promise<void>, next: UserProfile["relationshipStatus"], failure: string) {
    if (!profile || busy) return;
    setBusy(true);
    try { await action(); invalidateFriendsCache(); if (next === "friends") await load(); else setProfile({ ...profile, relationshipStatus: next }); void askForNotificationsInContext("friends"); }
    catch { Alert.alert(t(failure), t("text.tryAgain")); }
    finally { setBusy(false); }
  }
  function confirm(title: string, message: string, label: string, action: () => Promise<void>, failure: string) {
    Alert.alert(title, message, [{ text: t("text.cancel"), style: "cancel" }, { text: label, style: "destructive", onPress: async () => {
      setBusy(true);
      try { await action(); invalidateFriendsCache(); router.back(); }
      catch (err: any) { Alert.alert(t(failure), err?.message ?? t("text.tryAgain")); setBusy(false); }
    } }]);
  }

  const title = t("text.profile");
  if (loading) return <ScreenLayout title={title}><ScreenState loading message={t("card.loading")} /></ScreenLayout>;
  if (loadError || !profile) return <ScreenLayout title={title}><ScreenState error message={t(id ? "text.unableToLoadThisProfile" : "text.profileNotFound")} onRetry={id ? () => { setLoading(true); void load(); } : undefined} retryLabel={t("text.tryAgain")} /></ScreenLayout>;

  const isFriend = profile.relationshipStatus === "friends";
  const name = profile.userName;
  const goRegister = () => router.push({ pathname: ROUTES.REGISTER_MATCH, params: { friendId: profile.id, friendName: name } } as never);
  const goSession = () => router.push({ pathname: ROUTES.SESSION_CREATE, params: { inviteId: profile.id } } as never);
  const goPlay = () => router.push({ pathname: "/friends/[id]/play", params: { id: profile.id, name, canView: profile.canViewLibrary ? "1" : "0" } } as never);

  return <ScreenLayout title={title}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} colors={[colors.primary]} tintColor={colors.primary} />}>
      <View style={styles.identity}>
        <View><Avatar name={name} uri={profile.profilePictureUrl} userId={profile.id} size={64} />{profile.isOnline && <OnlineDot size={15} />}</View>
        <View style={styles.flex}>
          <Text style={type.title} accessibilityRole="header">{name}</Text>
          <Text style={type.caption}>@{name}{profile.isOnline ? ` · ${t("people.online")}` : ""}</Text>
          {isFriend && !!profile.friendsSince && <Text style={type.caption}>{t("people.friendsSince", { date: formatMonthYear(profile.friendsSince, i18n.language) })}</Text>}
        </View>
        <FriendActionsMenu onRemove={isFriend ? () => confirm(t("text.removeFriend"), t("card.removeConfirmation", { name }), t("text.remove"), () => removeFriend(profile.id), "text.unableToRemoveFriend") : undefined}
          onReport={() => setReporting(true)}
          onBlock={() => confirm(t("community.blockTitle", { name }), t("community.blockMessage"), t("community.block"), () => communityService.block(profile.id), "community.block")} />
      </View>

      {isFriend ? <View style={styles.actions}>
        <Button variant="primary" icon={icons.add} title={t("people.registerMatch")} onPress={goRegister} accessibilityLabel={t("people.registerWith", { name })} />
        <View style={styles.pair}>
          <Button style={styles.flex} icon="calendar-plus" title={t("people.planSessionShort")} onPress={goSession} accessibilityLabel={t("people.planSession", { name })} />
          <Button style={styles.flex} icon="dice-multiple-outline" title={t("people.whatCanWePlay")} onPress={goPlay} />
        </View>
      </View> : <View style={styles.stranger}>
        <RelationshipAction status={profile.relationshipStatus} name={name} busy={busy}
          onAdd={() => change(() => sendFriendRequest(profile.id), "outgoingPending", "text.requestNotSent")}
          onAccept={() => profile.requestId && change(() => acceptFriendRequest(profile.requestId!), "friends", "text.unableToCompleteAction")}
          onDecline={() => profile.requestId && change(() => rejectFriendRequest(profile.requestId!), "none", "text.unableToCompleteAction")}
          onCancel={() => profile.requestId && change(() => cancelFriendRequest(profile.requestId!), "none", "text.unableToCompleteAction")} />
        <Note>{[t("people.totalMatches", { count: profile.totalMatches }), t("people.totalGames", { count: profile.totalGamesPlayed }),
          // A private collection is not «0 na coleção»: its size is simply not shown.
          profile.canViewLibrary ? t("people.totalOwned", { count: profile.totalGamesOwned }) : t("people.collectionPrivate")].join(" · ")}</Note>
      </View>}

      {isFriend && <>
        <Segmented value={tab} onChange={setTab} items={[{ key: "summary", label: t("people.tabs.summary") }, { key: "matches", label: t("people.tabs.matches") }, { key: "collection", label: t("people.tabs.collection") }]} />
        {tab === "summary" && <Summary profile={profile} onAllMatches={() => setTab("matches")} onCollection={goPlay} />}
        {tab === "matches" && <Matches friendId={profile.id} name={name} />}
        {tab === "collection" && <Collection friendId={profile.id} name={name} canView={profile.canViewLibrary} />}
      </>}
    </ScrollView>
    <ReasonReportSheet visible={reporting} title={t("community.reportTitle")} reasons={PERSON_REPORT_REASONS} label={r => t(`community.personReasons.${r}`)}
      detailLabel={t("community.detail")} note={t("community.reportNote")} cancelLabel={t("text.cancel")} sendLabel={t("community.send")}
      onClose={() => setReporting(false)}
      onSend={async (reason, detail) => { await communityService.reportPerson(profile.id, reason, detail); setReporting(false); Alert.alert(t("community.reportTitle"), t("community.reported")); }} />
  </ScreenLayout>;
}

function Summary({ profile, onAllMatches, onCollection }: { profile: UserProfile; onAllMatches: () => void; onCollection: () => void }) {
  useThemeScheme();
  const { t, i18n } = useTranslation("friends");
  const router = useRouter();
  const name = profile.userName;
  if (!profile.sharedMatches) return <Section title={t("text.yourSharedHistory")}><Note>{t("text.yourSharedHistoryWillAppearHereAfterYouPlay")}</Note>
    {profile.commonOwnedGames.length > 0 && <List><Row first title={t("people.bothOwnCount", { count: profile.commonOwnedGames.length })} tone="link" onPress={onCollection} /></List>}</Section>;
  const top = Math.max(1, ...profile.topSharedGames.map(g => g.matchesCount));
  const known = profile.knownResultMatches ?? 0, without = profile.matchesWithoutResult ?? 0;
  // The company statistics with this friend over all your history (the API computes every result there).
  const statistics = () => router.push({ pathname: "/statistics/company", params: { ...rangeQuery("all", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), period: "custom", friendId: profile.id } } as never);
  return <>
    <Hero>
      <Text style={type.caption}>{t("text.sharedMatches")}</Text>
      <Text style={type.display}>{profile.sharedMatches}</Text>
      <Text style={type.body}>{[t("people.gamesCount", { count: profile.sharedGames }), profile.sharedMinutes ? formatDuration(profile.sharedMinutes, i18n.language) : null, t("people.sessionsCount", { count: profile.sharedSessions })].filter(Boolean).join(" · ")}</Text>
      <Note>{[t("matches:outcomes.known", { count: known }), without ? t("matches:outcomes.withoutResult", { count: without }) : null].filter(Boolean).join(" · ")}</Note>
    </Hero>
    <List><Row first inset={68} lead={<Avatar name={name} userId={profile.id} size={36} />} title={t("people.statisticsWith", { name })} subtitle={t("people.statisticsHint")} onPress={statistics} /></List>

    {profile.topSharedGames.length > 0 && <Section title={t("text.mostPlayedTogether")}>
      <List>{profile.topSharedGames.map((g, i) => <Row key={g.gameId} first={i === 0} inset={72} strongTitle title={g.name} lead={<GameCover uri={g.imageUrl ?? undefined} size={44} />}
        detail={<RankBar value={g.matchesCount} max={top} />} value={String(g.matchesCount)} accessibilityLabel={`${g.name}: ${t("people.matchesCount", { count: g.matchesCount })}`}
        onPress={() => router.push({ pathname: ROUTES.FRIEND_GAME_HISTORY, params: { id: profile.id, gameId: g.gameId, name } } as never)} />)}</List>
    </Section>}

    {profile.recentSharedMatches.length > 0 && <Section title={t("text.latestMatches")}>
      <List>
        {profile.recentSharedMatches.map((m, i) => <SharedMatchRow key={m.matchId} match={m} friendName={name} first={i === 0}
          onPress={() => router.push({ pathname: ROUTES.MATCH_DETAILS, params: { id: m.matchId } } as never)} />)}
        {profile.sharedMatches > profile.recentSharedMatches.length && <Row title={t("people.seeAllMatches", { count: profile.sharedMatches })} tone="link" onPress={onAllMatches} />}
      </List>
    </Section>}

    {profile.recentSharedSessions.length > 0 && <Section title={t("text.sharedSessions")}>
      <List>{profile.recentSharedSessions.map((s, i) => <Row key={s.sessionId} first={i === 0} title={s.name}
        subtitle={[formatDate(s.date, i18n.language), t("people.matchesCount", { count: s.matchesCount })].join(" · ")}
        onPress={() => router.push({ pathname: ROUTES.SESSION_DETAIL, params: { id: s.sessionId } } as never)} />)}</List>
    </Section>}

    {profile.commonOwnedGames.length > 0 && <Section title={t("text.gamesYouBothOwn")} note={String(profile.commonOwnedGames.length)}>
      <List>
        {profile.commonOwnedGames.slice(0, 3).map((g, i) => <Row key={g.gameId} first={i === 0} inset={72} title={g.name} lead={<GameCover uri={g.imageUrl ?? undefined} size={44} />}
          onPress={() => router.push({ pathname: ROUTES.GAME_DETAILS, params: { id: g.gameId } } as never)} />)}
        <Row title={t("people.whatCanWePlay")} tone="link" onPress={onCollection} />
      </List>
    </Section>}
  </>;
}

function Matches({ friendId, name }: { friendId: string; name: string }) {
  useThemeScheme();
  const { t } = useTranslation("friends");
  const router = useRouter();
  const [items, setItems] = useState<SharedMatchDetail[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(false);
    getSharedMatches(friendId, page, 20).then(result => { if (!active) return; setItems(current => page === 0 ? result.items : [...current, ...result.items]); setTotal(result.totalCount); })
      .catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [friendId, page, attempt]);
  if (error && !items.length) return <ScreenState error message={t("text.unableToLoadMatches")} onRetry={() => setAttempt(n => n + 1)} retryLabel={t("text.retry")} />;
  if (loading && !items.length) return <ScreenState loading message={t("card.loading")} />;
  if (!items.length) return <Note>{t("text.noSharedMatchesYet")}</Note>;
  return <View style={styles.tab}>
    <ListToolbar filterCount={0} count={t("people.matchesCount", { count: total ?? items.length })} />
    <List>{items.map((m, i) => <SharedMatchRow key={m.matchId} match={m} friendName={name} first={i === 0}
      onPress={() => router.push({ pathname: ROUTES.MATCH_DETAILS, params: { id: m.matchId } } as never)} />)}</List>
    {total != null && items.length < total && <Button title={t("text.loadMore")} loading={loading} disabled={loading} onPress={() => setPage(p => p + 1)} />}
  </View>;
}

function Collection({ friendId, name, canView }: { friendId: string; name: string; canView: boolean }) {
  useThemeScheme();
  const { t } = useTranslation("friends");
  const { t: tl } = useTranslation("library");
  const router = useRouter();
  const { theirs, mine, privateCollection, error, loading, reload } = useFriendCollections(friendId, canView);
  const [filter, setFilter] = useState<CollectionFilter>("all");
  const [query, setQuery] = useState("");
  const myOwned = useMemo(() => new Set((mine ?? []).filter(e => e.status === GameLibraryStatus.Owned).map(e => e.gameId)), [mine]);
  if (loading) return <ScreenState loading message={t("card.loading")} />;
  if (privateCollection) return <Note>{t("people.privateCollection", { name })}</Note>;
  if (error || !theirs) return <ScreenState error message={t("text.unableToLoadTheCollection")} onRetry={reload} retryLabel={t("text.retry")} />;
  const inFilter = (key: CollectionFilter) => theirs.filter(e => key === "all" || (key === "owned" ? e.status === GameLibraryStatus.Owned : key === "wishlist" ? e.status === GameLibraryStatus.Wishlist : e.status === GameLibraryStatus.Owned && myOwned.has(e.gameId)));
  const q = query.trim().toLocaleLowerCase();
  const shown = inFilter(filter).filter(e => !q || e.gameName.toLocaleLowerCase().includes(q)).sort((a, b) => a.gameName.localeCompare(b.gameName));
  if (!theirs.length) return <Note>{t("card.emptyCollection", { name })}</Note>;
  return <View style={styles.tab}>
    <SearchField value={query} onChangeText={setQuery} placeholder={t("text.searchCollection")} />
    <FilterChips value={filter} onChange={setFilter} items={(["all", "owned", "wishlist", "common"] as CollectionFilter[]).map(key => ({ key, label: t(`people.collection.${key}`), count: inFilter(key).length }))} />
    {shown.length ? <List>{shown.map((e, i) => <Row key={e.gameId} first={i === 0} inset={72} strongTitle title={e.gameName} lead={<GameCover uri={e.gameImageUrl} size={44} />}
      subtitle={entryFacts(e, tl) || undefined}
      detail={<View style={styles.badges}>{e.status != null && <Badge label={tl(getStatusTranslationKey(e.status))} tone={e.status === GameLibraryStatus.Owned ? "primary" : "neutral"} />}
        {myOwned.has(e.gameId) && <Badge label={t("text.youAlsoOwn")} tone="info" />}</View>}
      onPress={() => router.push({ pathname: ROUTES.GAME_DETAILS, params: { id: e.gameId } } as never)} />)}</List>
      : <Note>{t("text.noGamesMatchThisFilter")}</Note>}
  </View>;
}

const styles = themedStyles(() => ({
  content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg },
  identity: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  actions: { gap: space.sm },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stranger: { gap: space.sm, alignItems: "flex-start" },
  tab: { gap: space.md },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space.xs, marginTop: 4 },
}));
