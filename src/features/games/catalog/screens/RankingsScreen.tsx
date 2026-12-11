/**
 * RankingsScreen.tsx
 *
 * Dois separadores:
 *   - Geral: nota média de TODOS os jogadores do MeepleBoard (MeepleBoardScore),
 *            comparada com o BGG ao lado.
 *   - Minha: só os jogos que TU avaliaste, ordenados pela média das TUAS
 *            próprias notas — não mistura com as avaliações de outros jogadores.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { View, FlatList, ActivityIndicator, TouchableOpacity, Image } from "react-native";
import { Text } from "@/src/ui/Text";
import { useRouter } from "expo-router";
import { EmptyState, Glyph, Segmented } from "@/src/ui/components";
import { colors as ui, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatRating } from "@/src/ui/format";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import ScreenHeader from "@/src/ui/ScreenHeader";
import gameService from "../services/gameService";
import { Game } from "../types/Game";
import ScreenState from "@/src/ui/ScreenState";
import { ROUTES } from "@/src/constants/routes";

const PAGE_SIZE = 20;
type Tab = "geral" | "minha";

export default function RankingsScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("games");
  const router = useRouter();
  const { t: tn } = useTranslation("navigation");
  const { t: tc } = useTranslation("common");

  const [tab, setTab] = useState<Tab>("geral");
  const [games, setGames] = useState<Game[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failedPage, setFailedPage] = useState<number | null>(null);

  // N01: only the latest request may change the list. A new tab or a first page cancels whatever is in flight,
  // a late answer from an older request is ignored, and one «more» page is asked for at a time.
  const request = useRef(0);
  const inFlight = useRef<AbortController | null>(null);
  const appending = useRef(false);

  const loadPage = useCallback(async (page: number, append: boolean, activeTab: Tab) => {
    if (append && appending.current) return;
    if (!append) { inFlight.current?.abort(); appending.current = false; }
    const id = ++request.current;
    const controller = new AbortController();
    inFlight.current = controller;
    appending.current = append;
    const current = () => id === request.current;
    try {
      setFailedPage(null);
      if (append) setLoadingMore(true); else { setLoading(true); setGames([]); }
      const res = activeTab === "minha"
        ? await gameService.getMyRankings(page, PAGE_SIZE, { signal: controller.signal })
        : await gameService.getRankings(page, PAGE_SIZE, "meepleboard", { signal: controller.signal });
      if (!current()) return;
      // No ranked games yet: the API answers 204 without a body.
      const received: Game[] = Array.isArray(res?.data) ? res.data : [];
      // A game that moved between pages while scrolling is shown once, where it was first seen.
      setGames((prev) => append ? [...prev, ...received.filter((g) => !prev.some((p) => p.id === g.id))] : received);
      setTotalPages(res?.totalPages || 1);
      setPageIndex(page);
    } catch (err) {
      if (!current()) return;
      console.error("Erro ao carregar rankings", err);
      setFailedPage(page);
      if (!append) setGames([]);
    } finally {
      if (current()) { setLoading(false); setLoadingMore(false); appending.current = false; inFlight.current = null; }
    }
  }, []);

  useEffect(() => {
    loadPage(0, false, tab);
    return () => { request.current++; inFlight.current?.abort(); };
  }, [loadPage, tab]);

  const handleLoadMore = () => {
    if (loading || loadingMore || pageIndex + 1 >= totalPages) return;
    loadPage(pageIndex + 1, true, tab);
  };

  const goToGame = (id: string) => {
    router.push({ pathname: ROUTES.GAME_DETAILS, params: { id } });
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={["top", "left", "right", "bottom"]}
    >
      <View style={styles.headerWrap}>
        <ScreenHeader
          mode="back"
          appearance="refresh"
          leftAccessibilityLabel={tn("back")}
          title={t("rankings.title", { defaultValue: "Rankings de Jogos" })}
        />
      </View>

      <View style={styles.segment}>
        <Segmented items={[{ key: "geral", label: t("rankings.tabGeneral", { defaultValue: "Geral" }) }, { key: "minha", label: t("rankings.tabMine", { defaultValue: "Minha" }) }]}
          value={tab} onChange={setTab} />
        {/* How the list is sorted: plain text, never a control. */}
        <Text style={[type.caption, styles.explain]}>
          {tab === "minha"
            ? t("rankings.subtitleMine", { defaultValue: "Ordenado pelas tuas próprias avaliações" })
            : t("rankings.subtitleMinimum")}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ScreenState loading message={tc("loading")} />
        </View>
      ) : failedPage === 0 ? (
        <View style={styles.center}>
          <ScreenState error message={t("rankings.loadError")} onRetry={() => loadPage(0, false, tab)} retryLabel={tc("retry")} />
        </View>
      ) : (
      <FlatList
        data={games}
        keyExtractor={(item, i) => item.id ?? String(i)}
        contentContainerStyle={styles.listContent}
        onEndReachedThreshold={0.4}
        onEndReached={handleLoadMore}
        ListEmptyComponent={
          <EmptyState title={t("rankings.title", { defaultValue: "Rankings de Jogos" })}
            message={tab === "minha"
              ? t("rankings.emptyMine", { defaultValue: "Ainda não avaliaste nenhum jogo. Avalia uma partida no diário!" })
              : t("rankings.empty", { defaultValue: "Ainda não há jogos avaliados. Sê o primeiro a avaliar uma partida no diário!" })} />
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={ui.primary} />
          ) : failedPage != null ? (
            <ScreenState error message={t("rankings.loadError")} onRetry={() => loadPage(failedPage, true, tab)} retryLabel={tc("retry")} />
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.row}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            onPress={() => goToGame(item.id)}
            activeOpacity={0.85}
          >
            <View style={styles.rankBadge}>
              {/* Equal MeepleBoard means share the position (from the API); the personal tab keeps its order. */}
              <Text style={styles.rankBadgeText}>{tab === "geral" ? item.meepleBoardRank ?? index + 1 : index + 1}</Text>
            </View>

            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.thumbPlaceholder]}>
                <Glyph name="package-variant-closed" size={22} color={ui.icon} />
              </View>
            )}

            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.gameName}>{item.name}</Text>
              <Text style={styles.ratings}>
                {tab === "minha"
                  ? item.personalAverageRating != null ? t("rankings.yourRating", { value: formatRating(item.personalAverageRating, i18n.language) }) : ""
                  : [item.meepleBoardScore != null ? t("listItem.meepleBoardRating", { value: formatRating(item.meepleBoardScore / 10, i18n.language) }) : null,
                    item.meepleBoardRatingsCount ? t("ratingsInfo.ratings", { count: item.meepleBoardRatingsCount }) : null,
                    item.averageRating != null ? t("listItem.bggRating", { value: formatRating(item.averageRating, i18n.language) }) : null].filter(Boolean).join(" · ")}
              </Text>
            </View>

            <Glyph name="chevron-right" size={22} />
          </TouchableOpacity>
        )}
      />
      )}
    </SafeAreaView>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: ui.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  headerWrap: { paddingHorizontal: space.lg, paddingTop: space.sm },
  segment: { paddingHorizontal: space.lg, paddingTop: space.xs, gap: space.sm },
  explain: { paddingHorizontal: space.xs },
  listContent: { padding: space.lg, paddingBottom: space.xl, flexGrow: 1, gap: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 10, paddingHorizontal: space.lg, minHeight: 72,
    backgroundColor: ui.card, borderWidth: 1, borderColor: ui.line, borderRadius: radius.card, borderCurve: "continuous" },
  rankBadge: { minWidth: 28, minHeight: 28, padding: 4, borderRadius: 14, backgroundColor: ui.primarySoft, alignItems: "center", justifyContent: "center" },
  rankBadgeText: { ...type.caption, fontWeight: "800", color: ui.primary, fontVariant: ["tabular-nums"] },
  thumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: ui.hero },
  thumbPlaceholder: { alignItems: "center", justifyContent: "center" },
  gameName: { ...type.body, ...strong },
  ratings: type.caption,
}));
