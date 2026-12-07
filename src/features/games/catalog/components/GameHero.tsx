/**
 * Top of the game page: the cover with its own proportions, name, year and kind, then the BGG and MeepleBoard
 * ratings side by side (each on its own scale) and the facts sheet. Ratings are shown as they come; nothing
 * is recalculated here. BoardGameGeek data keeps its source and a way to the original page; the facts carry the
 * official «Powered by BGG» logo on its own line under the source.
 */
import { useState } from "react";
import { Image, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import Sheet from "@/src/ui/Sheet";
import { useTranslation } from "react-i18next";
import { Glyph, type Icon } from "@/src/ui/components";
import PoweredByBgg from "@/src/ui/PoweredByBgg";
import { colors, isLarge, radius, space, strong, touch, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatRating, locale } from "@/src/ui/format";
import { Game } from "../types/Game";

type Props = { game: Game; language: string; onOpenBgg: () => void };
/** mine: your average of your match ratings (and how many) — shown beside BGG and MeepleBoard only when you have rated. */
type HeroProps = Props & { topInset: number; mine?: { value: number; count: number } | null };

export default function GameHero({ game, language, onOpenBgg, topInset, mine }: HeroProps) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const { width, fontScale } = useWindowDimensions();
  const large = isLarge(width, fontScale);
  const subtitle = [game.yearPublished ? String(game.yearPublished) : null, t(game.isExpansion ? "ui.expansion" : "ui.baseGame"),
    game.isCooperative ? t("details.facts.cooperative") : null, game.supportsSoloMode ? t("details.facts.solo") : null].filter(Boolean).join(" · ");
  // Behind the status bar, with room for the floating back button.
  return <View style={[styles.hero, { paddingTop: topInset + 56 }]}>
    <View style={styles.cover}>
      {game.imageUrl ? <Image source={{ uri: game.imageUrl }} style={styles.image} resizeMode="contain" accessible={false} />
        : <View style={styles.placeholder}><Glyph name="package-variant-closed" size={56} color={colors.icon} /></View>}
    </View>
    <Text style={styles.name} accessibilityRole="header">{game.name}</Text>
    {!!subtitle && <Text style={[type.caption, styles.center]}>{subtitle}</Text>}
    <Scores game={game} language={language} large={large} onOpenBgg={onOpenBgg} mine={mine} />
  </View>;
}

/** Below this, the MeepleBoard rating shows a discreet «Poucas avaliações». */
export const FEW_RATINGS = 5;

