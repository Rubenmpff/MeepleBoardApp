/** The chosen game in the registration: cover, name, «year · Jogo base/Expansão · mode», «Mudar». */
import { View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import GameCover from "@/src/ui/GameCover";
import { Button } from "@/src/ui/components";
import { space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { Game } from "../../catalog/types/Game";

type Props = { game: Game; modeLabel?: string; onChange?: () => void };

export default function GameSummaryCard({ game, modeLabel, onChange }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const meta = [game.yearPublished ? String(game.yearPublished) : null, t(game.isExpansion ? "picker.expansion" : "picker.baseGame"), modeLabel ?? null].filter(Boolean).join(" · ");
  return <View style={styles.row}>
    <GameCover uri={game.imageUrl} size={52} />
    <View style={styles.flex}>
      <Text style={[type.body, strong]} numberOfLines={3}>{game.name}</Text>
      <Text style={type.caption}>{meta}</Text>
    </View>
    {onChange && <Button size="sm" variant="plain" title={t("game.change")} accessibilityLabel={t("game.changeGame")} onPress={onChange} />}
  </View>;
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1, minWidth: 0 },
}));
