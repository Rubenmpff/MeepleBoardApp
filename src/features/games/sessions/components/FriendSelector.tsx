import { colors, radius, themedStyles, type, useThemeScheme } from "@/src/ui/theme";
import { useState } from "react";
import { Glyph, Button, Chip, Field } from "@/src/ui/components";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import { FriendLite } from "@/src/features/friends/services/friendshipService";

type Props = {
  friends: FriendLite[]; loading: boolean; error?: string | null;
  selectedIds: string[]; onChange: (ids: string[]) => void;
  onRetry: () => void; onFriends: () => void; emptyMessage: string;
  unavailable?: Record<string, string>; busy?: boolean;
};
const searchable = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();

export default function FriendSelector({ friends, loading, error, selectedIds, onChange, onRetry, onFriends, emptyMessage, unavailable = {}, busy = false }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const [query, setQuery] = useState("");
  const selected = selectedIds.map(id => friends.find(f => f.id === id) ?? { id, userName: t("sessions.unavailableFriend") });
  const results = friends.filter(f => searchable(f.userName).includes(searchable(query)));
  const toggle = (id: string) => {
    if (busy || unavailable[id]) return;
    onChange(selectedIds.includes(id) ? selectedIds.filter(x => x !== id) : [...selectedIds, id]);
  };
  return (
    <View style={styles.container}>
      <Field value={query} onChangeText={setQuery}
        placeholder={t("sessions.searchFriends")} accessibilityLabel={t("sessions.searchFriends")}
        autoCorrect={false} returnKeyType="search" editable={!busy} />
      <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.text }]}>{t("sessions.selectedFriends", { count: selectedIds.length })}</Text>
      {!!selected.length && <View style={styles.summary}>{selected.map(friend => (
        <Chip key={friend.id} label={friend.userName} removable onPress={() => { if (!busy) onChange(selectedIds.filter(id => id !== friend.id)); }}
          accessibilityLabel={t("sessions.removeSelected", { name: friend.userName })} accessibilityState={{ disabled: busy }} />
      ))}</View>}
      {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel={t("sessions.loadingFriends")} /> : error ? (
        <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title={t("common:retry")} variant="secondary" onPress={onRetry} disabled={busy} /></>
      ) : !friends.length ? (
        <><Text style={type.body}>{emptyMessage}</Text><Button title={t("sessions.openFriends")} variant="secondary" onPress={onFriends} disabled={busy} /></>
      ) : !results.length ? <Text style={type.body}>{t("sessions.noFriendResults")}</Text> : results.map(friend => {
        const checked = selectedIds.includes(friend.id), status = unavailable[friend.id];
        return <TouchableOpacity key={friend.id} style={[styles.row, checked && styles.rowSelected]} onPress={() => toggle(friend.id)} disabled={busy || !!status}
          accessibilityRole="checkbox" accessibilityLabel={status ? `${friend.userName}: ${status}` : t("sessions.selectFriend", { name: friend.userName })}
          accessibilityState={{ checked, disabled: busy || !!status }}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{friend.userName[0]?.toUpperCase()}</Text></View>
          <View style={styles.name}><Text style={type.body}>{friend.userName}</Text>{!!status && <Text style={[type.caption, { color: colors.text }]}>{status}</Text>}</View>
          <Glyph name={status ? "lock-outline" : checked ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={status ? colors.muted : colors.primary} />
        </TouchableOpacity>;
      })}
      {!loading && !error && !!friends.length && friends.every(friend => !!unavailable[friend.id]) && <>
        <Text style={type.body}>{t("sessions.noMoreFriends")}</Text>
        <Button title={t("sessions.openFriends")} variant="secondary" onPress={onFriends} disabled={busy} />
      </>}
    </View>
  );
}
const styles = themedStyles(() => ({
  container: { gap: 12 }, summary: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { backgroundColor: colors.card, borderRadius: radius.card, minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  rowSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, name: { flex: 1, minWidth: 0 },
  avatar: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.primary, fontWeight: "700", fontSize: 16 }, error: { ...type.body, color: colors.danger },
}));
