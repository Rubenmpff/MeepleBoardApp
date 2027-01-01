/**
 * C6 — quick filters of the collection, one tap each: «Vamos ser…» (opens the player count), Cooperativo, Solo,
 * Nunca jogado and, when the catalogue gives playing times, «Duração» (opens the tiers). Selected chips show what is
 * applied; tapping a mode or «Nunca jogado» again removes it, and «Qualquer» clears the player count or duration.
 */
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import Sheet from "@/src/ui/Sheet";
import { OptionGroup } from "@/src/ui/Filters";
import { Button, Chip, icons } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { CollectionFilters, ModeFilter } from "../utils/collectionHelpers";
import { DurationOptions } from "./DurationOptions";
import { durationLabel } from "./ActiveFilterChips";

type Props = { filters: CollectionFilters; onChange: (next: CollectionFilters) => void; showDuration: boolean };

/** The filters these chips show and remove; the others go to the active filter chips. */
export const QUICK_KEYS = ["players", "duration", "mode-cooperative", "mode-solo", "history-never"];

export function CollectionQuickFilters({ filters, onChange, showDuration }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const [sheet, setSheet] = useState<"players" | "duration" | null>(null);
  const hasMode = (m: ModeFilter) => !!filters.modes?.includes(m);
  const toggleMode = (m: ModeFilter) => {
    const modes = hasMode(m) ? (filters.modes ?? []).filter(x => x !== m) : [...(filters.modes ?? []), m];
    onChange({ ...filters, modes: modes.length ? modes : undefined });
  };
  const players = filters.playerCount;
  const duration = filters.duration && (filters.duration.min != null || filters.duration.max != null) ? filters.duration : undefined;
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
      <Chip icon={icons.players} label={players != null ? t("ui.weAreN", { n: players === 5 ? "5+" : players }) : t("ui.weAre")} selected={players != null}
        onPress={() => setSheet("players")} accessibilityLabel={players != null ? t("ui.weAreN", { n: players === 5 ? "5+" : players }) : t("ui.weAre")} />
      {showDuration && <Chip icon={icons.duration} label={duration ? durationLabel(duration, t) : t("ui.duration")} selected={!!duration} onPress={() => setSheet("duration")} />}
      <Chip label={t("ui.cooperative")} selected={hasMode("cooperative")} onPress={() => toggleMode("cooperative")} accessibilityRole="checkbox" accessibilityState={{ checked: hasMode("cooperative") }} />
      <Chip label={t("ui.solo")} selected={hasMode("solo")} onPress={() => toggleMode("solo")} accessibilityRole="checkbox" accessibilityState={{ checked: hasMode("solo") }} />
      <Chip label={t("ui.never")} selected={filters.history === "never"} accessibilityRole="checkbox" accessibilityState={{ checked: filters.history === "never" }}
        onPress={() => onChange({ ...filters, history: filters.history === "never" ? undefined : "never" })} />
    </ScrollView>
    <Sheet visible={sheet === "players"} title={t("ui.weArePlayers")} onClose={() => setSheet(null)} closeLabel={t("ui.close")}
      right={{ label: t("ui.done"), bold: true, onPress: () => setSheet(null) }}>
      <OptionGroup title={t("ui.weArePlayers")} options={[1, 2, 3, 4, 5].map(n => ({ key: n, label: n === 5 ? "5+" : String(n) }))}
        selected={players != null ? [players] : []} onChange={next => { onChange({ ...filters, playerCount: next[0], playerLevel: next[0] == null ? undefined : filters.playerLevel }); if (next[0] != null) setSheet(null); }} />
      {players != null && <Button variant="plain" title={t("ui.anyPlayers")} onPress={() => { onChange({ ...filters, playerCount: undefined, playerLevel: undefined }); setSheet(null); }} />}
    </Sheet>
    <Sheet visible={sheet === "duration"} title={t("ui.duration")} onClose={() => setSheet(null)} closeLabel={t("ui.close")}
      right={{ label: t("ui.done"), bold: true, onPress: () => setSheet(null) }}>
      <View style={styles.sheet}>
        <DurationOptions value={duration} onChange={d => onChange({ ...filters, duration: d })} />
        {duration && <Button variant="plain" title={t("ui.anyDuration")} onPress={() => { onChange({ ...filters, duration: undefined }); setSheet(null); }} />}
      </View>
    </Sheet>
  </>;
}

const styles = themedStyles(() => ({
  row: { columnGap: space.sm, paddingRight: space.lg },
  sheet: { gap: space.md },
}));
