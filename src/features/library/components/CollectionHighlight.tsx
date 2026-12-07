/**
 * «Não jogas X há…» (direction C): a game you have and have played, the longest ago; dismissible; shown only on «Tenho»
 * without search or filters. D5: no registration button — tapping opens the game.
 */
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { Card, IconButton, icons } from "@/src/ui/components";
import { colors, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { CollectionEntry } from "../utils/collectionHelpers";
import { translatedRelativeDate } from "../utils/translatedRelativeDate";

const STALE_DAYS_THRESHOLD = 21;

type Props = { entries: CollectionEntry[]; onViewGame: (entry: CollectionEntry) => void };

/** Jogo que tens, já jogaste antes, mas há mais tempo do que os outros. */
function pickHighlight(entries: CollectionEntry[]): CollectionEntry | null {
  const candidates = entries.filter(
    (e) => e.status != null && e.timesPlayed > 0 && e.lastPlayedAt
  );
  if (candidates.length === 0) return null;

  let stalest: CollectionEntry | null = null;
  let stalestDays = -1;

  for (const e of candidates) {
    const days = Math.floor((Date.now() - new Date(e.lastPlayedAt!).getTime()) / (1000 * 60 * 60 * 24));
    if (days > stalestDays) {
      stalestDays = days;
      stalest = e;
    }
  }

  if (stalestDays < STALE_DAYS_THRESHOLD) return null; // não há nada relevante a sugerir
  return stalest;
}

export function CollectionHighlight({ entries, onViewGame }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const [dismissed, setDismissed] = React.useState<string | null>(null);
  const highlight = React.useMemo(() => pickHighlight(entries), [entries]);
  if (!highlight || highlight.gameId === dismissed) return null;
  const days = translatedRelativeDate(highlight.lastPlayedAt, t);
  const range = highlight.minPlayers && highlight.maxPlayers
    ? highlight.minPlayers === highlight.maxPlayers ? `${highlight.minPlayers}` : `${highlight.minPlayers}–${highlight.maxPlayers}` : null;
  return <Card style={styles.card}>
    <TouchableOpacity style={styles.open} onPress={() => onViewGame(highlight)} accessibilityRole="button" accessibilityLabel={t("ui.highlight", { name: highlight.gameName, days })}>
      <GameCover uri={highlight.gameImageUrl} size={44} />
      <View style={styles.text}>
        <Text style={[type.body, strong]}>{t("ui.highlight", { name: highlight.gameName, days })}</Text>
        {range && <Text style={type.caption}>{t("ui.highlightPlayers", { range })}</Text>}
      </View>
    </TouchableOpacity>
    <IconButton plain icon={icons.close} color={colors.chevron} accessibilityLabel={t("ui.dismiss")} onPress={() => setDismissed(highlight.gameId)} />
  </Card>;
}

const styles = themedStyles(() => ({
  card: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingLeft: space.md, paddingVertical: space.sm },
  open: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md },
  text: { flex: 1, minWidth: 0, gap: 2 },
}));
