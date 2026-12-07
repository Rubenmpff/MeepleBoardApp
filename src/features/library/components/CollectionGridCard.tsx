/**
 * A game of the collection as a grid card (direction C): cover with the plays («5×») and its state when the list mixes
 * states, name and players. D5: no registration button — «Adicionar à coleção» on a wish, the ⋯ menu otherwise.
 */
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { Button, IconButton, icons } from "@/src/ui/components";
import { colors, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { CollectionEntry } from "../utils/collectionHelpers";
import { entryFacts, statusBadge } from "./CollectionListItem";

type Props = { entry: CollectionEntry; onPress: () => void; onLongPress?: () => void; onPrimaryAction: () => void; onMenuPress?: () => void; showStatus?: boolean };

export function CollectionGridCard({ entry, onPress, onLongPress, onPrimaryAction, onMenuPress, showStatus }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const badge = showStatus ? statusBadge(entry, t) : null;
  const facts = entryFacts(entry, t);
  return <View style={styles.card}>
    <Pressable style={({ pressed }) => [styles.open, pressed && styles.pressed]} onPress={onPress} onLongPress={onLongPress}
      accessibilityRole="button" accessibilityLabel={t("ui.viewPage") + ": " + entry.gameName}>
      <View style={styles.cover}>
        <GameCover uri={entry.gameImageUrl} style={styles.image} />
        {entry.timesPlayed > 0 && <Text style={styles.pill}>{`${entry.timesPlayed}×`}</Text>}
        {!!badge && <View style={styles.badge}>{badge}</View>}
      </View>
      <Text style={[type.body, strong]} numberOfLines={2}>{entry.gameName}</Text>
      {!!facts && <Text style={type.caption} numberOfLines={1}>{facts}</Text>}
    </Pressable>
    {entry.status === GameLibraryStatus.Wishlist
      ? <Button size="sm" title={t("ui.addCollection")} onPress={onPrimaryAction} />
      : onMenuPress && <View style={styles.menu}><IconButton plain icon={icons.more} color={colors.chevron} accessibilityLabel={t("ui.menuGame", { name: entry.gameName })} onPress={onMenuPress} /></View>}
  </View>;
}

const styles = themedStyles(() => ({
  card: { flex: 1, gap: space.xs },
  open: { gap: 4 },
  pressed: { opacity: 0.7 },
  cover: { borderRadius: radius.control, overflow: "hidden", aspectRatio: 1, backgroundColor: colors.track },
  image: { width: "100%", height: "100%" },
  pill: { position: "absolute", right: 6, bottom: 6, ...type.micro, ...strong, color: colors.text, backgroundColor: colors.background, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, overflow: "hidden" },
  badge: { position: "absolute", left: 6, top: 6 },
  menu: { alignSelf: "flex-end", marginTop: -space.sm },
}));
