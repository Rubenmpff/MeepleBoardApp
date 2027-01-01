/**
 * SessionsListScreen.tsx
 *
 * Lista de sessões (D9), pela ordem: A decorrer › Convites › Agendadas › Terminadas (as canceladas ficam aqui,
 * com o seu estado; SESS-CANCEL). Linhas sobre a página, com o estado, o jogo previsto e o prazo de resposta.
 * Pesquisa por nome ou local e filtro «Jogo previsto» (inclui «Por definir»); as contagens seguem-nos.
 * Separador, pesquisa e filtro ficam guardados por conta enquanto a app está aberta.
 */
import { themedStyles, colors, useThemeScheme } from "@/src/ui/theme";
import { SESSION_STATUS_TONES } from "@/src/styles/statusColors";
import { useTranslation } from "react-i18next";
import ScreenLayout, { EmbeddedScreen } from "@/src/ui/ScreenLayout";
import { FilterChips, SearchField, Glyph, Button, Badge, List, Row } from "@/src/ui/components";
import { ActiveFilters, FilterSheet, ListToolbar, NoResults, OptionGroup } from "@/src/ui/Filters";
import { recall, useAccountId, useRemember } from "@/src/shared/hooks/useAccountMemory";
import { formatDateTime } from "@/src/ui/format";
import ScreenState, { StaleNotice } from "@/src/ui/ScreenState";
import { isOfflineError } from "@/src/services/networkError";
import { useCallback, useContext, useMemo, useState } from "react";
import { View, FlatList, RefreshControl } from "react-native";
import { Text } from "@/src/ui/Text";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import sessionService from "@/src/features/games/sessions/services/sessionService";
import { GameSession, sessionMatchCount } from "@/src/features/games/sessions/types/GameSession";
import { normalizeInviteStatus, sessionPlayerGuards } from "@/src/features/games/sessions/types/GameSessionPlayer";
import SessionAttendance from "../components/SessionAttendance";
import { GameThumb } from "../components/PlannedGame";
import { RootState } from "@/src/store/store";
type TabKey = "Active" | "Upcoming" | "Closed" | "Invites";
// D9: what is happening now first, then the invitations waiting for an answer, then what is planned and what ended.
const TABS: TabKey[] = ["Active", "Invites", "Upcoming", "Closed"];
// «Terminadas» holds the sessions that ended and the ones cancelled.
// A session the reader left or was removed from is history for them, whatever its state.
const outOf = (s: GameSession, me?: string) => {
  const link = s.players?.find(p => p.userId === me);
  return !!link && ["Left", "Removed"].includes(normalizeInviteStatus(link.status));
};
const inTab = (s: GameSession, tab: TabKey, me?: string) => outOf(s, me) ? tab === "Closed"
  : tab === "Closed" ? s.status === "Closed" || s.status === "Cancelled" : s.status === tab;
