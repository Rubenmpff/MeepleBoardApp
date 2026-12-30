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
import { communityBadge, entryFacts, entryPlays, entryTraits, statusBadge } from "./CollectionListItem";

type Props = { entry: CollectionEntry; onPress: () => void; onLongPress?: () => void; onPrimaryAction: () => void; onMenuPress?: () => void; showStatus?: boolean;
  /** Phase 3: the «Vamos ser N» chosen: «Melhor com N» / «Recomendado com N» on the cover. */
  players?: number; playerLevel?: "recommended" | "best" };

export function CollectionGridCard({ entry, onPress, onLongPress, onPrimaryAction, onMenuPress, showStatus, players, playerLevel }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const badge = showStatus ? statusBadge(entry, t) : null;
  const facts = entryFacts(entry, t);
  const traits = entryTraits(entry, t);
  const community = communityBadge(entry, players, t, playerLevel);
  return <View style={styles.card}>
    <Pressable style={({ pressed }) => [styles.open, pressed && styles.pressed]} onPress={onPress} onLongPress={onLongPress}
      accessibilityRole="button" accessibilityLabel={t("ui.viewPage") + ": " + entry.gameName}>
      <View style={styles.cover}>
        <GameCover uri={entry.gameImageUrl} style={styles.image} />
        {!!badge && <View style={styles.badge}>{badge}</View>}
        {!!community && <View style={styles.community}>{community}</View>}
      </View>
      <Text style={[type.body, strong]} numberOfLines={2}>{entry.gameName}</Text>
      {(!!facts || entry.isExpansion) && <Text style={type.caption} numberOfLines={1}>{[entry.isExpansion ? t("ui.expansion") : null, facts || null].filter(Boolean).join(" · ")}</Text>}
      {!!traits && <Text style={type.micro} numberOfLines={1}>{traits}</Text>}
      {/* The plays and the last one, or «Nunca jogado»; a wish never played shows its BGG rating here instead. */}
      <Text style={type.micro} numberOfLines={1}>{entryPlays(entry, t)}</Text>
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
  badge: { position: "absolute", left: 6, top: 6 },
  community: { position: "absolute", left: 6, bottom: 6 },
  menu: { alignSelf: "flex-end", marginTop: -space.sm },
}));
