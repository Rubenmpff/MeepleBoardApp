import React from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Badge, Glyph, IconButton, icons } from "@/src/ui/components";
import { colors, radius, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { Game } from "../types/Game";
import { GameSuggestion } from "../types/GameSuggestion";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";

type Props = {
  game: Game | GameSuggestion;
  inLibrary: boolean;
  libraryStatus?: GameLibraryStatus;
  timesPlayed?: number;
  onPress?: () => void;
  onAdd?: () => void;
  onManageLibrary?: () => void;
};

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
const isLocal = (game: Game | GameSuggestion) => "id" in game && typeof game.id === "string" && game.id.length > 0 && game.id !== EMPTY_GUID;

// Catalogue result (the same row as the collection): what the game is, its ratings with their source, whether it is yours, one action.
export function GameListItem({ game, inLibrary, libraryStatus, timesPlayed = 0, onPress, onAdd, onManageLibrary }: Props) {
  useThemeScheme();
  const { t, i18n } = useTranslation("games");
  const name = game.name ?? t("listItem.unknownGame");
  const pick = <K extends string>(key: K) => (key in game ? (game as Record<K, unknown>)[key] : undefined);
  const year = pick("yearPublished") as number | undefined;
  const bgg = pick("averageRating") as number | undefined;
  const mb = pick("meepleBoardScore") as number | undefined;
  const min = pick("minPlayers") as number | undefined, max = pick("maxPlayers") as number | undefined;
  const expansion = Boolean(pick("isExpansion"));
  const one = (v: number) => new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
  const facts = [expansion ? t("ui.expansion") : t("ui.baseGame"), year ? String(year) : null,
    min && max ? t("ui.playersCount", { range: min === max ? min : `${min}–${max}` }) : null].filter(Boolean).join(" · ");
  const ratings = [mb != null ? t("listItem.meepleBoardRating", { value: one(mb / 10) }) : null,
    bgg != null && bgg > 0 ? t("listItem.bggRating", { value: one(bgg) }) : t("ui.noBgg")].filter(Boolean).join(" · ");
  const status = libraryStatus === GameLibraryStatus.Owned ? t("ui.owned") : libraryStatus === GameLibraryStatus.Wishlist ? t("ui.wanted") : inLibrary ? t("ui.owned") : null;

  return (
    <TouchableOpacity style={styles.row} onPress={onPress} accessibilityRole="button" accessibilityLabel={t("listItem.viewDetailsAccessibility", { name })}>
      <View style={styles.cover}>
        {game.imageUrl ? <Image source={{ uri: game.imageUrl }} style={styles.image} contentFit="cover" transition={180} cachePolicy="memory-disk" />
          : <Glyph name="package-variant-closed" size={24} color={colors.icon} />}
      </View>
      <View style={styles.main}>
        <Text style={[type.body, styles.name]} numberOfLines={3}>{name}</Text>
        <Text style={type.caption}>{facts}</Text>
        <Text style={type.caption}>{ratings}{isLocal(game) ? "" : ` · ${t("listItem.fromBgg")}`}</Text>
        {(status || timesPlayed > 0) && <View style={styles.meta}>
          {status && <Badge label={status} tone={libraryStatus === GameLibraryStatus.Wishlist ? "info" : "primary"} />}
          {timesPlayed > 0 && <Text style={type.caption}>{t("ui.matchesCount", { count: timesPlayed })}</Text>}
        </View>}
      </View>
      {inLibrary
        ? <IconButton plain icon={icons.more} color={colors.chevron} accessibilityLabel={t("listItem.manageAccessibility", { name })} onPress={() => onManageLibrary?.()} />
        : <View style={!game.bggId && styles.off} pointerEvents={game.bggId ? "auto" : "none"}>
          <IconButton icon={icons.add} color={colors.primary} accessibilityLabel={t("listItem.addAccessibility", { name })} onPress={() => onAdd?.()} />
        </View>}
    </TouchableOpacity>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 72, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.hair },
  cover: { width: 52, height: 52, borderRadius: radius.control, backgroundColor: colors.track, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  image: { width: "100%", height: "100%" },
  main: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontWeight: "600" },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, marginTop: 2 },
  off: { opacity: 0.4 },
}));
