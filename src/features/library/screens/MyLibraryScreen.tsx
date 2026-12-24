import { colors, space, themedStyles, type, useThemeScheme } from "@/src/ui/theme";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import { router } from "expo-router";
import Toast from "react-native-toast-message";
import { useTranslation } from "react-i18next";
import { Button, Note, SearchField } from "@/src/ui/components";


import { CollectionTabs, CollectionTab } from "../components/CollectionTabs";
import { CollectionToolbar } from "../components/CollectionToolbar";
import { CollectionFiltersSheet } from "../components/CollectionFiltersSheet";
import { CollectionSortSheet } from "../components/CollectionSortSheet";
import { ActiveFilterChips, activeFilterItems } from "../components/ActiveFilterChips";
import { CollectionQuickFilters, QUICK_KEYS } from "../components/CollectionQuickFilters";
import { ChooseToPlaySheet } from "../components/ChooseToPlaySheet";
import { NoResults } from "@/src/ui/Filters";
import ScreenState, { StaleNotice } from "@/src/ui/ScreenState";
import { useReloadOnReturn } from "@/src/hooks/useReloadOnReturn";
import { recall, useAccountId, useAccountPreference, useRemember, useRememberedRef } from "@/src/shared/hooks/useAccountMemory";
import { CollectionGridCard } from "../components/CollectionGridCard";
import { CollectionListItem } from "../components/CollectionListItem";
import { CollectionEmptyState } from "../components/CollectionEmptyState";
import { CollectionSkeleton } from "../components/CollectionSkeleton";
import { CollectionGameActionsSheet } from "../components/CollectionGameActionsSheet";
import { PersonalTagsSheet } from "../components/PersonalTagsSheet";
import { usePersonalTags } from "../hooks/usePersonalTags";
import { CollectionHighlight } from "../components/CollectionHighlight";
import ManageLibraryEntryModal from "../components/ManageLibraryEntryModal";

import { useLibraryActions } from "../hooks/useLibraryActions";
import { useUserLibrary } from "../hooks/useUserLibrary";
import { usePlayedGames } from "../hooks/usePlayedGames";
import { useViewModePreference } from "../hooks/useViewModePreference";
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { UserGameLibrary } from "../types/UserGameLibrary";
import {
  buildCollectionEntries, CollectionEntry, CollectionFilters, EMPTY_FILTERS, withKnownTags,
  countActiveFilters, applyFilters, sortEntries, sortOptionsForTab, SortOption, unknownForFilters, priceSummary, pickToPlay, typicalMinutes,
} from "../utils/collectionHelpers";
import { ROUTES } from "@/src/constants/routes";

/**
 * «A minha coleção» (direction C, C1): search, states with counts, quick filters (C6, with duration C7), the common
 * toolbar (count, Filtros, Ordenar, grelha/lista), what is applied as removable chips, what was left out for lack of
 * data, the registered value of «Tenho» (BL01) and «Escolher o que jogar» from the filtered list (C2). D5: the cards
 * have no registration button.
 */
