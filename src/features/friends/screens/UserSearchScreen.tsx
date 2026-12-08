/**
 * Find people by name or username: kit rows that open the profile, with the relationship action on the right
 * (add, accept a request, or the state) and ⋯ to report or block. F01: only the latest search may show its results.
 */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Avatar, EmptyState, List, Note, Row, SearchField } from "@/src/ui/components";
import { colors, space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { ROUTES } from "@/src/constants/routes";
import { invalidateFriendsCache } from "../hooks/useFriends";
import { acceptFriendRequest, sendFriendRequest, searchUsers, UserSearchResult } from "../services/friendshipService";
import OnlineDot from "../components/OnlineDot";
import { FriendActionsMenu } from "../components/FriendActionsMenu";
import ReasonReportSheet from "../components/ReasonReportSheet";
import RelationshipAction from "../components/RelationshipAction";
import communityService from "../services/communityService";
import { PERSON_REPORT_REASONS } from "../types/Community";
import { askForNotificationsInContext } from "@/src/services/notificationPermission";

export default function UserSearchScreen() {
  useThemeScheme();
  const { t } = useTranslation("friends");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [reporting, setReporting] = useState<UserSearchResult | null>(null);
  const [searchError, setSearchError] = useState(false);
  const latest = useRef(0);

  const search = (normalized: string) => {
    const ticket = ++latest.current;
    setLoading(true); setSearchError(false);
    searchUsers(normalized)
      .then(found => { if (ticket === latest.current) setResults(found); })
      .catch(() => { if (ticket === latest.current) setSearchError(true); })
      .finally(() => { if (ticket === latest.current) setLoading(false); });
  };
  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) { latest.current++; setResults([]); setLoading(false); setSearchError(false); return; }
    const timer = setTimeout(() => search(normalized), 350);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const update = (id: string, change: Partial<UserSearchResult>) => setResults(current => current.map(item => item.id === id ? { ...item, ...change } : item));
  async function run(user: UserSearchResult, action: () => Promise<void>, change: Partial<UserSearchResult>, failure: string) {
    if (busy[user.id]) return;
    setBusy(b => ({ ...b, [user.id]: true }));
    try { await action(); update(user.id, change); invalidateFriendsCache(); void askForNotificationsInContext("friends"); }
    catch { Alert.alert(t(failure), t("text.theRequestMayAlreadyExistRefreshTheSearchAndTryAgain")); }
    finally { setBusy(b => { const next = { ...b }; delete next[user.id]; return next; }); }
  }

  // Same confirmation as on the profile; the person leaves the results (neither finds the other any more).
  function confirmBlock(user: UserSearchResult) {
    Alert.alert(t("community.blockTitle", { name: user.userName }), t("community.blockMessage"), [
      { text: t("text.cancel"), style: "cancel" },
      { text: t("community.block"), style: "destructive", onPress: async () => {
        try { await communityService.block(user.id); setResults(current => current.filter(item => item.id !== user.id)); invalidateFriendsCache(); }
        catch (err: any) { Alert.alert(t("community.block"), err?.message); }
      } },
    ]);
  }

  const short = query.trim().length < 2;
  return (
    <ScreenLayout keyboard title={t("text.findPeople")}>
      <View style={styles.top}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t("text.nameOrUsername")} />
        <Note>{t("text.findPeopleByNameOrUsername")}</Note>
      </View>
      <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" data={results} keyExtractor={item => item.id} contentContainerStyle={styles.list}
        renderItem={({ item, index }) => <List><Row first={index === 0} inset={60} strongTitle title={item.userName} subtitle={`@${item.userName}`}
          lead={<View><Avatar name={item.userName} uri={item.profilePictureUrl} size={44} userId={item.id} />{item.isOnline && <OnlineDot />}</View>}
          accessibilityLabel={item.isOnline ? `${item.userName}, ${t("people.online")}` : item.userName}
          onPress={() => router.push({ pathname: ROUTES.USER_PROFILE, params: { id: item.id } } as never)}
          accessory={<View style={styles.accessory}>
            <RelationshipAction compact status={item.relationshipStatus} name={item.userName} busy={!!busy[item.id]}
              onAdd={() => run(item, () => sendFriendRequest(item.id), { relationshipStatus: "outgoingPending" }, "text.requestNotSent")}
              onAccept={() => item.requestId && run(item, () => acceptFriendRequest(item.requestId!), { relationshipStatus: "friends" }, "text.unableToCompleteAction")} />
            <FriendActionsMenu onReport={() => setReporting(item)} onBlock={() => confirmBlock(item)} />
          </View>} /></List>}
        ListEmptyComponent={loading ? <ActivityIndicator color={colors.primary} />
          : searchError ? <ScreenState error message={t("text.unableToSearch")} onRetry={() => search(query.trim())} retryLabel={t("text.tryAgain")} />
          : <EmptyState icon={short ? "account-multiple-outline" : "magnify"} title={short ? t("text.enterAtLeast2Characters") : t("text.noUsersFoundWithThatName")} />} />
      <ReasonReportSheet visible={!!reporting} title={t("community.reportTitle")} reasons={PERSON_REPORT_REASONS} label={r => t(`community.personReasons.${r}`)}
        detailLabel={t("community.detail")} note={t("community.reportNote")} cancelLabel={t("text.cancel")} sendLabel={t("community.send")}
        onClose={() => setReporting(null)}
        onSend={async (reason, detail) => { if (!reporting) return; await communityService.reportPerson(reporting.id, reason, detail); setReporting(null); Alert.alert(t("community.reportTitle"), t("community.reported")); }} />
    </ScreenLayout>
  );
}

const styles = themedStyles(() => ({
  top: { paddingHorizontal: space.lg, gap: space.xs },
  list: { padding: space.lg, paddingTop: space.sm, flexGrow: 1 },
  accessory: { flexDirection: "row", alignItems: "center", gap: 2 },
}));