function Scores({ game, language, large, onOpenBgg, mine }: { game: Game; language: string; large: boolean; onOpenBgg: () => void; mine?: { value: number; count: number } | null }) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const [how, setHow] = useState(false);
  const count = (n: number) => new Intl.NumberFormat(locale(language)).format(n);
  const bgg = game.averageRating ? formatRating(game.averageRating, language) : null;
  const meeple = game.meepleBoardScore != null ? formatRating(game.meepleBoardScore / 10, language) : null;
  if (!bgg && !meeple && !mine) return <View style={styles.none} accessible accessibilityLabel={t("details.ratings.noneYet")}>
    <Glyph name="star-outline" size={18} color={colors.icon} />
    <Text style={type.caption}>{t("details.ratings.noneShort")}</Text>
  </View>;
  const votes = game.usersRatedCount ?? game.ratingsCount;
  const bggDetail = [votes ? t("details.ratings.bggVotesShort", { count: votes, value: count(votes) }) : null,
    game.bggRanking ? t("details.ratings.bggRankShort", { rank: count(game.bggRanking) }) : null].filter(Boolean).join(" · ");
  // short: what fits on the tile; label: what is read aloud.
  const tile = (label: string, short: string, dot: string, value: string | null, detail: string, onPress?: () => void) => {
    const accessibilityLabel = value ? `${label}: ${t("details.ratings.outOf", { value })}${detail ? `. ${detail}` : ""}` : `${label}: ${t("details.ratings.noData")}`;
    const body = <>
      <View style={styles.who}>
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <Text style={[styles.label, styles.shrink]} numberOfLines={2}>{short}</Text>
        {onPress && <Glyph name="open-in-new" size={13} color={colors.muted} />}
      </View>
      {value ? <Text style={styles.value}>{value}<Text style={styles.scale}> /10</Text></Text> : <Text style={[type.body, styles.muted]}>{t("details.ratings.noData")}</Text>}
      {!!value && !!detail && <Text style={type.micro}>{detail}</Text>}
    </>;
    return onPress ? <TouchableOpacity style={[styles.tile, large && styles.tileLarge]} onPress={onPress} accessibilityRole="link" accessibilityLabel={accessibilityLabel} accessibilityHint={t("details.bgg.hint")}>{body}</TouchableOpacity>
      : <View style={[styles.tile, large && styles.tileLarge]} accessible accessibilityLabel={accessibilityLabel}>{body}</View>;
  };
  // MeepleBoard: from the first rating, always with the counts; «Poucas avaliações» below 5; «Como se calcula» opens the explanation.
  const meepleTile = (value: string | null) => {
    const ratings = t("ratingsInfo.ratings", { count: game.meepleBoardRatingsCount ?? 0 }), raters = t("ratingsInfo.raters", { count: game.meepleBoardRaters ?? 0 });
    const few = (game.meepleBoardRatingsCount ?? 0) < FEW_RATINGS;
    return <TouchableOpacity style={[styles.tile, large && styles.tileLarge]} onPress={() => setHow(true)} accessibilityRole="button"
      accessibilityLabel={value ? [t("ratingsInfo.tileLabel", { value, ratings, raters }), few ? t("ratingsInfo.few") : null].filter(Boolean).join(". ") : `${t("details.ratings.meepleBoard")}: ${t("details.ratings.noData")}`}
      accessibilityHint={t("ratingsInfo.how")}>
      <View style={styles.who}><View style={[styles.dot, { backgroundColor: colors.info }]} /><Text style={[styles.label, styles.shrink]} numberOfLines={2}>{t("details.ratings.meepleBoard")}</Text></View>
      {value ? <>
        <Text style={styles.value}>{value}<Text style={styles.scale}> /10</Text></Text>
        <Text style={type.micro}><Text style={[strong, { color: colors.text }]}>{ratings}</Text> · {raters}</Text>
        {few && <View style={styles.few}><Text style={[type.micro, strong]}>{t("ratingsInfo.few")}</Text></View>}
        <Text style={[type.micro, strong, { color: colors.primary, marginTop: 2 }]}>{t("ratingsInfo.how")}</Text>
      </> : <Text style={[type.body, styles.muted]}>{t("details.ratings.noData")}</Text>}
    </TouchableOpacity>;
  };
  return <View style={[styles.scores, large && styles.scoresLarge]}>
    {/* Links to BGG only with a BGG rating to show; the facts and the description keep their own source links. */}
    {tile(t("details.ratings.bgg"), t("details.ratings.bggShort"), colors.text, bgg, bggDetail, game.bggId && bgg ? onOpenBgg : undefined)}
    {meepleTile(meeple)}
    {/* «Tu» in the action colour, as everywhere: the average of the ratings you gave your matches of this game. */}
    {mine && tile(t("details.ratings.personal"), t("details.ratings.mineShort"), colors.primary, formatRating(mine.value, language), t("details.ratings.personalHint", { count: mine.count }))}
    <Sheet visible={how} title={t("ratingsInfo.howTitle")} onClose={() => setHow(false)} closeLabel={t("ratingsInfo.close")}>
      <View style={{ gap: space.md, paddingBottom: space.md }}>
        {(["howMean", "howCounts", "howNames", "howUnofficial", "howMine", "howBgg"] as const).map(k => <Text key={k} style={type.body}>{t(`ratingsInfo.${k}`)}</Text>)}
      </View>
    </Sheet>
  </View>;
}

type Fact = { key: string; icon: Icon; value: string; label: string };

