/**
 * C7 — duration: up to 30, 60, 90, 120 minutes or more than 120, or a custom range (minimum and maximum, either one).
 * Uses the catalogue playing time; games without it are left out of the filter and counted, never estimated.
 */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { OptionGroup } from "@/src/ui/Filters";
import { Field } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { DURATION_TIERS, DurationFilter, isTier, sameDuration } from "../utils/collectionHelpers";
import { durationLabel } from "./ActiveFilterChips";

type Props = { value?: DurationFilter; onChange: (next?: DurationFilter) => void };
const digits = (s: string) => s.replace(/[^\d]/g, "").slice(0, 3);

export function DurationOptions({ value, onChange }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const custom = !!value && !isTier(value);
  const [open, setOpen] = useState(custom);
  const [min, setMin] = useState(value?.min != null && custom ? String(value.min) : "");
  const [max, setMax] = useState(value?.max != null && custom ? String(value.max) : "");
  useEffect(() => { if (!value) { setMin(""); setMax(""); } }, [value]);
  const keys = [...DURATION_TIERS.map((_, i) => String(i)), "custom"];
  const selected = custom || open ? ["custom"] : value ? [String(DURATION_TIERS.findIndex(d => sameDuration(d, value)))] : [];
  const applyCustom = (lo: string, hi: string) => {
    const a = lo ? Number(lo) : undefined, b = hi ? Number(hi) : undefined;
    // A range typed backwards is read in order; an empty range is no filter.
    onChange(a == null && b == null ? undefined : a != null && b != null && a > b ? { min: b, max: a } : { min: a, max: b });
  };
  return <View style={styles.wrap}>
    <OptionGroup title={t("ui.duration")} options={keys.map(k => ({ key: k, label: k === "custom" ? t("ui.durationCustom") : durationLabel(DURATION_TIERS[Number(k)], t) }))}
      selected={selected} onChange={next => {
        const k = next[0];
        if (k === "custom") { setOpen(true); applyCustom(min, max); }
        else { setOpen(false); onChange(k == null ? undefined : DURATION_TIERS[Number(k)]); }
      }} />
    {(open || custom) && <View style={styles.range}>
      <View style={styles.flex}><Field label={t("ui.durationMin")} value={min} keyboardType="number-pad" placeholder="–" onChangeText={v => { const x = digits(v); setMin(x); applyCustom(x, max); }} /></View>
      <View style={styles.flex}><Field label={t("ui.durationMax")} value={max} keyboardType="number-pad" placeholder="–" onChangeText={v => { const x = digits(v); setMax(x); applyCustom(min, x); }} /></View>
    </View>}
  </View>;
}

const styles = themedStyles(() => ({
  wrap: { gap: space.sm },
  range: { flexDirection: "row", gap: space.md },
  flex: { flex: 1 },
}));
