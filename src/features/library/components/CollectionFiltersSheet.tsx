// src/features/library/components/CollectionFiltersSheet.tsx
// Library filters in the common sheet: a draft until «Aplicar», with the result count of that draft.
import { useThemeScheme } from "@/src/ui/theme";
import { useTranslation } from "react-i18next";
import { FilterSheet, OptionGroup } from "@/src/ui/Filters";
import { Button } from "@/src/ui/components";
import { PersonalTag } from "../types/PersonalTag";
import { DurationOptions } from "./DurationOptions";
import { applyFilters, CollectionEntry, CollectionFilters, countActiveFilters, EMPTY_FILTERS, HistoryFilter, ModeFilter, TagMatch } from "../utils/collectionHelpers";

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

export function CollectionFiltersSheet({ visible, filters, entries, onApply, onClose, tags, onManageTags }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  return <FilterSheet visible={visible} value={filters} empty={EMPTY_FILTERS} onApply={onApply} onClose={onClose}
    activeCount={countActiveFilters} resultCount={draft => applyFilters(entries, draft).length}>
    {(draft, setDraft) => <>
      <OptionGroup title={t("ui.weArePlayers")} options={[1, 2, 3, 4, 5].map(n => ({ key: n, label: n === 5 ? "5+" : String(n) }))}
        selected={draft.playerCount != null ? [draft.playerCount] : []} onChange={next => setDraft({ ...draft, playerCount: next[0] })} />
      <DurationOptions value={draft.duration} onChange={duration => setDraft({ ...draft, duration })} />
      <OptionGroup title={t("ui.minRating")} options={[7, 8, 9].map(n => ({ key: n, label: `${n}+` }))}
        selected={draft.minBggRating != null ? [draft.minBggRating] : []} onChange={next => setDraft({ ...draft, minBggRating: next[0] })} />
      <OptionGroup<ModeFilter> multi title={t("ui.modes")} options={[{ key: "cooperative", label: t("ui.cooperative") }, { key: "solo", label: t("ui.solo") }]}
        selected={draft.modes ?? []} onChange={next => setDraft({ ...draft, modes: next.length ? next : undefined })} />
      <OptionGroup<HistoryFilter> title={t("ui.history")} options={[{ key: "never", label: t("ui.never") }, { key: "recent", label: t("ui.recent") }, { key: "stale", label: t("ui.stale") }]}
        selected={draft.history ? [draft.history] : []} onChange={next => setDraft({ ...draft, history: next[0] })} />
      {!!tags?.length && <OptionGroup<string> multi title={t("ui.tags")} options={tags.map(tag => ({ key: tag.id, label: tag.name }))}
        selected={draft.tagIds ?? []} onChange={next => setDraft({ ...draft, tagIds: next.length ? next : undefined, tagMatch: next.length > 1 ? draft.tagMatch : undefined })} />}
      {(draft.tagIds?.length ?? 0) > 1 && <OptionGroup<TagMatch> title={t("ui.tagMatch")} options={[{ key: "any", label: t("ui.tagAny") }, { key: "all", label: t("ui.tagAll") }]}
        selected={[draft.tagMatch ?? "any"]} onChange={next => setDraft({ ...draft, tagMatch: next[0] === "all" ? "all" : undefined })} />}
      {!!tags && !!onManageTags && <Button variant="plain" size="sm" title={t("ui.manageTags")} onPress={onManageTags} />}
    </>}
  </FilterSheet>;
}