export default function SessionsListScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const embedded = useContext(EmbeddedScreen);
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(true);
  const account = useAccountId();
  const [tab, setTab] = useState<TabKey>(() => recall<TabKey>(account, "sessions:tab", "Active"));
  const [loadError, setLoadError] = useState(false);
  // E8-01: counts and «no sessions» only after a successful load; a failed reload keeps the last list and says so.
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  const [search, setSearch] = useState(() => recall(account, "sessions:search", ""));
  // Planned game id, "none" for «Por definir», or undefined for any.
  const [planned, setPlanned] = useState<string | undefined>(() => recall<string | undefined>(account, "sessions:planned", undefined));
  const [filtersVisible, setFiltersVisible] = useState(false);
  // E8-06: once the list arrives, an empty tab (the default or the remembered one) gives way to the first with sessions.
  const [tabSettled, setTabSettled] = useState(false);
  // E8-14: Início's «Ver todos» opens Jogar › Sessões on the tab it lists (invitations or upcoming).
  const { sessionsTab } = useLocalSearchParams<{ sessionsTab?: string }>();
  const askedTab = TABS.includes(sessionsTab as TabKey) ? sessionsTab as TabKey : undefined;
  const [askedSeen, setAskedSeen] = useState<TabKey | undefined>(undefined);
  if (askedTab && askedTab !== askedSeen) { setAskedSeen(askedTab); setTab(askedTab); setTabSettled(true); }
  useRemember("sessions:tab", tab);
  useRemember("sessions:search", search);
  useRemember("sessions:planned", planned);
  const load = useCallback(async () => {
    try {
      setLoadError(false);
      setLoading(true);
      const data = await sessionService.getMine();
      setSessions(data ?? []);
      setLoaded(true);
    } catch (failure) {
      setLoadError(true);
      setOffline(isOfflineError(failure));
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  /* ── Filtering ── */
  // Search and planned game first, over every session; tab counts follow them.
  const narrowed = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return (sessions ?? []).filter(s => (!q || [s.name, s.location, s.plannedGameName].some(v => v?.toLocaleLowerCase().includes(q)))
      && (planned === undefined || (planned === "none" ? !s.plannedGameId : s.plannedGameId === planned)));
  }, [sessions, search, planned]);
  const plannedOptions = useMemo(() => {
    const games = new Map<string, string>();
    for (const s of sessions ?? []) if (s.plannedGameId) games.set(s.plannedGameId, s.plannedGameName ?? "");
    return [...[...games].sort((a, b) => a[1].localeCompare(b[1])).map(([key, label]) => ({ key, label })), { key: "none", label: t("sessions.plannedUndecided") }];
  }, [sessions, t]);
  const plannedLabel = planned === undefined ? undefined : plannedOptions.find(o => o.key === planned)?.label ?? t("sessions.list.plannedFilter");
  const awaitingMe = (s: GameSession) => {
    if (s.status === "Cancelled" || s.organizerId === currentUser?.id) return false;
    const myLink = s.players?.find((p) => p.userId === currentUser?.id);
    return !!myLink && sessionPlayerGuards.isPending(myLink);
  };
  const filtered = useMemo(() => {
    const sessions = narrowed;
    if (!sessions) return [];
    // Sessões onde fui convidado (não sou organizer) e ainda não respondi; saem de Agendadas para não aparecerem duas vezes.
    if (tab === "Invites") return sessions.filter(awaitingMe);
    return sessions.filter((s) => inTab(s, tab, currentUser?.id) && !(tab === "Upcoming" && awaitingMe(s)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrowed, tab, currentUser?.id]);
  const inviteCount = narrowed.filter(awaitingMe).length;
  const goCreate = () => router.push("/(app)/games/sessions/create");
  const goDetail = (id: string) => router.push(`/(app)/games/sessions/${id}`);
  if (loading && !sessions.length) return <ScreenLayout title={t("sessions.title")}><ScreenState loading message={t("ui.loading")} /></ScreenLayout>;
  const countFor = (key: TabKey) => key === "Invites" ? inviteCount : narrowed.filter(s => inTab(s, key, currentUser?.id) && !(key === "Upcoming" && awaitingMe(s))).length;
  if (loaded && !tabSettled) {
    setTabSettled(true);
    const first = countFor(tab) === 0 ? (["Active", "Invites", "Upcoming"] as TabKey[]).find(key => countFor(key) > 0) : undefined;
    if (first) setTab(first);
  }
  /* ── Card ── */
  const renderCard = ({ item, index }: { item: GameSession; index: number }) => {
    const when = item.scheduledStartDate ? formatDateTime(item.scheduledStartDate, i18n.language) : "—";
    const deadline = item.effectiveDeadline ? formatDateTime(item.effectiveDeadline, i18n.language) : null;
    const myLink = item.players?.find((p) => p.userId === currentUser?.id);
    const isPending = myLink ? sessionPlayerGuards.isPending(myLink) : false;
    // S-LIST02: the real count from the API, zero included.
    const matchCount = sessionMatchCount(item);
    const planned = item.plannedGameName || t("sessions.plannedUndecided");
    return <List><Row first={index === 0} inset={72} strongTitle title={item.name}
      lead={<GameThumb game={item.plannedGameId ? { id: item.plannedGameId, name: item.plannedGameName ?? "", imageUrl: item.plannedGameImageUrl } : null} size={44} />}
      subtitle={[when, item.location].filter(Boolean).join(" · ")}
      detail={<View style={styles.detail}>
        <Text style={styles.meta} numberOfLines={1}>{`${t("sessions.plannedGame")}: ${planned}`}</Text>
        {item.status === "Upcoming" && !!deadline && <Text style={styles.deadline}>{t(item.responseDeadline ? "sessions.replyBy" : "sessions.replyByStart", { date: deadline })}</Text>}
        <View style={styles.footer}>
          <Badge label={t("sessions.status." + item.status)} tone={SESSION_STATUS_TONES[item.status]} />
          {tab === "Invites" && isPending && <Badge label={t("sessions.awaiting")} tone="pending" />}
          <Text style={styles.meta}>{t("sessions.matches", { count: matchCount })}</Text>
        </View>
        <SessionAttendance players={item.players ?? []} compact />
      </View>}
      accessibilityLabel={[item.name, t("sessions.status." + item.status), `${t("sessions.plannedGame")}: ${planned}`].join(". ")}
      onPress={() => goDetail(item.id)} /></List>;
  };
  return (
    <ScreenLayout title={t("sessions.title")}>
      <View style={styles.headerRow}>
        {!embedded && <Button variant="primary" title={t("sessions.create")} icon={<Glyph name="plus" size={20} color={colors.onPrimary} />} onPress={goCreate} />}
        <SearchField value={search} onChangeText={setSearch} placeholder={t("sessions.list.search")} />
        <FilterChips items={TABS.map(key => ({ key, label: t("sessions.tabs." + key), count: loaded ? countFor(key) : undefined }))} value={tab} onChange={setTab} />
        <ListToolbar filterCount={planned === undefined ? 0 : 1} onFilters={() => setFiltersVisible(true)} count={loadError || !loaded ? undefined : t("sessions.list.count", { count: filtered.length })} />
        <ActiveFilters items={plannedLabel ? [{ key: "planned", label: `${t("sessions.list.plannedFilter")}: ${plannedLabel}`, onRemove: () => setPlanned(undefined) }] : []} onClearAll={() => setPlanned(undefined)} />
      </View>
      {loadError && (loaded ? <StaleNotice offline={offline} onRetry={() => { void load(); }} />
        : <ScreenState error message={t(offline ? "common:errors.network" : "sessions.listError")} onRetry={load} retryLabel={t("ui.retry")} />)}
      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        renderItem={renderCard}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} colors={[colors.primary]} tintColor={colors.primary} />}
        ListEmptyComponent={loadError || !loaded ? undefined : (search.trim() || planned !== undefined) && sessions.length > 0
          ? <NoResults detail={t("sessions.list.noneFound")} onAdjust={() => setFiltersVisible(true)} onClear={() => { setSearch(""); setPlanned(undefined); }} />
          : <ScreenState message={t("sessions.empty." + tab)} />}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
      />
      <FilterSheet visible={filtersVisible} value={planned} empty={undefined} onApply={setPlanned} onClose={() => setFiltersVisible(false)}
        activeCount={v => v === undefined ? 0 : 1}>
        {(draft, setDraft) => <OptionGroup title={t("sessions.list.plannedFilter")} options={plannedOptions} selected={draft === undefined ? [] : [draft]} onChange={next => setDraft(next[0])} />}
      </FilterSheet>
    </ScreenLayout>
  );
}
/* ── Styles ── */
const styles = themedStyles(() => ({
  headerRow: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  list: { padding: 16, paddingTop: 4, paddingBottom: 32 },
  detail: { gap: 4, marginTop: 2 },
  meta: { fontSize: 13, lineHeight: 18, color: colors.muted },
  deadline: { fontSize: 13, lineHeight: 18, color: colors.pendingText, fontWeight: "600" },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 2 },
}));
