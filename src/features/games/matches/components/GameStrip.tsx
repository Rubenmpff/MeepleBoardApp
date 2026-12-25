// The games you own, most recently played first, one tap each (step «Partida»); a game found with «Procurar»
// that is not among them comes first. Loading shows nothing; a failed library load says so with «Tentar novamente».
import { useMemo } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { Note } from "@/src/ui/components";
import { LoadFailedRow } from "@/src/ui/ScreenState";
import { colors, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";
import { UserGameLibrary } from "@/src/features/library/types/UserGameLibrary";
import { Game } from "../../catalog/types/Game";
import { fromLibrary } from "./GamePicker";

const SHOWN_GAMES = 8;

type Props = {
  library: UserGameLibrary[] | null | undefined;
  loading: boolean;
  failed: boolean;
  offline: boolean;
  onRetry: () => void;
  selected: Game | null;
  onPick: (game: Game) => void;
};

export default function GameStrip({ library, loading, failed, offline, onRetry, selected, onPick }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const owned = useMemo(() => (library ?? []).filter(e => e.status === GameLibraryStatus.Owned)
    .sort((a, b) => (b.lastPlayedAt ?? "").localeCompare(a.lastPlayedAt ?? "") || a.gameName.localeCompare(b.gameName))
    .slice(0, SHOWN_GAMES).map(fromLibrary), [library]);
  const games = selected && !owned.some(g => g.id === selected.id) ? [selected, ...owned] : owned;
  if (!games.length) return failed
    ? <LoadFailedRow message={t(offline ? "common:errors.network" : "quick.libraryFailed")} offline={offline} onRetry={onRetry} />
    : loading ? null : <Note>{t("quick.noGames")}</Note>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
    {games.map(game => {
      const on = selected?.id === game.id;
      return <TouchableOpacity key={game.id} style={styles.item} onPress={() => onPick(game)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={game.name}>
        <View style={[styles.cover, on && styles.coverOn]}><GameCover uri={game.imageUrl} size={64} /></View>
        <Text style={[type.micro, on && [strong, { color: colors.text }]]} numberOfLines={2}>{game.name}</Text>
      </TouchableOpacity>;
    })}
  </ScrollView>;
}

const styles = themedStyles(() => ({
  strip: { gap: space.md, paddingVertical: 2 },
  item: { width: 80, gap: 6 },
  cover: { borderRadius: radius.control, borderWidth: 2, borderColor: "transparent", padding: 2, alignSelf: "flex-start" },
  coverOn: { borderColor: colors.primary },
}));
