/**
 * «Quem jogou?» for the quick and the full registration: you and the people you play with most, as pieces at the table
 * (direction C), the rest in «Mais». In a session, only its accepted players. Colours by person (personTints).
 */
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import Sheet from "@/src/ui/Sheet";
import { Avatar, Button, List, Note, PersonToken, Row, SearchField } from "@/src/ui/components";
import { PersonTint, personTints, space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { PlayerState } from "../../../users/types/PlayerState";

export type Person = { id: string; name: string; uri?: string | null };

const SHOWN = 7;

/** Friends sorted by matches played together, or the session's accepted players; never you. */
export function peoplePool(friends: { id: string; userName: string; profilePictureUrl?: string | null; sharedMatchesCount?: number }[] | null | undefined,
  sessionPlayers: { userId: string; userName: string }[] | null, meId?: string): Person[] {
  if (sessionPlayers) return sessionPlayers.filter(p => p.userId !== meId).map(p => ({ id: p.userId, name: p.userName }));
  return [...(friends ?? [])].filter(f => f.id !== meId)
    .sort((a, b) => (b.sharedMatchesCount ?? 0) - (a.sharedMatchesCount ?? 0) || a.userName.localeCompare(b.userName))
    .map(f => ({ id: f.id, name: f.userName, uri: f.profilePictureUrl }));
}

export const usePersonTints = (pool: Person[], meId?: string): ((id?: string | null) => PersonTint | undefined) =>
  useMemo(() => personTints([meId, ...pool.map(p => p.id)], meId), [pool, meId]);

type Props = { me?: { id: string; userName: string }; pool: Person[]; players: PlayerState[]; onToggle: (person: Person) => void; tint: (id?: string | null) => PersonTint | undefined };

export default function PlayerTokens({ me, pool, players, onToggle, tint }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = (id: string) => players.some(p => p.id === id);
  const shown = [...pool.slice(0, SHOWN), ...pool.slice(SHOWN).filter(p => chosen(p.id))];
  const q = query.trim().toLocaleLowerCase();
  return <View style={styles.tokens}>
    {me && <PersonToken name={t("quick.you")} tint={tint(me.id)} selected disabled />}
    {shown.map(p => <PersonToken key={p.id} name={p.name} uri={p.uri} tint={tint(p.id)} selected={chosen(p.id)} onPress={() => onToggle(p)} />)}
    {pool.length > SHOWN && <Button size="sm" title={t("quick.morePlayers", { count: pool.length - SHOWN })} onPress={() => setOpen(true)} />}
    {pool.length === 0 && <Note>{t("quick.noFriends")}</Note>}
    <Sheet visible={open} title={t("quick.playersTitle")} onClose={() => setOpen(false)} closeLabel={t("navigation.back")} minHeight={520}
      right={{ label: t("quick.choose"), bold: true, onPress: () => setOpen(false) }}>
      <SearchField value={query} onChangeText={setQuery} placeholder={t("quick.searchFriends")} />
      <List>
        {pool.filter(p => p.name.toLocaleLowerCase().includes(q)).map((p, i) =>
          <Row key={p.id} first={i === 0} inset={68} lead={<Avatar name={p.name} uri={p.uri} tint={tint(p.id)} />} title={p.name}
            end="check" selected={chosen(p.id)} onPress={() => onToggle(p)} />)}
      </List>
    </Sheet>
  </View>;
}

const styles = themedStyles(() => ({
  tokens: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.xs, rowGap: space.sm },
}));
