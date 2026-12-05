import { themed, themedStyles, colors, media, useThemeScheme } from "@/src/ui/theme";
import GameCover from "@/src/ui/GameCover";
import { Glyph } from "@/src/ui/components";
import { useTranslation } from "react-i18next";
// src/features/library/components/CollectionGridCard.tsx
import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { MaterialIcons } from "@expo/vector-icons";
import { UI_COLORS as COLORS } from "@/src/styles/clubTheme";
import { UI_STYLES } from "@/src/styles/clubTheme";
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { CollectionEntry, formatBggRating } from "../utils/collectionHelpers";

type Props = {
  entry: CollectionEntry;
  onPress: () => void;
  onLongPress?: () => void;
  onPrimaryAction: () => void;
  onMenuPress?: () => void;
};

const STATUS_META: Record<number, { label: string; color: string }> = themed(() => ({
  [GameLibraryStatus.Owned]: { label: "ownedBadge", color: COLORS.primary },
  [GameLibraryStatus.Wishlist]: { label: "wantedBadge", color: COLORS.secondary },
}));

export function CollectionGridCard({ entry, onPress, onLongPress, onPrimaryAction, onMenuPress }: Props) {
  useThemeScheme();
  const { t: uiT } = useTranslation("library");
  const statusMeta = entry.status != null
    ? STATUS_META[entry.status]
    : entry.timesPlayed > 0
      ? { label: "playedBadge", color: COLORS.success }
      : null;

  const bggText = formatBggRating(entry.averageRating);
  const hasBgg = entry.averageRating != null && entry.averageRating > 0;

  const primaryLabel = entry.status === GameLibraryStatus.Wishlist
    ? uiT("ui.addCollection")
    : entry.timesPlayed > 0
      ? uiT("ui.registerAgain")
      : uiT("ui.registerFirst");

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={uiT("ui.viewPage") + ": " + entry.gameName}
    >
      <View style={styles.imageWrap}>
        <GameCover uri={entry.gameImageUrl} style={styles.image} />

        <View style={styles.imageOverlayRow}>
          {statusMeta && (
            <View style={[styles.statusBadge, { backgroundColor: statusMeta.color }]}>
              <Text style={styles.statusBadgeText}>{uiT(`ui.${statusMeta.label}`, { defaultValue: statusMeta.label })}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }} />
          {onMenuPress && (
            <Pressable accessibilityRole="button" accessibilityLabel={uiT("ui.menuGame", { name: entry.gameName })} style={styles.menuBtn} onPress={(event) => { event.stopPropagation(); onMenuPress?.(); }} hitSlop={8}>
              <Glyph name="dots-vertical" size={18} color={media.on} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.name}>{entry.gameName}</Text>
        {entry.isExpansion && <Text style={styles.expansionTag}>{uiT("ui.expansion")}
        </Text>}

        <View style={styles.ratingRow}>
          {hasBgg ? (
            <>
              <Glyph name="star" size={12} color={COLORS.star} />
              <Text style={styles.ratingText}>{bggText} BGG</Text>
            </>
          ) : (
            <Text style={styles.ratingTextMuted}>{uiT("ui.noBgg")}
            </Text>
          )}
        </View>

        <View style={styles.playsRow}>
          {entry.timesPlayed > 0 && (
            <Glyph name="check-circle" size={11} color={COLORS.success} />
          )}
          <Text style={styles.playsText}>
            {entry.timesPlayed > 0 ? uiT("ui.matchesCount", { count: entry.timesPlayed }) : uiT("ui.never")}
          </Text>
        </View>

        <Pressable style={styles.primaryBtn} accessibilityRole="button" accessibilityLabel={primaryLabel} onPress={(event) => { event.stopPropagation(); onPrimaryAction(); }}>
          <Text style={styles.primaryBtnText}>{primaryLabel}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  card: {
    ...UI_STYLES.card,
    flex: 1,
    overflow: "hidden",
    shadowColor: colors.shadow,
    shadowOpacity: 0,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 0,
  },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  imageWrap: { aspectRatio: 1, backgroundColor: COLORS.surface, justifyContent: "flex-end" },
  image: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  imagePlaceholder: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },

  imageOverlayRow: { flexDirection: "row", alignItems: "center", padding: 8 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusBadgeText: { ...UI_STYLES.caption, fontWeight: "800", color: colors.onPrimary, letterSpacing: 0.3 },
  menuBtn: { ...UI_STYLES.iconButton, backgroundColor: media.soft },

  body: { padding: 12, gap: 4 },
  name: { ...UI_STYLES.body, fontWeight: "700", color: COLORS.onBackground },
  expansionTag: { ...UI_STYLES.caption, color: COLORS.campaign, fontWeight: "700", marginTop: -1 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingText: { ...UI_STYLES.caption, color: COLORS.onBackground, fontWeight: "600" },
  ratingTextMuted: { ...UI_STYLES.muted },
  playsText: { ...UI_STYLES.muted },
  playsRow: { flexDirection: "row", alignItems: "center", gap: 4 },

  primaryBtn: { ...UI_STYLES.button, marginTop: 8, backgroundColor: COLORS.primary + "12" },
  primaryBtnText: { ...UI_STYLES.caption, fontWeight: "700", color: COLORS.primary },
}));
