/**
 * Phase 7 — «Para jogar» on Início: up to three games you have that wait for you (forgotten favourites, then never
 * played), each opening its page, and «Escolher um jogo» to choose with criteria. Not shown when nothing waits.
 */
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { colors, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { CollectionEntry } from "@/src/features/library/utils/collectionHelpers";
import { translatedRelativeDate } from "@/src/features/library/utils/translatedRelativeDate";

type T = (key: string, o?: Record<string, unknown>) => string;

/** `lt` is the library's translation (its relative dates: «há 5 meses»). */
export function waitingReason(e: CollectionEntry, t: T, lt: T): string {
  if (e.timesPlayed === 0) return t("toPlay.never");
  const when = translatedRelativeDate(e.lastPlayedAt, lt as never);
  return when ? t("toPlay.last", { when }) : t("toPlay.played", { count: e.timesPlayed });
}

/** `slots`: how many fit in the row (2, or 3 on a wide screen); fewer games keep the same card size. */
export function WaitingGames({ games, slots = games.length, onOpen }: { games: CollectionEntry[]; slots?: number; onOpen: (game: CollectionEntry) => void }) {
  useThemeScheme();
  const { t } = useTranslation("dashboard");
  const { t: lt } = useTranslation("library");
  return <View style={styles.row}>
    {games.map(g => <Pressable key={g.gameId} style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={() => onOpen(g)}
      accessibilityRole="button" accessibilityLabel={`${g.gameName}. ${waitingReason(g, t, lt)}`}>
      <View style={styles.cover}><GameCover uri={g.gameImageUrl} style={styles.image} /></View>
      <View style={styles.text}>
        <Text style={[type.body, strong]} numberOfLines={2}>{g.gameName}</Text>
        <Text style={type.micro} numberOfLines={2}>{waitingReason(g, t, lt)}</Text>
      </View>
    </Pressable>)}
    {Array.from({ length: Math.max(0, slots - games.length) }, (_, i) => <View key={"empty-" + i} style={styles.spacer} />)}
  </View>;
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", gap: space.md },
  card: { flex: 1, minWidth: 0, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hair, overflow: "hidden" },
  spacer: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  cover: { aspectRatio: 4 / 3, backgroundColor: colors.track },
  image: { width: "100%", height: "100%" },
  text: { padding: space.sm, gap: 2 },
}));
