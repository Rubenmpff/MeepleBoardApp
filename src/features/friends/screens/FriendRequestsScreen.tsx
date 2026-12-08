/**
 * Friend requests: received (accept or decline) and sent (cancel), as kit rows that open the person's profile.
 * F02: each request has its own action in progress; F06: a failed load is said and can be retried, never an empty list.
 */
import { useCallback, useEffect, useState } from "react";
import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Avatar, List, Note, Row, Section } from "@/src/ui/components";
import { colors, space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate } from "@/src/ui/format";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { ROUTES } from "@/src/constants/routes";
import { invalidateFriendsCache } from "../hooks/useFriends";
import { acceptFriendRequest, cancelFriendRequest, getIncomingRequests, getOutgoingRequests, IncomingFriendRequest, OutgoingFriendRequest, rejectFriendRequest } from "../services/friendshipService";
import RelationshipAction from "../components/RelationshipAction";
import { askForNotificationsInContext } from "@/src/services/notificationPermission";

type Action = "accept" | "reject" | "cancel";

export default function FriendRequestsScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("friends");
  const router = useRouter();
  const [incoming, setIncoming] = useState<IncomingFriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<OutgoingFriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try { const [received, sent] = await Promise.all([getIncomingRequests(), getOutgoingRequests()]); setIncoming(received); setOutgoing(sent); }
    catch { setLoadError(true); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(requestId: string, action: Action) {
    if (busy[requestId]) return;
    setBusy(b => ({ ...b, [requestId]: true }));
    try {
      if (action === "accept") await acceptFriendRequest(requestId);
      else if (action === "reject") await rejectFriendRequest(requestId);
      else await cancelFriendRequest(requestId);
      setIncoming(current => current.filter(x => x.requestId !== requestId));
      setOutgoing(current => current.filter(x => x.requestId !== requestId));
      invalidateFriendsCache();
      if (action === "accept") void askForNotificationsInContext("friends");
    } catch { Alert.alert(t("text.unableToCompleteAction"), t("text.refreshRequestsAndTryAgain")); }
    finally { setBusy(b => { const next = { ...b }; delete next[requestId]; return next; }); }
  }

  const open = (id: string) => router.push({ pathname: ROUTES.USER_PROFILE, params: { id } } as never);
  if (loading) return <ScreenLayout title={t("text.friendRequests")}><ScreenState loading message={t("card.loading")} /></ScreenLayout>;
  if (loadError) return <ScreenLayout title={t("text.friendRequests")}><ScreenState error message={t("text.unableToLoadRequests")} onRetry={() => { setLoading(true); void load(); }} retryLabel={t("text.tryAgain")} /></ScreenLayout>;

  return (
    <ScreenLayout title={t("text.friendRequests")}>
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} colors={[colors.primary]} tintColor={colors.primary} />}>
        <Section title={`${t("text.received")} (${incoming.length})`}>
          {incoming.length ? <List>{incoming.map((item, i) => <View key={item.requestId}>
            <Row first={i === 0} inset={60} strongTitle title={item.fromUserName} lead={<Avatar name={item.fromUserName} userId={item.fromUserId} size={44} />}
              subtitle={`${t("text.sentYouARequest")} · ${formatDate(item.createdAt, i18n.language)}`} onPress={() => open(item.fromUserId)} />
            <View style={styles.actions}><RelationshipAction status="incomingPending" name={item.fromUserName} busy={!!busy[item.requestId]} onAdd={() => {}}
              onAccept={() => act(item.requestId, "accept")} onDecline={() => act(item.requestId, "reject")} /></View>
          </View>)}</List>
            : <Note>{t("text.noIncomingRequests")}</Note>}
        </Section>
        <Section title={`${t("text.sent")} (${outgoing.length})`}>
          {outgoing.length ? <List>{outgoing.map((item, i) => <View key={item.requestId}>
            <Row first={i === 0} inset={60} strongTitle title={item.toUserName} lead={<Avatar name={item.toUserName} userId={item.toUserId} size={44} />}
              subtitle={formatDate(item.createdAt, i18n.language)} onPress={() => open(item.toUserId)} />
            <View style={styles.actions}><RelationshipAction status="outgoingPending" name={item.toUserName} busy={!!busy[item.requestId]} onAdd={() => {}} onAccept={() => {}}
              onCancel={() => act(item.requestId, "cancel")} /></View>
          </View>)}</List>
            : <Note>{t("text.noPendingOutgoingRequests")}</Note>}
        </Section>
      </ScrollView>
    </ScreenLayout>
  );
}

const styles = themedStyles(() => ({
  content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg },
  // The request's actions under the name, aligned with the text (60 = avatar and gap).
  actions: { paddingLeft: 56, paddingBottom: space.sm },
}));
