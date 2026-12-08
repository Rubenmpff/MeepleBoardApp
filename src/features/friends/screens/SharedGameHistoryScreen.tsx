/**
 * Every match of one game you played with a friend: the game, how many and when last, each match as recorded, and
 * the way to the statistics of this game with this friend (Estatísticas → Companhia, computed by the API — results,
 * shared victories, draws, scores). F04: without its ids the screen says so instead of loading forever.
 */
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { Avatar, List, Note, Row, Section } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDuration } from "@/src/ui/format";
import { ROUTES } from "@/src/constants/routes";
import { rangeQuery } from "@/src/features/games/matches/screens/MatchHistoryScreen";
import { getSharedMatchesForGame, SharedMatchDetail } from "../services/friendshipService";
import SharedMatchRow from "../components/SharedMatchRow";

export default function SharedGameHistoryScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("friends");
  const { id, gameId, name = "" } = useLocalSearchParams<{ id: string; gameId: string; name?: string }>();
  const router = useRouter();
  const [matches, setMatches] = useState<SharedMatchDetail[] | null>(null);
  const [error, setError] = useState(!id || !gameId);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    if (!id || !gameId) { setError(true); return; }
    setError(false);
    try { setMatches(await getSharedMatchesForGame(id, gameId)); }
    catch { setError(true); }
    finally { setRefreshing(false); }
  }, [id, gameId]);
  useEffect(() => { void load(); }, [load]);

  const title = t("text.sharedHistory");
  if (error) return <ScreenLayout title={title}><ScreenState error message={t("text.unableToLoadSharedHistory")} onRetry={id && gameId ? load : undefined} retryLabel={t("text.retry")} /></ScreenLayout>;
  if (!matches) return <ScreenLayout title={title}><ScreenState loading message={t("text.loadingHistory")} /></ScreenLayout>;
  const first = matches[0];
  const minutes = matches.reduce((sum, m) => sum + (m.durationInMinutes ?? 0), 0);
  const statistics = () => router.push({ pathname: "/statistics/company", params: { ...rangeQuery("all", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), period: "custom", friendId: id, gameId, ...(first ? { gameName: first.gameName } : {}) } } as never);

  return <ScreenLayout title={title}>
    <ScrollView contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} colors={[colors.primary]} tintColor={colors.primary} />}>
      {first ? <>
        <View style={styles.header}>
          <GameCover uri={first.imageUrl ?? undefined} size={64} />
          <View style={styles.flex}>
            <Text style={type.title} accessibilityRole="header">{first.gameName}</Text>
            <Text style={type.caption}>{[t("people.matchesCount", { count: matches.length }), minutes ? formatDuration(minutes, i18n.language) : null,
              `${t("text.lastPlayed")}: ${formatDate(first.matchDate, i18n.language)}`].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
        <List><Row first inset={68} lead={<Avatar name={name || "?"} userId={id} size={36} />} title={t("people.statisticsWith", { name })} subtitle={t("people.statisticsGameHint")} onPress={statistics} /></List>
        <Section title={t("text.matches")} note={String(matches.length)}>
          <List>{matches.map((m, i) => <SharedMatchRow key={m.matchId} inGame match={m} friendName={name} first={i === 0}
            onPress={() => router.push({ pathname: ROUTES.MATCH_DETAILS, params: { id: m.matchId } } as never)} />)}</List>
        </Section>
      </> : <Note>{t("text.noSharedMatchesForThisGameYet")}</Note>}
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({
  content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg },
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1, minWidth: 0, gap: 2 },
}));