/** The facts BGG knows, in a compact sheet; what is missing is simply left out. */
export function GameFacts({ game, language, onOpenBgg }: Props) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const { width, fontScale } = useWindowDimensions();
  const large = isLarge(width, fontScale);
  const range = (min?: number | null, max?: number | null) => min && max ? (min === max ? String(min) : `${min}–${max}`) : String(min || max || "");
  const facts: Fact[] = [
    game.minPlayers || game.maxPlayers ? { key: "players", icon: "account-multiple-outline", value: range(game.minPlayers, game.maxPlayers), label: t("details.facts.players") } : null,
    game.minPlayTime || game.maxPlayTime ? { key: "minutes", icon: "timer-outline", value: range(game.minPlayTime, game.maxPlayTime), label: t("details.facts.minutes") } : null,
    game.minAge ? { key: "age", icon: "human-male-child", value: t("details.facts.ageValue", { value: game.minAge }), label: t("details.facts.age") } : null,
    game.averageWeight ? { key: "weight", icon: "puzzle-outline", value: t("details.facts.weightValue", { value: formatRating(game.averageWeight, language) }), label: t("details.facts.weight") } : null,
  ].filter((f): f is Fact => !!f);
  if (!facts.length) return null;
  // Duration, age and complexity only exist when imported from BGG: name the source and link to it.
  const fromBgg = !!game.bggId && !!(game.minPlayTime || game.maxPlayTime || game.minAge || game.averageWeight);
  const columns = large ? Math.min(2, facts.length) : facts.length;
  return <View style={styles.factsWrap}>
    <View style={styles.facts}>
      {facts.map((f, i) => <View key={f.key} style={[styles.fact, { width: `${100 / columns}%` }, i % columns > 0 && styles.factDivider, i >= columns && styles.factTop]}
        accessible accessibilityLabel={`${f.label}: ${f.value}`}>
        <Glyph name={f.icon} size={18} color={colors.icon} />
        <Text style={styles.factValue}>{f.value}</Text>
        <Text style={[type.micro, styles.center]}>{f.label}</Text>
      </View>)}
    </View>
    {fromBgg && <TouchableOpacity style={styles.source} onPress={onOpenBgg} accessibilityRole="link" accessibilityLabel={t("details.bgg.poweredBy")} accessibilityHint={t("details.bgg.open")}>
      <View style={styles.sourceText}>
        <Glyph name="information-outline" size={14} color={colors.muted} />
        <Text style={[type.micro, styles.flex]}>{t("details.facts.source")}</Text>
      </View>
      <PoweredByBgg height={44} />
    </TouchableOpacity>}
  </View>;
}

const styles = themedStyles(() => ({
  hero: { marginHorizontal: -space.lg, marginTop: -space.lg, paddingBottom: space.xl, paddingHorizontal: space.xl, backgroundColor: colors.hero,
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28, borderCurve: "continuous", alignItems: "center", gap: space.xs },
  cover: { width: "100%", height: 188, marginBottom: space.md, alignItems: "center", justifyContent: "flex-end" },
  image: { width: "100%", height: "100%", shadowColor: colors.shadow, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 10 } },
  placeholder: { width: 150, height: 150, borderRadius: 18, backgroundColor: colors.track, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 28, lineHeight: 33, fontWeight: "700", letterSpacing: -0.4, color: colors.text, textAlign: "center" },
  center: { textAlign: "center" },
  none: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.md },
  scores: { flexDirection: "row", gap: 10, marginTop: space.lg, alignSelf: "stretch" },
  scoresLarge: { flexDirection: "column" },
  shrink: { flexShrink: 1 },
  tile: { flex: 1, minWidth: 0, minHeight: touch, backgroundColor: colors.card, borderRadius: radius.hero, borderCurve: "continuous", paddingVertical: 10, paddingHorizontal: space.md, gap: 2 },
  tileLarge: { flex: 0 },
  who: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { ...type.micro, ...strong, flexShrink: 1 },
  value: { fontSize: 26, lineHeight: 31, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  scale: { fontSize: 13, fontWeight: "400", color: colors.muted },
  muted: { color: colors.muted },
  few: { alignSelf: "flex-start", backgroundColor: colors.track, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, marginTop: 2 },
  factsWrap: { gap: space.sm },
  facts: { flexDirection: "row", flexWrap: "wrap", backgroundColor: colors.card, borderRadius: radius.hero, borderCurve: "continuous", overflow: "hidden" },
  fact: { alignItems: "center", gap: 2, paddingVertical: 10, paddingHorizontal: 6 },
  factDivider: { borderLeftWidth: 1, borderLeftColor: colors.hair },
  factTop: { borderTopWidth: 1, borderTopColor: colors.hair },
  factValue: { fontSize: 16, lineHeight: 20, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"], textAlign: "center" },
  source: { alignItems: "flex-start", gap: space.xs, minHeight: touch, backgroundColor: colors.card, borderRadius: radius.hero, borderCurve: "continuous",
    paddingTop: 10, paddingBottom: 6, paddingHorizontal: space.md },
  sourceText: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "stretch" },
  flex: { flex: 1 },
}));
