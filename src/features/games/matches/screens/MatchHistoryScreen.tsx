/**
 * Every match I played, whatever the game or session (Jogar → Partidas).
 * Reads the list that already backs the statistics (/statistics/me/matches); no new contract.
 * Filters live in this component, so opening a match and coming back keeps them and the scroll position.
 */
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import ScreenState from "@/src/ui/ScreenState";
import GameCover from "@/src/ui/GameCover";
import Sheet from "@/src/ui/Sheet";
import { Badge, Button, EmptyState, FilterChips, Row, List, SearchField } from "@/src/ui/components";
import { ActiveFilters, ListToolbar } from "@/src/ui/Filters";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatRating } from "@/src/ui/format";
import { ROUTES } from "@/src/constants/routes";
import statisticsService from "@/src/features/statistics/services/statisticsService";
import { localISO, periodQuery } from "@/src/features/statistics/utils/period";
import { GameSummary, MatchPage, Mode, Query, SupportingMatch } from "@/src/features/statistics/types/Statistics";

type Result = "all" | "wins" | "losses" | "draws" | "undefined";
/** "all", "month" or a calendar year such as "2025". */
type Range = string;
type Filters = { result: Result; range: Range; gameId?: string; mode?: Mode };

const RESULTS: Result[] = ["all", "wins", "losses", "draws", "undefined"];
const MODES: Mode[] = ["COMPETITIVE", "SOLO", "COOPERATIVE", "UNKNOWN"];
const DEFAULT: Filters = { result: "all", range: "all" };
// The statistics contract accepts at most 3660 days; "all dates" is that window ending today (H-LIST01).
const MAX_DAYS = 3660;
// Filters survive leaving Jogar for the rest of the app session, per account.
const remembered = new Map<string, Filters>();
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function rangeQuery(range: Range, timeZone: string, today = new Date()): Query {
  if (range === "month") return periodQuery("month", localISO(today), timeZone);
  if (range !== "all") return periodQuery("year", `${range}-01-01`, timeZone);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 12);
  const start = new Date(end);
  start.setDate(end.getDate() - MAX_DAYS);
  return { start: localISO(start), endExclusive: localISO(end), timeZone };
}

