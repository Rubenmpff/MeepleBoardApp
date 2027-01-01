/**
 * «Expansões usadas» (EXP01): the expansions of the chosen game, as chips — yours first, then by name; tap to include
 * several. Beyond a few, «Mais» opens a searchable sheet. Offered: the ones in MeepleBoard and the ones BoardGameGeek
 * lists for this game (GET /game/{id}/expansions); the latter are sent by BGG id and imported when the match is saved.
 */
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";
import Sheet from "@/src/ui/Sheet";
import { Button, Chip, List, Row, SearchField } from "@/src/ui/components";
import { Text } from "@/src/ui/Text";
import { colors, space, themedStyles, type, useThemeScheme } from "@/src/ui/theme";
import type { ExternalReach } from "../../catalog/services/gameService";
import { expansionKey, expansionRequest } from "../utils/expansionKeys";
import { Game } from "../../catalog/types/Game";
import { GameSuggestion } from "../../catalog/types/GameSuggestion";

export type ExpansionOption = Pick<Game, "id" | "name"> & Partial<Game>;

/** The API's options as games (their mode flags can unlock a mode, as before); not imported ones keyed by their BGG id. */
export const toExpansionOptions = (list: GameSuggestion[]): ExpansionOption[] =>
  list.flatMap(e => { const id = expansionKey(e); return id ? [{ ...e, id, name: e.name, isExpansion: true } as ExpansionOption] : []; });

export { expansionRequest };

const SHOWN = 6;

type Props = { options: ExpansionOption[]; selected: ExpansionOption[]; onChange: (next: ExpansionOption[]) => void; owned?: (option: ExpansionOption) => boolean };

export default function ExpansionChips({ options, selected, onChange, owned = () => false }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const on = (id: string) => selected.some(e => e.id === id);
  const toggle = (e: ExpansionOption) => onChange(on(e.id) ? selected.filter(x => x.id !== e.id) : [...selected, e]);
  const sorted = [...options].sort((a, b) => Number(owned(b)) - Number(owned(a)) || a.name.localeCompare(b.name));
  const shown = [...sorted.slice(0, SHOWN), ...sorted.slice(SHOWN).filter(e => on(e.id))];
  const q = query.trim().toLocaleLowerCase();
  return <View style={styles.chips}>
    {shown.map(e => <Chip key={e.id} label={e.name} selected={on(e.id)} onPress={() => toggle(e)}
      accessibilityRole="checkbox" accessibilityState={{ checked: on(e.id) }} />)}
    {options.length > SHOWN && <Button size="sm" variant="plain" title={t("quick.morePlayers", { count: options.length - SHOWN })} onPress={() => setOpen(true)} />}
    <Sheet visible={open} title={t("picker.expansionsUsed")} onClose={() => setOpen(false)} closeLabel={t("navigation.back")} minHeight={520}
      right={{ label: t("quick.choose"), bold: true, onPress: () => setOpen(false) }}>
      <SearchField value={query} onChangeText={setQuery} placeholder={t("picker.searchExpansions")} />
      <List>
        {sorted.filter(e => e.name.toLocaleLowerCase().includes(q)).map((e, i) =>
          <Row key={e.id} first={i === 0} title={e.name} subtitle={owned(e) ? t("picker.owned") : undefined} end="check" selected={on(e.id)} onPress={() => toggle(e)} />)}
      </List>
    </Sheet>
  </View>;
}

const styles = themedStyles(() => ({
  chips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm },
  field: { gap: space.xs, alignItems: "flex-start" },
}));

type FieldProps = Omit<Props, "options"> & {
  /** Null while loading. */
  options: ExpansionOption[] | null;
  /** Whether BoardGameGeek was reached: «unavailable» is not «no expansions». */
  external: ExternalReach;
  onRetry: () => void;
};

/**
 * The expansions of a match, in every state: loading; the chips; «Sem expansões conhecidas» when MeepleBoard and
 * BoardGameGeek know none; and, apart from that, a clear note with «Tentar de novo» when BoardGameGeek could not be asked.
 */
export function ExpansionsField({ options, external, onRetry, ...chips }: FieldProps) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  if (options === null) return <ActivityIndicator color={colors.primary} accessibilityLabel={t("expansionsField.loading")} />;
  return <View style={styles.field}>
    {options.length > 0 ? <ExpansionChips options={options} {...chips} />
      : external !== "unavailable" && <Text style={type.caption}>{t("expansionsField.none")}</Text>}
    {external === "unavailable" && <View style={styles.field}>
      <Text style={type.caption}>{t(options.length ? "expansionsField.partial" : "expansionsField.unavailable")}</Text>
      <Button size="sm" variant="plain" title={t("expansionsField.retry")} onPress={onRetry} />
    </View>}
  </View>;
}
