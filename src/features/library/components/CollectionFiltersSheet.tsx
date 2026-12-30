// src/features/library/components/CollectionFiltersSheet.tsx
// Library filters: the same options in the common sheet (a draft until «Aplicar», with the result count of that draft)
// and, on a wide landscape screen, in a panel beside the games that applies each choice at once.
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { colors, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { useTranslation } from "react-i18next";
import { FilterSheet, OptionGroup } from "@/src/ui/Filters";
import { Button } from "@/src/ui/components";
import { PersonalTag } from "../types/PersonalTag";
import { DurationOptions } from "./DurationOptions";
import { PlayerLevelNote, TermOptions } from "./TermOptions";
import { applyFilters, CollectionEntry, CollectionFilters, countActiveFilters, EMPTY_FILTERS, HistoryFilter, ModeFilter, TagMatch, termOptions, WEIGHT_BANDS, WeightBand } from "../utils/collectionHelpers";
import { PLAYER_LEVELS, PlayerLevel } from "../utils/playerFit";

type Props = {
  visible: boolean;
  filters: CollectionFilters;
  /** The games of the current tab and search: the draft is counted against them. */
  entries: CollectionEntry[];
  onApply: (filters: CollectionFilters) => void;
  onClose: () => void;
  /** 7.4: the person's own tags; only the own collection passes them (never a friend's). */
  tags?: PersonalTag[];
  onManageTags?: () => void;
};

type OptionsProps = { value: CollectionFilters; onChange: (filters: CollectionFilters) => void; tags?: PersonalTag[]; onManageTags?: () => void;
  /** The games the filters apply to: their BGG categories and mechanics are the options. */
  entries?: CollectionEntry[] };

/** Every library filter, in the order people decide: who plays, how long, how heavy, then the rest. */
export function CollectionFilterOptions({ value: draft, onChange: setDraft, tags, onManageTags, entries }: OptionsProps) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const categories = entries ? termOptions(entries, "categories") : [];
  const mechanics = entries ? termOptions(entries, "mechanics") : [];
  return <>
    <OptionGroup title={t("ui.weArePlayers")} options={[1, 2, 3, 4, 5].map(n => ({ key: n, label: n === 5 ? "5+" : String(n) }))}
      selected={draft.playerCount != null ? [draft.playerCount] : []}
      onChange={next => setDraft({ ...draft, playerCount: next[0], playerLevel: next[0] == null ? undefined : draft.playerLevel })} />
    {draft.playerCount != null && <>
      <OptionGroup<PlayerLevel> title={t("ui.playerLevel")} options={PLAYER_LEVELS.map(l => ({ key: l, label: t(`ui.playerLevel_${l}`) }))}
        selected={[draft.playerLevel ?? "box"]} onChange={next => setDraft({ ...draft, playerLevel: next[0] === "recommended" || next[0] === "best" ? next[0] : undefined })} />
      {!!draft.playerLevel && <PlayerLevelNote />}
    </>}
    <DurationOptions value={draft.duration} onChange={duration => setDraft({ ...draft, duration })} />
    <OptionGroup<WeightBand> multi title={t("ui.weight")} options={WEIGHT_BANDS.map(w => ({ key: w, label: t(`ui.weight_${w}`) }))}
      selected={draft.weights ?? []} onChange={next => setDraft({ ...draft, weights: next.length ? next : undefined })} />
    <OptionGroup<ModeFilter> multi title={t("ui.modes")} options={[{ key: "cooperative", label: t("ui.cooperative") }, { key: "solo", label: t("ui.solo") }]}
      selected={draft.modes ?? []} onChange={next => setDraft({ ...draft, modes: next.length ? next : undefined })} />
    <OptionGroup<HistoryFilter> title={t("ui.history")} options={[{ key: "never", label: t("ui.never") }, { key: "recent", label: t("ui.recent") }, { key: "stale", label: t("ui.stale") }]}
      selected={draft.history ? [draft.history] : []} onChange={next => setDraft({ ...draft, history: next[0] })} />
    <TermOptions title={t("ui.categories")} options={categories} selected={draft.categories ?? []}
      onChange={next => setDraft({ ...draft, categories: next.length ? next : undefined })} />
    <TermOptions title={t("ui.mechanics")} options={mechanics} selected={draft.mechanics ?? []}
      onChange={next => setDraft({ ...draft, mechanics: next.length ? next : undefined })} />
    <OptionGroup title={t("ui.minRating")} options={[7, 8, 9].map(n => ({ key: n, label: `${n}+` }))}
      selected={draft.minBggRating != null ? [draft.minBggRating] : []} onChange={next => setDraft({ ...draft, minBggRating: next[0] })} />
    {!!tags?.length && <OptionGroup<string> multi title={t("ui.tags")} options={tags.map(tag => ({ key: tag.id, label: tag.name }))}
      selected={draft.tagIds ?? []} onChange={next => setDraft({ ...draft, tagIds: next.length ? next : undefined, tagMatch: next.length > 1 ? draft.tagMatch : undefined })} />}
    {(draft.tagIds?.length ?? 0) > 1 && <OptionGroup<TagMatch> title={t("ui.tagMatch")} options={[{ key: "any", label: t("ui.tagAny") }, { key: "all", label: t("ui.tagAll") }]}
      selected={[draft.tagMatch ?? "any"]} onChange={next => setDraft({ ...draft, tagMatch: next[0] === "all" ? "all" : undefined })} />}
    {!!tags && !!onManageTags && <Button variant="plain" size="sm" title={t("ui.manageTags")} onPress={onManageTags} />}
  </>;
}

