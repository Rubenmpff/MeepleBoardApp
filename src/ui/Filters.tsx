/**
 * Common filter and sort pieces, the same in every area:
 *   FilterSheet  — choices stay in a draft until «Aplicar»; «Cancelar» or the scrim change nothing;
 *                  «Limpar» clears the draft only. The main button says how many results the draft gives.
 *   OptionGroup  — 44 pt options; one choice (single) or several (multi, at least one of them must match).
 *   SortSheet    — sorting only, never mixed with filters; choosing applies and closes.
 *   ActiveFilters — what is applied, each removable at once, «Limpar tudo» from two on.
 *   ListToolbar  — «Filtros (n)» and «Ordenar: …» apart, with the result count.
 *   NoResults    — what is active, with «Ajustar» and «Limpar filtros».
 */
import { ReactNode, useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "./Text";
import { useTranslation } from "react-i18next";
import Sheet from "./Sheet";
import { Button, Chip, EmptyState, Glyph, List, Row, icons } from "./components";
import { colors, space, strong, touch, type, themedStyles, useThemeScheme } from "./theme";

export type Option<K> = { key: K; label: string };

export function OptionGroup<K extends string | number>({ title, options, selected, onChange, multi = false }:
  { title: string; options: Option<K>[]; selected: K[]; onChange: (next: K[]) => void; multi?: boolean }) {
  useThemeScheme();
  const toggle = (key: K) => {
    const on = selected.includes(key);
    onChange(multi ? (on ? selected.filter(k => k !== key) : [...selected, key]) : (on ? [] : [key]));
  };
  return <View style={s.group} accessibilityRole={multi ? undefined : "radiogroup"}>
    <Text style={[type.caption, strong]} accessibilityRole="header">{title}</Text>
    <View style={s.options}>
      {options.map(o => {
        const on = selected.includes(o.key);
        return <Chip key={String(o.key)} label={o.label} selected={on} onPress={() => toggle(o.key)}
          accessibilityRole={multi ? "checkbox" : "radio"} accessibilityState={multi ? { checked: on } : { selected: on }} accessibilityLabel={`${title}: ${o.label}`} />;
      })}
    </View>
  </View>;
}

type SheetProps<T> = {
  visible: boolean;
  value: T;
  empty: T;
  onApply: (next: T) => void;
  onClose: () => void;
  /** How many choices the draft has (for «Limpar (n)»). */
  activeCount: (draft: T) => number;
  /** How many results the draft gives, when it is cheap to know. */
  resultCount?: (draft: T) => number;
  children: (draft: T, setDraft: (next: T) => void) => ReactNode;
};

export function FilterSheet<T>({ visible, value, empty, onApply, onClose, activeCount, resultCount, children }: SheetProps<T>) {
  useThemeScheme();
  const { t } = useTranslation("common");
  const [draft, setDraft] = useState<T>(value);
  useEffect(() => { if (visible) setDraft(value); }, [visible, value]);
  const n = activeCount(draft);
  const results = resultCount?.(draft);
  const apply = () => { onApply(draft); onClose(); };
  return <Sheet visible={visible} title={t("filters.title")} onClose={onClose} closeLabel={t("filters.cancel")}
    left={{ label: t("filters.cancel"), onPress: onClose }} right={{ label: t("filters.apply"), bold: true, onPress: apply }}
    footer={<View style={s.footer}>
      <TouchableOpacity style={s.clear} disabled={n === 0} onPress={() => setDraft(empty)} accessibilityRole="button" accessibilityState={{ disabled: n === 0 }}
        accessibilityLabel={n ? t("filters.clearCount", { count: n }) : t("filters.clear")}>
        <Text style={[type.body, strong, { color: n ? colors.primary : colors.muted }]}>{n ? t("filters.clearCount", { count: n }) : t("filters.clear")}</Text>
      </TouchableOpacity>
      <Button variant="primary" style={s.flex} onPress={apply}
        title={results == null ? t("filters.apply") : results === 0 ? t("filters.showNone") : t("filters.show", { count: results })} />
    </View>}>
    {children(draft, setDraft)}
  </Sheet>;
}

export function SortSheet<K extends string>({ visible, options, value, onSelect, onClose }: { visible: boolean; options: Option<K>[]; value: K; onSelect: (key: K) => void; onClose: () => void }) {
  useThemeScheme();
  const { t } = useTranslation("common");
  return <Sheet visible={visible} title={t("filters.sortTitle")} onClose={onClose} closeLabel={t("filters.cancel")} left={{ label: t("filters.cancel"), onPress: onClose }}>
    <List>
      {options.map((o, i) => <Row key={o.key} first={i === 0} title={o.label} end="check" selected={o.key === value} strongTitle={o.key === value}
        onPress={() => { onSelect(o.key); onClose(); }} />)}
    </List>
  </Sheet>;
}

export type ActiveFilter = { key: string; label: string; onRemove: () => void };

export function ActiveFilters({ items, onClearAll }: { items: ActiveFilter[]; onClearAll: () => void }) {
  useThemeScheme();
  const { t } = useTranslation("common");
  if (!items.length) return null;
  return <View style={s.active}>
    {items.map(f => <Chip key={f.key} label={f.label} selected removable onPress={f.onRemove} accessibilityLabel={t("filters.remove", { label: f.label })} />)}
    {items.length > 1 && <TouchableOpacity style={s.clearAll} onPress={onClearAll} accessibilityRole="button" accessibilityLabel={t("filters.clearAll")}>
      <Text style={[type.caption, strong, { color: colors.muted }]}>{t("filters.clearAll")}</Text>
    </TouchableOpacity>}
  </View>;
}

export function ListToolbar({ count, filterCount, onFilters, sortLabel, onSort, end }:
  { count?: string; filterCount: number; onFilters?: () => void; sortLabel?: string; onSort?: () => void; end?: ReactNode }) {
  useThemeScheme();
  const { t } = useTranslation("common");
  return <View style={s.toolbar}>
    {onFilters && <TouchableOpacity style={s.action} onPress={onFilters} accessibilityRole="button"
      accessibilityLabel={filterCount ? t("filters.openCount", { count: filterCount }) : t("filters.open")}>
      <Glyph name={icons.filters} size={20} color={colors.primary} />
      <Text style={[type.body, strong, { color: colors.primary }]}>{t("filters.title")}</Text>
      {filterCount > 0 && <View style={s.badge}><Text style={s.badgeText}>{filterCount}</Text></View>}
    </TouchableOpacity>}
    {!!count && <Text style={[type.caption, s.count]} numberOfLines={2}>{count}</Text>}
    {onSort && sortLabel && <TouchableOpacity style={[s.action, s.sort]} onPress={onSort} accessibilityRole="button" accessibilityLabel={t("filters.sort", { label: sortLabel })}>
      <Glyph name={icons.sort} size={20} color={colors.primary} />
      <Text style={[type.body, strong, s.shrink, { color: colors.primary }]} numberOfLines={1}>{sortLabel}</Text>
      <Glyph name={icons.expand} size={18} color={colors.primary} />
    </TouchableOpacity>}
    {end}
  </View>;
}

export function NoResults({ detail, onAdjust, onClear }: { detail?: string; onAdjust?: () => void; onClear: () => void }) {
  useThemeScheme();
  const { t } = useTranslation("common");
  return <EmptyState title={t("filters.noResultsTitle")} message={detail} action={<View style={s.emptyActions}>
    {onAdjust && <Button style={s.flex} size="sm" title={t("filters.adjust")} onPress={onAdjust} />}
    <Button style={s.flex} size="sm" variant="primary" title={t("filters.clearFilters")} onPress={onClear} />
  </View>} />;
}

const s = themedStyles(() => ({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  group: { gap: space.sm },
  options: { flexDirection: "row", flexWrap: "wrap", columnGap: space.sm },
  footer: { flexDirection: "row", alignItems: "center", gap: space.md },
  clear: { minHeight: touch, justifyContent: "center", paddingHorizontal: space.sm },
  active: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm },
  clearAll: { minHeight: touch, justifyContent: "center", paddingHorizontal: space.xs },
  toolbar: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: space.md },
  action: { minHeight: touch, flexDirection: "row", alignItems: "center", gap: 6 },
  sort: { marginLeft: "auto", flexShrink: 1, minWidth: 0 },
  count: { flexShrink: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: colors.onPrimary },
  emptyActions: { flexDirection: "row", gap: space.md, alignSelf: "stretch" },
}));