export default function MyLibraryScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("library");
  const { width, fontScale } = useWindowDimensions();
  const { library = [], loading, error, offline, refetch } = useUserLibrary({ refresh: true });
  const { playedGames, loading: playedLoading, error: playedError, offline: playedOffline, refetch: refetchPlayed } = usePlayedGames({ refresh: true });
  // E8-02: the play counts change with every match registered elsewhere; reloaded on return only then.
  useReloadOnReturn("play", () => { void refetchPlayed(); });
  const { updateGame } = useLibraryActions();
  const { viewMode, setViewMode } = useViewModePreference();

  // Tab, search and filters are kept per account while the app is open (back from a game, or from Descobrir).
  const account = useAccountId();
  const [activeTab, setActiveTab] = useState<CollectionTab>(() => recall(account, "library:tab", "ALL"));
  const [search, setSearch] = useState(() => recall(account, "library:search", ""));
  const [refreshing, setRefreshing] = useState(false);
  const [manageEntry, setManageEntry] = useState<UserGameLibrary | null>(null);
  const [actionsEntry, setActionsEntry] = useState<CollectionEntry | null>(null);

  const [filters, setFilters] = useState<CollectionFilters>(() => recall(account, "library:filters", EMPTY_FILTERS));
  useRemember("library:tab", activeTab);
  useRemember("library:search", search);
  useRemember("library:filters", filters);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [sortVisible, setSortVisible] = useState(false);
  const [chosen, setChosen] = useState<CollectionEntry | null>(null);
  // 7.4: the personal tags sheet, for one game or for managing them all (a new state after the others: test indices stay).
  const [tagsFor, setTagsFor] = useState<{ game: { id: string; name: string } | null } | null>(null);
  const personalTags = usePersonalTags();
  const tagNames = useMemo(() => Object.fromEntries((personalTags.tags ?? []).map(tag => [tag.id, tag.name])), [personalTags.tags]);
  // Tags deleted elsewhere leave the remembered filters.
  useEffect(() => { if (personalTags.tags) setFilters(f => withKnownTags(f, personalTags.tags!.map(tag => tag.id))); }, [personalTags.tags]);

  const availableSorts = useMemo(() => sortOptionsForTab(activeTab), [activeTab]);
  // Sort per tab, saved on the device for this account; an option the tab does not offer falls back to its first.
  const { value: sort, setValue: setSort } = useAccountPreference<SortOption>(`library-sort-${activeTab}`, availableSorts[0], v => (availableSorts as string[]).includes(v));
  const scrollY = useRememberedRef("library:scroll", 0);

  const allEntries = useMemo(() => {
    const entries = buildCollectionEntries(library, playedGames);
    if (!personalTags.tags?.length) return entries;
    const byGame = new Map<string, string[]>();
    for (const tag of personalTags.tags) for (const gameId of tag.gameIds) byGame.set(gameId, [...(byGame.get(gameId) ?? []), tag.id]);
    return entries.map(e => byGame.has(e.gameId) ? { ...e, tagIds: byGame.get(e.gameId) } : e);
  }, [library, playedGames, personalTags.tags]);

  // Tab counts follow the search and the filters, over the whole library.
  const narrowed = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applyFilters(query ? allEntries.filter(e => e.gameName.toLowerCase().includes(query)) : allEntries, filters);
  }, [allEntries, search, filters]);
  const counts = useMemo(() => ({
    total: narrowed.length,
    owned: narrowed.filter(e => e.status === GameLibraryStatus.Owned).length,
    wishlist: narrowed.filter(e => e.status === GameLibraryStatus.Wishlist).length,
    played: narrowed.filter(e => e.timesPlayed > 0).length,
  }), [narrowed]);
  const value = useMemo(() => priceSummary(allEntries), [allEntries]);
  const showDuration = useMemo(() => allEntries.some(e => typicalMinutes(e) != null), [allEntries]);

  const tabFiltered = useMemo(() => {
    if (activeTab === "ALL") return allEntries;
    if (activeTab === "PLAYED") return allEntries.filter((e) => e.timesPlayed > 0);
    return allEntries.filter((e) => e.status === activeTab);
  }, [allEntries, activeTab]);

  const searchFiltered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tabFiltered;
    return tabFiltered.filter((e) => e.gameName.toLowerCase().includes(query));
  }, [tabFiltered, search]);

  const filterCount = useMemo(() => countActiveFilters(filters), [filters]);

  const visibleEntries = useMemo(() => {
    const filtered = applyFilters(searchFiltered, filters);
    return sortEntries(filtered, sort);
  }, [searchFiltered, filters, sort]);

  // «Adicionar à coleção» on a wish (D5: the cards have no registration button).
  const handlePrimaryAction = useCallback(
    async (entry: CollectionEntry) => {
      if (entry.status !== GameLibraryStatus.Wishlist) return;
      try {
        await updateGame(entry.gameId, GameLibraryStatus.Owned, entry.pricePaid);
        Toast.show({ type: "success", text1: t("ui.added", { name: entry.gameName }) });
      } catch (err) {
        console.error("Erro ao mover para a coleção:", err);
        Toast.show({ type: "error", text1: t("ui.addError") });
      }
    },
    [updateGame, t]
  );

  const handleCardPress = useCallback((entry: CollectionEntry) => {
    router.push({ pathname: ROUTES.GAME_DETAILS, params: { id: entry.gameId } });
  }, []);

  const openManageModal = useCallback(
    (entry: CollectionEntry) => {
      if (!entry.libraryEntryId) return;
      const fullEntry = library.find((e) => e.id === entry.libraryEntryId);
      if (fullEntry) setManageEntry(fullEntry);
    },
    [library]
  );

  const handleLongPress = useCallback(
    (entry: CollectionEntry) => openManageModal(entry),
    [openManageModal]
  );

  async function onRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([refetch(), refetchPlayed()]);
    } finally {
      setRefreshing(false);
    }
  }

  const isLoading = (loading || playedLoading) && allEntries.length === 0;
  const failed = !!(error || playedError), failedOffline = offline || playedOffline, noData = allEntries.length === 0;
  const tabLabel = t(`ui.${activeTab === "ALL" ? "all" : activeTab === "PLAYED" ? "playedTab" : activeTab === GameLibraryStatus.Owned ? "owned" : "wanted"}`);
  const unknown = unknownForFilters(searchFiltered, filters);

  const emptyVariant =
    filterCount > 0 ? "filters" :
      search.trim() ? "search" :
        activeTab === GameLibraryStatus.Wishlist ? "wishlist" :
          activeTab === "PLAYED" ? "played" : "collection";

  const columns = viewMode === "grid" && width >= 360 && fontScale <= 1.25 ? 2 : 1;
  const narrowedBy = search.trim() || filterCount > 0;
  const locale = i18n.resolvedLanguage === "pt" ? "pt-PT" : "en-GB";
  // C2: from what is shown now — only games you have; the reason repeats what narrows the choice.
  const choosable = visibleEntries.filter(e => e.status === GameLibraryStatus.Owned && !e.isExpansion);
  const chooseReason = activeFilterItems(filters, setFilters, t, [], tagNames).map(f => f.label).join(" · ") || null;
  const listHeader = (
    <View style={styles.header}>
      <SearchField value={search} onChangeText={setSearch} placeholder={t("ui.searchPlaceholder")} />
      {/* E8-01: without any list, the failure takes the place of the collection; with one, it stays and says so. */}
      {failed && (noData
        ? <ScreenState error message={t(failedOffline ? "common:errors.network" : "toast.loadErrorDescription")} onRetry={() => { void onRefresh(); }} retryLabel={t("screen.retry")} />
        : <StaleNotice offline={failedOffline} onRetry={() => { void onRefresh(); }} />)}

      <CollectionTabs active={activeTab} onChange={setActiveTab} counts={failed && noData ? undefined : { total: counts.total, owned: counts.owned, wishlist: counts.wishlist, played: counts.played }} />
      <CollectionQuickFilters filters={filters} onChange={setFilters} showDuration={showDuration} />
      <ActiveFilterChips filters={filters} onChange={setFilters} onClearAll={() => setFilters(EMPTY_FILTERS)} except={QUICK_KEYS} tagNames={tagNames} />

      <CollectionToolbar
        count={failed && noData ? undefined : narrowedBy ? t("ui.resultsOf", { shown: visibleEntries.length, total: tabFiltered.length }) : t("ui.gamesCount", { count: visibleEntries.length })}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        activeFilterCount={filterCount}
        onFiltersPress={() => setFiltersVisible(true)}
        sort={sort}
        onSortPress={() => setSortVisible(true)}
      />
      {filterCount > 0 && unknown > 0 && visibleEntries.length > 0 && <Note>{t("common:filters.unknownLeftOut", { count: unknown })}</Note>}
      {activeTab === GameLibraryStatus.Owned && !narrowedBy && value.owned > 0 && (
        <Text style={styles.spent}>{t("ui.collectionValue")}: <Text style={styles.spentValue}>{new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(value.total)}</Text>
          {[` · ${t("ui.pricedCount", { count: value.priced })}`, value.free ? ` (${t("ui.freeCount", { count: value.free })})` : "", value.unknown ? ` · ${t("ui.unknownPrice", { count: value.unknown })}` : ""].join("")}</Text>
      )}
      {choosable.length > 0 && <View style={styles.choose}>
        <Button size="sm" variant="secondary" icon="dice-multiple-outline" title={t("ui.chooseButton")} onPress={() => setChosen(pickToPlay(choosable))} />
      </View>}

      {activeTab === GameLibraryStatus.Owned && !narrowedBy && <CollectionHighlight entries={allEntries} onViewGame={handleCardPress} />}
    </View>
  );

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          key={`${viewMode}-${columns}`}
          data={isLoading ? [] : visibleEntries}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={isLoading ? (
            <View accessibilityLabel={t("common:loading")} accessibilityState={{ busy: true }}>
              <CollectionSkeleton viewMode={viewMode} />
            </View>
          ) : error || playedError ? undefined : filterCount > 0 ? (
            <NoResults onAdjust={() => setFiltersVisible(true)} onClear={() => setFilters(EMPTY_FILTERS)}
              detail={[t("ui.activeIn", { tab: tabLabel, filters: activeFilterItems(filters, setFilters, t, [], tagNames).map(f => f.label).join(" · ") }),
                unknown ? t("common:filters.unknownLeftOut", { count: unknown }) : null].filter(Boolean).join(" ")} />
          ) : (
            <CollectionEmptyState
              variant={emptyVariant as any}
              onActionPress={
                filterCount > 0 ? () => setFilters(EMPTY_FILTERS) :
                  search.trim() ? () => setSearch("") :
                    () => router.push("/games/search")
              }
            />
          )}
          keyExtractor={(item) => item.gameId}
          numColumns={columns}
          renderItem={({ item, index }) =>
            viewMode === "grid" ? (
              // E8-07: in two columns each card is half the row, so an odd last card keeps the size of the others.
              <View style={[styles.gridItemWrap, columns === 2 && (index % 2 === 0 ? styles.gridHalfStart : styles.gridHalfEnd)]}>
                <CollectionGridCard entry={item} showStatus={activeTab === "ALL"}
                  onPress={() => handleCardPress(item)} onLongPress={() => handleLongPress(item)}
                  onPrimaryAction={() => handlePrimaryAction(item)} onMenuPress={() => setActionsEntry(item)} />
              </View>
            ) : (
              <CollectionListItem entry={item} showStatus={activeTab === "ALL"}
                onPress={() => handleCardPress(item)} onLongPress={() => handleLongPress(item)}
                onPrimaryAction={() => handlePrimaryAction(item)} onMenuPress={() => setActionsEntry(item)} />
            )
          }
          // Large collections: render in small batches and keep only what is near the screen.
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
          }
          contentContainerStyle={styles.listContent}
          contentOffset={{ x: 0, y: scrollY.current }}
          onScroll={e => { scrollY.current = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={64}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      </KeyboardAvoidingView>

      {manageEntry?.game && (
        <ManageLibraryEntryModal
          visible
          onClose={() => setManageEntry(null)}
          game={manageEntry.game}
          entry={manageEntry}
        />
      )}

      <CollectionGameActionsSheet
        visible={!!actionsEntry}
        entry={actionsEntry}
        onClose={() => setActionsEntry(null)}
        onEdit={(entry) => openManageModal(entry)}
        onTags={entry => setTagsFor({ game: { id: entry.gameId, name: entry.gameName } })}
      />

      <PersonalTagsSheet visible={!!tagsFor} game={tagsFor?.game} tags={personalTags.tags ?? []} onClose={() => setTagsFor(null)}
        onCreate={personalTags.create} onRename={personalTags.rename} onRemove={personalTags.remove} onSaveGame={personalTags.setGameTags} />

      <CollectionFiltersSheet
        visible={filtersVisible}
        filters={filters}
        entries={searchFiltered}
        onApply={setFilters}
        onClose={() => setFiltersVisible(false)}
        tags={personalTags.tags ?? undefined}
        onManageTags={() => { setFiltersVisible(false); setTagsFor({ game: null }); }}
      />

      <ChooseToPlaySheet entry={chosen} pool={choosable.length} reason={chooseReason}
        onAnother={() => setChosen(pickToPlay(choosable, chosen?.gameId))} onClose={() => setChosen(null)}
        onOpen={entry => { setChosen(null); handleCardPress(entry); }} />

      <CollectionSortSheet
        visible={sortVisible}
        options={availableSorts}
        active={sort}
        onSelect={setSort}
        onClose={() => setSortVisible(false)}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  header: { gap: space.sm, paddingBottom: space.sm },
  choose: { flexDirection: "row" },
  content: { flex: 1, width: "100%", maxWidth: 680, alignSelf: "center" },
  gridHalfStart: { flex: 0, width: "50%", paddingRight: space.md / 2 },
  gridHalfEnd: { flex: 0, width: "50%", paddingLeft: space.md / 2 },
  gridItemWrap: { flex: 1, marginBottom: space.md },
  listContent: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xl + space.sm },
  spent: { ...type.caption, marginBottom: space.sm },
  spentValue: { fontWeight: "600", color: colors.text },
}));
