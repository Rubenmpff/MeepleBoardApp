// Phase 3: BGG categories or mechanics as filter options. Only terms the games already have, the most frequent first,
// with their original English names (translation is suspended). Long lists show the first ones and «Ver todas».
import { useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { OptionGroup } from "@/src/ui/Filters";
import { Button } from "@/src/ui/components";
import { TermOption } from "../utils/collectionHelpers";

export const TERMS_SHOWN = 8;

export function TermOptions({ title, options, selected, onChange }: { title: string; options: TermOption[]; selected: string[]; onChange: (next: string[]) => void }) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const [all, setAll] = useState(false);
  if (!options.length) return null;
  // The chosen ones stay visible even when they are not among the first.
  const shown = all ? options : [...options.slice(0, TERMS_SHOWN), ...options.slice(TERMS_SHOWN).filter(o => selected.includes(o.name))];
  return <View style={styles.wrap}>
    <OptionGroup<string> multi title={title} options={shown.map(o => ({ key: o.name, label: o.name }))} selected={selected} onChange={onChange} />
    {options.length > TERMS_SHOWN && <Button variant="plain" size="sm" title={all ? t("ui.termsFewer") : t("ui.termsAll", { count: options.length })} onPress={() => setAll(!all)} />}
  </View>;
}

/** The short note under the player level: games without enough BGG votes are judged by the box. */
export function PlayerLevelNote() {
  useThemeScheme();
  const { t } = useTranslation("library");
  return <Text style={[type.caption, styles.note]}>{t("ui.playerLevelNote")}</Text>;
}

const styles = themedStyles(() => ({
  wrap: { gap: space.xs, alignItems: "flex-start" },
  note: { color: colors.muted, marginTop: -space.sm },
}));