export default function MatchHistoryScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const router = useRouter();
  const language = i18n?.language ?? "pt";
  const account = useSelector((state: RootState) => state.auth.user?.id) ?? "";
  const [filters, setFilters] = useState<Filters>(() => remembered.get(account) ?? DEFAULT);
  useEffect(() => { remembered.set(account, filters); }, [account, filters]);
  // D4: «Ver as N partidas» on a game page opens this history filtered by that game.
  const { gameId: requestedGame } = useLocalSearchParams<{ gameId?: string }>();
  useEffect(() => {
    if (typeof requestedGame === "string" && requestedGame) setFilters(f => f.gameId === requestedGame ? f : { ...f, gameId: requestedGame, range: "all" });
  }, [requestedGame]);
  const [page, setPage] = useState<MatchPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [games, setGames] = useState<GameSummary[]>([]);
  const [years, setYears] = useState<string[]>([]);
  const [sheet, setSheet] = useState<null | "main" | "range" | "game" | "mode">(null);
  // Period, game and mode are chosen in a draft; nothing changes until «Aplicar» (result chips apply at once).
  const [draft, setDraft] = useState<Filters>(filters);
  const [gameQuery, setGameQuery] = useState("");
  const timeZone = useRef(zone()).current;
  const request = useRef(0);

  const query = useCallback((f: Filters): Query => ({ ...rangeQuery(f.range, timeZone), gameId: f.gameId, mode: f.mode }), [timeZone]);

  // Games and years with matches, for the filter choices.
  const loadOptions = useCallback(() => statisticsService.summary(rangeQuery("all", timeZone)).then(summary => {
    setGames(summary.gameOptions ?? summary.games ?? []);
    setYears([...new Set(summary.evolution.filter(bucket => bucket.matches > 0).map(bucket => bucket.key.slice(0, 4)))].sort().reverse());
  }).catch(() => undefined), [timeZone]);

  const load = useCallback(async (f: Filters, offset: number, silent = false) => {
    const id = ++request.current;
    if (offset > 0) setLoadingMore(true); else if (!silent) setLoading(true);
    try {
      const result = await statisticsService.matches(query(f), f.result, offset);
      if (id !== request.current) return;
      setError(false);
      setPage(previous => offset > 0 && previous ? { ...result, items: [...previous.items, ...result.items] } : result);
    } catch {
      if (id === request.current && offset === 0) setError(true);
    } finally {
      if (id === request.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [query]);

  useEffect(() => { void load(filters, 0); }, [filters, load]);
  useEffect(() => { void loadOptions(); }, [loadOptions]);

  // Back from a match keeps the list; it reloads only when the total changed (a match registered or removed elsewhere).
  const focused = useRef(false);
  const total = useRef<number | null>(null);
  total.current = page?.total ?? null;
  useFocusEffect(useCallback(() => {
    if (!focused.current) { focused.current = true; return; }
    statisticsService.matches(query(filters), filters.result, 0).then(first => {
      if (first.total !== total.current) { setPage(first); void loadOptions(); }
    }).catch(() => undefined);
  }, [filters, query, loadOptions]));

  const change = (next: Partial<Filters>) => setFilters(f => ({ ...f, ...next }));
  const changeDraft = (next: Partial<Filters>) => setDraft(d => ({ ...d, ...next }));
  const openFilters = () => { setDraft(filters); setSheet("main"); };
  const applyDraft = () => { setFilters(f => ({ ...draft, result: f.result })); setSheet(null); };
  const rangeLabel = (range: Range) => range === "all" ? t("history.allDates") : range === "month" ? t("history.thisMonth") : range;
  const gameName = (f: Filters) => f.gameId ? games.find(g => g.gameId === f.gameId)?.name ?? t("history.selectedGame") : t("history.allGames");
  const modeName = (f: Filters) => f.mode ? t(`statistics:modes.${f.mode}`) : t("history.allModes");
  const gameLabel = gameName(filters), modeLabel = modeName(filters);
  const draftActive = (draft.range !== "all" ? 1 : 0) + (draft.gameId ? 1 : 0) + (draft.mode ? 1 : 0);
  const active = (filters.range !== "all" ? 1 : 0) + (filters.gameId ? 1 : 0) + (filters.mode ? 1 : 0);
  const filtered = active > 0 || filters.result !== "all";
  // Each result as it was recorded: a shared victory says so; an older record is never read as a result.
  const outcome = (m: SupportingMatch) => m.resultSource === "Legacy" ? t("statistics:legacyItem")
    : m.outcome === "Win" && m.sharedWin ? t("history.sharedWin")
    : m.outcome && m.gameMode === "COOPERATIVE" ? t(`history.team.${m.outcome}`)
    : m.outcome ? t(`statistics:outcomes.${m.outcome}`) : t("statistics:undefinedItem");
  const activeItems = [
    filters.range !== "all" ? { key: "range", label: rangeLabel(filters.range), onRemove: () => change({ range: "all" }) } : null,
    filters.gameId ? { key: "game", label: gameLabel, onRemove: () => change({ gameId: undefined }) } : null,
    filters.mode ? { key: "mode", label: modeLabel, onRemove: () => change({ mode: undefined }) } : null,
  ].filter((f): f is { key: string; label: string; onRemove: () => void } => !!f);

  // The common list pattern (6.1): result chips, count and «Filtros (n)», what is applied as removable chips.
  const header = <View style={styles.header}>
    <FilterChips items={RESULTS.map(key => ({ key, label: t(`history.results.${key}`) }))} value={filters.result} onChange={result => change({ result })} />
    <ListToolbar filterCount={active} onFilters={openFilters}
      count={page && !error ? [t("history.count", { count: page.total }), filters.range === "all" ? t("history.tenYears") : null].filter(Boolean).join(" · ") : undefined} />
    <ActiveFilters items={activeItems} onClearAll={() => setFilters(f => ({ ...DEFAULT, result: f.result }))} />
  </View>;

  const footer = page && page.items.length < page.total && !error
    ? <View style={styles.footer}><Button title={loadingMore ? t("history.loadingMore") : t("history.more")} disabled={loadingMore} onPress={() => { void load(filters, page.items.length); }} /></View>
    : undefined;

  const empty = loading ? <ScreenState loading message={t("ui.loading")} />
    : error ? <ScreenState error message={t("history.error")} onRetry={() => { void load(filters, 0); }} retryLabel={t("ui.retry")} />
    : filtered ? <EmptyState title={t("history.noResultsTitle")} message={t("history.noResults")} action={<Button title={t("history.clear")} onPress={() => setFilters(DEFAULT)} />} />
    : <EmptyState title={t("history.emptyTitle")} message={t("history.emptyBody")} action={<Button variant="primary" icon="plus" title={t("history.register")} onPress={() => router.push(ROUTES.REGISTER_MATCH)} />} />;

  const pick = (key: string, title: string, selected: boolean, onPress: () => void, first: boolean, lead?: ReactNode) =>
    <Row key={key} first={first} title={title} end="check" selected={selected} inset={lead ? 72 : undefined} lead={lead} onPress={() => { onPress(); setSheet("main"); }} />;

  return <>
    <FlatList
      data={loading || error ? [] : page?.items ?? []}
      keyExtractor={item => item.id}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.primary]} tintColor={colors.primary}
        onRefresh={() => { setRefreshing(true); void loadOptions(); void load(filters, 0, true); }} />}
      renderItem={({ item, index }) => {
        const rating = item.personalRating == null ? null : formatRating(item.personalRating, language);
        const pending = [item.ratingPending ? t("history.toRate") : null, item.durationPending ? t("history.durationPending") : null].filter(Boolean) as string[];
        return <List><Row first={index === 0} inset={72} strongTitle title={item.gameName} lead={<GameCover uri={item.gameImageUrl} size={44} />}
          subtitle={[formatDate(item.matchDate, language), t(`statistics:modes.${item.gameMode}`)].join(" · ")}
          detail={<View style={styles.detail}>
            <Text style={[type.caption, styles.result, item.outcome === "Win" && item.resultSource !== "Legacy" && styles.win]}>{outcome(item)}</Text>
            {pending.map(p => <Badge key={p} label={p} tone="pending" />)}
          </View>}
          value={rating ?? undefined}
          accessibilityLabel={[item.gameName, formatDate(item.matchDate, language), outcome(item), rating ? t("history.rating", { value: rating }) : null, ...pending].filter(Boolean).join(", ")}
          onPress={() => router.push({ pathname: ROUTES.MATCH_DETAILS, params: { id: item.id } } as never)} /></List>;
      }}
    />

    <Sheet visible={sheet !== null} onClose={() => setSheet(null)} closeLabel={t("history.close")}
      title={sheet === "range" ? t("history.period") : sheet === "game" ? t("history.game") : sheet === "mode" ? t("history.mode") : t("history.filters")}
      left={sheet && sheet !== "main" ? { label: t("history.filters"), back: true, onPress: () => setSheet("main") } : { label: t("common:filters.cancel"), onPress: () => setSheet(null) }}
      right={sheet === "main" ? { label: t("common:filters.apply"), bold: true, onPress: applyDraft } : undefined}>
      {sheet === "main" && <>
        <List>
          <Row first title={t("history.period")} value={rangeLabel(draft.range)} onPress={() => setSheet("range")} />
          <Row title={t("history.game")} value={gameName(draft)} onPress={() => setSheet("game")} />
          <Row title={t("history.mode")} value={modeName(draft)} onPress={() => setSheet("mode")} />
        </List>
        {draftActive > 0 && <List><Row first title={t("history.clear")} tone="link" end="none" onPress={() => setDraft(d => ({ ...DEFAULT, result: d.result }))} /></List>}
        <Button variant="primary" title={t("common:filters.apply")} onPress={applyDraft} />
      </>}
      {sheet === "range" && <List>
        {["all", "month", ...years].map((range, index) => pick(range, rangeLabel(range), draft.range === range, () => changeDraft({ range }), index === 0))}
      </List>}
      {sheet === "game" && <>
        {games.length > 8 && <SearchField value={gameQuery} onChangeText={setGameQuery} placeholder={t("history.searchGame")} />}
        <List>
          {pick("all", t("history.allGames"), !draft.gameId, () => changeDraft({ gameId: undefined }), true)}
          {games.filter(game => game.name.toLocaleLowerCase().includes(gameQuery.trim().toLocaleLowerCase()))
            .map(game => pick(game.gameId, game.name, draft.gameId === game.gameId, () => changeDraft({ gameId: game.gameId }), false, <GameCover uri={game.imageUrl} size={44} />))}
        </List>
      </>}
      {sheet === "mode" && <List>
        {([undefined, ...MODES] as (Mode | undefined)[]).map((mode, index) => pick(mode ?? "all", mode ? t(`statistics:modes.${mode}`) : t("history.allModes"), draft.mode === mode, () => changeDraft({ mode }), index === 0))}
      </List>}
    </Sheet>
  </>;
}

const styles = themedStyles(() => ({
  list: { padding: space.lg, paddingTop: space.xs, paddingBottom: 32 },
  header: { gap: space.sm, marginBottom: space.sm },
  detail: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, marginTop: 2 },
  result: { color: colors.text },
  win: { color: colors.primary, fontWeight: "600" },
  footer: { marginTop: space.md },
}));
