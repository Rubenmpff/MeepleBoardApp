// src/features/library/components/ActiveFilterChips.tsx
// What is applied in the library, each removable at once (common ActiveFilters).
import { useThemeScheme } from "@/src/ui/theme";
import { useTranslation } from "react-i18next";
import { ActiveFilter, ActiveFilters } from "@/src/ui/Filters";
import { CollectionFilters, DurationFilter } from "../utils/collectionHelpers";

const HISTORY_LABELS = { never: "never", recent: "recent", stale: "staleShort" } as const;
type T = (key: string, o?: Record<string, unknown>) => string;

/** «Até 60 min», «Mais de 120 min», «45–90 min», «45 min ou mais». */
export function durationLabel(d: DurationFilter, t: T): string {
  if (d.min == null) return t("ui.durationUpTo", { max: d.max });
  if (d.max == null) return d.min === 121 ? t("ui.durationOver", { min: 120 }) : t("ui.durationFrom", { min: d.min });
  return t("ui.minutes", { range: `${d.min}–${d.max}` });
}

/** Every active filter; `except` leaves out the ones already shown (and removable) as quick filters. */
export function activeFilterItems(filters: CollectionFilters, onChange: (filters: CollectionFilters) => void, t: T, except: string[] = [], tagNames: Record<string, string> = {}): ActiveFilter[] {
  const items: ActiveFilter[] = [];
  if (filters.playerCount != null) items.push({ key: "players", label: t("ui.playersCount", { range: filters.playerCount === 5 ? "5+" : filters.playerCount }), onRemove: () => onChange({ ...filters, playerCount: undefined, playerLevel: undefined }) });
  // Phase 3: the community level is its own chip (the count itself is a quick filter on the phone).
  if (filters.playerCount != null && filters.playerLevel) items.push({ key: "playerLevel", label: t(`ui.playerLevelChip_${filters.playerLevel}`, { n: filters.playerCount === 5 ? "5+" : filters.playerCount }), onRemove: () => onChange({ ...filters, playerLevel: undefined }) });
  if (filters.duration && (filters.duration.min != null || filters.duration.max != null)) items.push({ key: "duration", label: durationLabel(filters.duration, t), onRemove: () => onChange({ ...filters, duration: undefined }) });
  if (filters.minBggRating != null) items.push({ key: "bgg", label: `BGG ${filters.minBggRating}+`, onRemove: () => onChange({ ...filters, minBggRating: undefined }) });
  for (const mode of filters.modes ?? []) items.push({ key: `mode-${mode}`, label: t(`ui.${mode}`), onRemove: () => {
    const modes = (filters.modes ?? []).filter(m => m !== mode); onChange({ ...filters, modes: modes.length ? modes : undefined });
  } });
  if (filters.history) items.push({ key: filters.history === "never" ? "history-never" : "history", label: t(`ui.${HISTORY_LABELS[filters.history]}`), onRemove: () => onChange({ ...filters, history: undefined }) });
  if (filters.weights?.length) items.push({ key: "weight", label: filters.weights.map(w => t(`ui.weight_${w}`)).join(t("ui.tagsOr")), onRemove: () => onChange({ ...filters, weights: undefined }) });
  if (filters.categories?.length) items.push({ key: "categories", label: filters.categories.join(t("ui.tagsOr")), onRemove: () => onChange({ ...filters, categories: undefined }) });
  if (filters.mechanics?.length) items.push({ key: "mechanics", label: filters.mechanics.join(t("ui.tagsOr")), onRemove: () => onChange({ ...filters, mechanics: undefined }) });
  // 7.4: the personal tags as one chip, «A ou B» (any) or «A e B» (all); removing it clears them.
  const names = (filters.tagIds ?? []).map(id => tagNames[id]).filter(Boolean);
  if (names.length) items.push({ key: "tags", label: names.join(t(filters.tagMatch === "all" ? "ui.tagsAnd" : "ui.tagsOr")), onRemove: () => onChange({ ...filters, tagIds: undefined, tagMatch: undefined }) });
  return items.filter(i => !except.includes(i.key));
}

export function ActiveFilterChips({ filters, onChange, onClearAll, except, tagNames }: { filters: CollectionFilters; onChange: (filters: CollectionFilters) => void; onClearAll: () => void; except?: string[]; tagNames?: Record<string, string> }) {
  useThemeScheme();
  const { t } = useTranslation("library");
  return <ActiveFilters items={activeFilterItems(filters, onChange, t, except, tagNames)} onClearAll={onClearAll} />;
}
