/**
 * One match in a list of matches (Jogar → Partidas and the matches behind a statistic): the game, date and mode, the
 * result as it was recorded (a shared victory says so; an older record is never read as a result), what still waits,
 * and your rating. `extra` adds lines a statistic needs (scores, a friend's result).
 */
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { Badge, Row } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatRating } from "@/src/ui/format";
import { SupportingMatch } from "@/src/features/statistics/types/Statistics";

export function matchOutcomeText(m: SupportingMatch, t: (key: string) => string) {
  return m.resultSource === "Legacy" ? t("statistics:legacyItem")
    : m.outcome === "Win" && m.sharedWin ? t("matches:history.sharedWin")
    : m.outcome && m.gameMode === "COOPERATIVE" ? t(`matches:history.team.${m.outcome}`)
    : m.outcome ? t(`statistics:outcomes.${m.outcome}`) : t("statistics:undefinedItem");
}

export default function MatchHistoryRow({ item, first, timeZone, extra = [], onPress }: { item: SupportingMatch; first?: boolean; timeZone?: string; extra?: string[]; onPress: () => void }) {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const language = i18n.language;
  const outcome = matchOutcomeText(item, t);
  const date = formatDate(item.matchDate, language, timeZone);
  const rating = item.personalRating == null ? null : formatRating(item.personalRating, language);
  const pending = [item.ratingPending ? t("history.toRate") : null, item.durationPending ? t("history.durationPending") : null].filter(Boolean) as string[];
  return <Row first={first} inset={72} strongTitle title={item.gameName} lead={<GameCover uri={item.gameImageUrl} size={44} />}
    subtitle={[date, t(`statistics:modes.${item.gameMode}`)].join(" · ")}
    detail={<View style={styles.detail}>
      <View style={styles.line}>
        <Text style={[type.caption, styles.result, item.outcome === "Win" && item.resultSource !== "Legacy" && styles.win]}>{outcome}</Text>
        {pending.map(p => <Badge key={p} label={p} tone="pending" />)}
      </View>
      {extra.map(line => <Text key={line} style={type.caption}>{line}</Text>)}
    </View>}
    value={rating ?? undefined}
    accessibilityLabel={[item.gameName, date, outcome, rating ? t("history.rating", { value: rating }) : null, ...pending, ...extra].filter(Boolean).join(", ")}
    onPress={onPress} />;
}

const styles = themedStyles(() => ({
  detail: { gap: 2, marginTop: 2 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  result: { color: colors.text },
  win: { color: colors.primary, fontWeight: "600" },
}));
