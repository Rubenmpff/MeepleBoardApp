/**
 * A game of the collection as a row (direction C): cover, name, «players · duration», plays (or the BGG rating for a
 * wish) and its state when the list mixes states. D5: no registration button here — «Adicionar à coleção» on a wish,
 * the ⋯ menu otherwise. Unknown data is left blank, never estimated.
 */
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { Badge, Button, IconButton, icons } from "@/src/ui/components";
import { colors, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { CollectionEntry } from "../utils/collectionHelpers";
import { translatedRelativeDate } from "../utils/translatedRelativeDate";

type Props = {
  entry: CollectionEntry;
  onPress: () => void;
  onLongPress?: () => void;
  /** «Adicionar à coleção» (wishes only). */
  onPrimaryAction: () => void;
  onMenuPress?: () => void;
  /** Show the state badge (the list mixes states). */
  showStatus?: boolean;
};

type T = (key: string, o?: Record<string, unknown>) => string;

/** «2–4 jogadores · 30–45 min», each part only when known. */
export function entryFacts(e: CollectionEntry, t: T): string {
  const players = e.minPlayers || e.maxPlayers
    ? t("ui.playersCount", { range: !e.minPlayers || !e.maxPlayers || e.minPlayers === e.maxPlayers ? (e.minPlayers || e.maxPlayers) : `${e.minPlayers}–${e.maxPlayers}` }) : null;
  const lo = e.minPlayTime || null, hi = e.maxPlayTime || null;
  const minutes = lo || hi ? t("ui.minutes", { range: lo && hi && lo !== hi ? `${lo}–${hi}` : (hi || lo) }) : null;
  return [players, minutes].filter(Boolean).join(" · ");
}

/** «5 partidas · última há 9 dias», «Nunca jogado», or the BGG rating for a wish. */
export function entryPlays(e: CollectionEntry, t: T): string {
  if (e.timesPlayed > 0) {
    const when = translatedRelativeDate(e.lastPlayedAt, t as never);
    return [t("ui.matchesCount", { count: e.timesPlayed }), when ? t("ui.lastPlayed", { when }) : null].filter(Boolean).join(" · ");
  }
  if (e.status === GameLibraryStatus.Wishlist) return e.averageRating ? `BGG ${e.averageRating.toFixed(1)}` : t("ui.noBgg");
  return t("ui.never");
}

export function statusBadge(e: CollectionEntry, t: T) {
  if (e.status === GameLibraryStatus.Wishlist) return <Badge label={t("ui.wanted")} tone="info" />;
  if (e.status == null && e.timesPlayed > 0) return <Badge label={t("ui.playedTab")} />;
  return null;
}

export function CollectionListItem({ entry, onPress, onLongPress, onPrimaryAction, onMenuPress, showStatus }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const facts = entryFacts(entry, t);
  const badge = showStatus ? statusBadge(entry, t) : null;
  return <View style={styles.row}>
    <Pressable style={({ pressed }) => [styles.open, pressed && styles.pressed]} onPress={onPress} onLongPress={onLongPress}
      accessibilityRole="button" accessibilityLabel={t("ui.viewPage") + ": " + entry.gameName}>
      <GameCover uri={entry.gameImageUrl} size={52} />
      <View style={styles.text}>
        <Text style={[type.body, strong]} numberOfLines={2}>{entry.gameName}</Text>
        {(!!facts || entry.isExpansion) && <Text style={type.caption} numberOfLines={1}>{[entry.isExpansion ? t("ui.expansion") : null, facts || null].filter(Boolean).join(" · ")}</Text>}
        <View style={styles.meta}><Text style={[type.caption, styles.shrink]} numberOfLines={1}>{entryPlays(entry, t)}</Text>{badge}</View>
      </View>
    </Pressable>
    {entry.status === GameLibraryStatus.Wishlist
      ? <Button size="sm" title={t("ui.addCollection")} onPress={onPrimaryAction} />
      : onMenuPress && <IconButton plain icon={icons.more} color={colors.chevron} accessibilityLabel={t("ui.menuGame", { name: entry.gameName })} onPress={onMenuPress} />}
  </View>;
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.hair },
  open: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: "row", alignItems: "center", gap: space.sm },
  shrink: { flexShrink: 1 },
}));