export function CollectionFiltersSheet({ visible, filters, entries, onApply, onClose, tags, onManageTags }: Props) {
  useThemeScheme();
  return <FilterSheet visible={visible} value={filters} empty={EMPTY_FILTERS} onApply={onApply} onClose={onClose}
    activeCount={countActiveFilters} resultCount={draft => applyFilters(entries, draft).length}>
    {(draft, setDraft) => <CollectionFilterOptions value={draft} onChange={setDraft} tags={tags} onManageTags={onManageTags} entries={entries} />}
  </FilterSheet>;
}

/** The panel beside the games on a wide landscape screen: always visible, each choice applied at once. */
export function CollectionFiltersPanel({ filters, onChange, tags, onManageTags, entries }: { filters: CollectionFilters; onChange: (filters: CollectionFilters) => void; tags?: PersonalTag[]; onManageTags?: () => void; entries?: CollectionEntry[] }) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const count = countActiveFilters(filters);
  return <View style={styles.panel} accessibilityLabel={t("ui.filtersPanel")}>
    <View style={styles.head}>
      <Text style={[type.head, styles.flex]} accessibilityRole="header">{t("ui.filtersTitle")}</Text>
      {count > 0 && <TouchableOpacity style={styles.clear} onPress={() => onChange(EMPTY_FILTERS)} accessibilityRole="button" accessibilityLabel={t("ui.clearFiltersCount", { count })}>
        <Text style={[type.body, strong, { color: colors.primaryText }]}>{t("ui.clearFilters")}</Text>
      </TouchableOpacity>}
    </View>
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <CollectionFilterOptions value={filters} onChange={onChange} tags={tags} onManageTags={onManageTags} entries={entries} />
    </ScrollView>
  </View>;
}

const styles = themedStyles(() => ({
  panel: { width: 300, borderRightWidth: 1, borderRightColor: colors.line, backgroundColor: colors.card },
  head: { flexDirection: "row", alignItems: "center", minHeight: 56, paddingHorizontal: space.lg, paddingTop: space.sm },
  flex: { flex: 1 },
  clear: { minHeight: 44, justifyContent: "center" },
  body: { padding: space.lg, gap: space.lg },
}));
