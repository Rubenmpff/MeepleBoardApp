/**
 * GameSessionDetailScreen.tsx
 *
 * Detalhe de uma sessão de jogo.
 * - Organizer: pode cancelar (Upcoming), terminar ou prolongar (Active)
 * - Hora de fim automática (24 h após o início, até 48 h) na hora local
 * - Convidado: pode aceitar/recusar convite (Pending)
 * - Lista de participantes com status
 * - Registo de partidas numa página própria, apenas para participantes aceites
 * - Lista de partidas da sessão
 * - Jogo previsto: o organizador escolhe, altera ou retira enquanto a sessão está aberta; não limita
 *   os jogos registados nem muda partidas ou horas. Registar partida abre com ele, alterável.
 */
import { SESSION_STATUS_TONES } from "@/src/styles/statusColors";
import { useTranslation } from "react-i18next";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useMemo, useState, useCallback } from "react";
import { View, RefreshControl, Alert, ScrollView, TouchableOpacity } from "react-native";
import { Text } from "@/src/ui/Text";
import GameCover from "@/src/ui/GameCover";
import { Avatar, Card, Note, Row, Section, Button, List, Badge, Glyph, type Icon } from "@/src/ui/components";
import { colors, personTints, space, strong, touch, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDateTime } from "@/src/ui/format";
import { matchResultText } from "../utils/matchResultKey";
import { useSelector } from "react-redux";
import sessionService from "@/src/features/games/sessions/services/sessionService";
import { GameSession, gameSessionGuards } from "@/src/features/games/sessions/types/GameSession";
import { GameSessionPlayer, normalizeInviteStatus } from "@/src/features/games/sessions/types/GameSessionPlayer";
import { RootState } from "@/src/store/store";
import SessionAttendance from "../components/SessionAttendance";
import SessionInvitations from "../components/SessionInvitations";
import SessionEndTime from "../components/SessionEndTime";
import { GameThumb, PlannedGame, PlannedGamePicker } from "../components/PlannedGame";
export default function GameSessionDetailScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [session, setSession] = useState<GameSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [pickingGame, setPickingGame] = useState(false);
  const fetchSession = useCallback(async (opts?: { silent?: boolean }) => {
    if (!id) return;
    try {
      setLoadError(false);
      if (!opts?.silent) setLoading(true);
      const data = await sessionService.getById(id);
      setSession(data);
    } catch {
      setLoadError(true);
      Alert.alert(t("sessions.error"), t("sessions.loadError"));
    } finally {
      if (!opts?.silent) setLoading(false);
      setRefreshing(false);
    }
  }, [id]);
  useFocusEffect(useCallback(() => { void fetchSession(); }, [fetchSession]));
  /* ── Derived ── */
  const isOrganizer = session?.organizerId === currentUser?.id;
  const isActive    = session?.status === "Active";
  const isUpcoming  = session?.status === "Upcoming";
  const myLink = useMemo(() =>
    session?.players?.find((p) => p.userId === currentUser?.id),
    [session, currentUser?.id]
  );
  const myStatus  = myLink ? normalizeInviteStatus(myLink.status) : null;
  const isCancelled = session?.status === "Cancelled";
  // A cancelled session keeps its invitations in the history, but nobody answers them any more.
  const isPending = myStatus === "Pending" && !isOrganizer && !isCancelled;
  // SESS-ESQ01: an ended session accepts a forgotten match for 48 h, from its accepted players.
  const lateUntil = session?.status === "Closed" && gameSessionGuards.acceptsMatches(session) ? session.lateRegistrationUntil : null;
  const scheduledLabel = session?.scheduledStartDate ? formatDateTime(session.scheduledStartDate, i18n.language) : null;
  const deadlineLabel = session?.effectiveDeadline ? formatDateTime(session.effectiveDeadline, i18n.language) : null;
  const matches = useMemo(() => session?.matches ?? [], [session]);
  /* ── Actions ── */
  const handleRespondInvite = async (accept: boolean) => {
    if (!id) return;
    setActionLoading(true);
    try {
      await sessionService.respondInvite(id, accept);
      await fetchSession({ silent: true });
      Alert.alert(
        accept ? t("sessions.inviteAccepted") : t("sessions.inviteDeclined"),
        accept ? t("sessions.participating") : t("sessions.organizerNotified")
      );
    } catch (err: any) {
      Alert.alert(t("sessions.error"), err?.message ?? t("sessions.respondError"));
    } finally {
      setActionLoading(false);
    }
  };
  const changePlannedGame = async (game: PlannedGame | null) => {
    if (!id || (game?.id ?? null) === (session?.plannedGameId ?? null)) return;
    setActionLoading(true);
    try { setSession(await sessionService.setPlannedGame(id, game?.id ?? null)); }
    catch (err: any) { Alert.alert(t("sessions.error"), err?.response?.data?.message ?? t("sessions.plannedError")); }
    finally { setActionLoading(false); }
  };
  const handleCancel = () => {
    Alert.alert(
      t("sessions.cancelTitle"),
      t("sessions.cancelConfirm"),
      [
        { text: t("sessions.no"), style: "cancel" },
        {
          text: t("sessions.yesCancel"), style: "destructive",
          onPress: async () => {
            if (!id) return;
            setActionLoading(true);
            try {
              await sessionService.cancel(id);
              // It stays in the history as «Cancelada» (SESS-CANCEL): the page shows that state.
              await fetchSession({ silent: true });
              Alert.alert(t("sessions.cancelledTitle"), t("sessions.cancelled"));
            } catch (err: any) {
              Alert.alert(t("sessions.error"), err?.message ?? t("sessions.cancelError"));
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };
  const acceptedGuests = (session?.players ?? []).filter(p => !p.isOrganizer && normalizeInviteStatus(p.status) === "Accepted").length;
  const handleRemove = (player: GameSessionPlayer) => {
    const name = player.userName || t("sessions.playerNameUnavailable");
    // A running session keeps its last confirmed guest: ending it is the organizer's choice.
    if (isActive && normalizeInviteStatus(player.status) === "Accepted" && acceptedGuests === 1) {
      Alert.alert(t("sessions.removeTitle"), t("sessions.removeLastGuest", { name }));
      return;
    }
    Alert.alert(t("sessions.removeTitle"), t("sessions.removeConfirm", { name }), [
      { text: t("sessions.no"), style: "cancel" },
      { text: t("sessions.yesRemove"), style: "destructive", onPress: async () => {
        if (!id) return;
        setActionLoading(true);
        try { await sessionService.removePlayer(id, player.userId); await fetchSession({ silent: true }); }
        catch (err: any) { Alert.alert(t("sessions.error"), err?.response?.data?.message ?? t("sessions.removeError")); }
        finally { setActionLoading(false); }
      } },
    ]);
  };
  const handleLeave = () => {
    const last = isActive && acceptedGuests === 1;
    Alert.alert(t("sessions.leaveTitle"), t(last ? "sessions.leaveConfirmLast" : "sessions.leaveConfirm"), [
      { text: t("sessions.no"), style: "cancel" },
      { text: t("sessions.yesLeave"), style: "destructive", onPress: async () => {
        if (!id) return;
        setActionLoading(true);
        try { await sessionService.leave(id); await fetchSession({ silent: true }); }
        catch (err: any) { Alert.alert(t("sessions.error"), err?.response?.data?.message ?? t("sessions.leaveError")); }
        finally { setActionLoading(false); }
      } },
    ]);
  };
  const handleClose = () => {
    Alert.alert(
      t("sessions.closeTitle"),
      t("sessions.closeConfirm"),
      [
        { text: t("sessions.no"), style: "cancel" },
        {
          text: t("sessions.yesClose"), style: "destructive",
          onPress: async () => {
            if (!id) return;
            setActionLoading(true);
            try {
              await sessionService.close(id);
              await fetchSession({ silent: true });
            } catch (err: any) {
              Alert.alert(t("sessions.error"), err?.message ?? t("sessions.closeError"));
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };
  if (loading) return <ScreenLayout title={t("sessions.details")}><ScreenState loading message={t("ui.loading")} /></ScreenLayout>;
  if (!session || loadError) return <ScreenLayout title={t("sessions.details")}><ScreenState error={loadError} message={t(loadError ? "sessions.loadError" : "sessions.notFound")} onRetry={() => fetchSession()} retryLabel={t("ui.retry")} /></ScreenLayout>;
  const tint = personTints((session.players ?? []).map(p => p.userId), currentUser?.id);
  const planned: PlannedGame | null = session.plannedGameId ? { id: session.plannedGameId, name: session.plannedGameName ?? "", imageUrl: session.plannedGameImageUrl } : null;
  const canPlan = isOrganizer && (isActive || isUpcoming);
  const statusOf = (raw: Parameters<typeof normalizeInviteStatus>[0]) => normalizeInviteStatus(raw);
  return (
    <ScreenLayout title={t("sessions.details")}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={() => { setRefreshing(true); void fetchSession({ silent: true }); }} />}>
        <View style={styles.summary}>
          <View style={styles.statusRow}>
            <Badge label={t("sessions.status." + session.status)} tone={SESSION_STATUS_TONES[session.status]} />
            <Text style={type.caption}>{isOrganizer ? t("sessions.youOrganize") : t("sessions.organizer", { name: session.organizerUserName })}</Text>
          </View>
          <Text style={styles.title} accessibilityRole="header">{session.name}</Text>
          {!!scheduledLabel && <InfoRow icon="clock-outline" text={scheduledLabel} />}
          {!!session.location && <InfoRow icon="map-marker-outline" text={session.location} />}
          <SessionAttendance players={session.players ?? []} compact />
          {!!deadlineLabel && isUpcoming && <InfoRow icon="timer-sand" text={t(session.responseDeadline ? "sessions.replyBy" : "sessions.replyByStart", { date: deadlineLabel })} />}
        </View>

        <Card>
          <View style={styles.planned}>
            <TouchableOpacity style={styles.plannedMain} disabled={!planned} accessibilityRole={planned ? "button" : undefined}
              accessibilityLabel={`${t("sessions.plannedGame")}: ${planned?.name || t("sessions.plannedUndecided")}. ${t("sessions.plannedAnyGame")}`}
              onPress={() => planned && router.push({ pathname: "/games/details/[id]", params: { id: planned.id } })}>
              <GameThumb game={planned} />
              <View style={styles.flex}>
                <Text style={type.micro}>{t("sessions.plannedGame")}</Text>
                <Text style={[type.body, strong, !planned && { color: colors.muted }]}>{planned?.name || t("sessions.plannedUndecided")}</Text>
                <Text style={type.micro}>{t("sessions.plannedAnyGame")}</Text>
              </View>
            </TouchableOpacity>
            {canPlan && <TouchableOpacity style={styles.plannedAction} disabled={actionLoading} onPress={() => setPickingGame(true)} accessibilityRole="button"
              accessibilityLabel={`${planned ? t("sessions.plannedChange") : t("sessions.plannedChoose")}: ${t("sessions.plannedGame")}`} accessibilityHint={t("sessions.plannedChangeHint")}>
              <Text style={[type.body, strong, { color: colors.primary }]}>{planned ? t("sessions.plannedChange") : t("sessions.plannedChoose")}</Text>
            </TouchableOpacity>}
          </View>
        </Card>

        {/* A block made this invitation impossible to accept: a neutral state, never a button that keeps failing. */}
        {isPending && session.inviteAvailable === false && <View style={styles.invite}>
          <Text style={type.body}>{t("sessions.inviteNoLongerAvailable")}</Text>
        </View>}
        {isPending && session.inviteAvailable !== false && <View style={styles.invite}>
          <Text style={[type.body, strong, { color: colors.pendingText }]}>{t("sessions.inviteQuestion")}</Text>
          <View style={styles.actions}>
            <View style={styles.flex}><Button variant="primary" title={t("sessions.accept")} loading={actionLoading} onPress={() => handleRespondInvite(true)} /></View>
            <View style={styles.flex}><Button title={t("sessions.decline")} variant="secondary" disabled={actionLoading} onPress={() => handleRespondInvite(false)} /></View>
          </View>
        </View>}
        {isCancelled && <Note inset>{t("sessions.cancelledHint", { date: session.endDate ? formatDateTime(session.endDate, i18n.language) : "" })}</Note>}
        {!!lateUntil && myStatus === "Accepted" && <View style={styles.late}>
          <Button title={t("sessions.registerForgotten")} icon="plus" disabled={actionLoading}
            onPress={() => router.push({ pathname: "/games/sessions/register", params: { sessionId: session.id, ...(session.plannedGameId ? { gameId: session.plannedGameId } : {}) } })} />
          <Note inset>{t("sessions.forgottenUntil", { date: formatDateTime(lateUntil, i18n.language) })}</Note>
        </View>}
        {isActive && myStatus === "Accepted" && <Button variant="primary" title={t("sessions.registerMatchHere")} icon="plus"
          disabled={actionLoading} onPress={() => router.push({ pathname: "/games/sessions/register", params: { sessionId: session.id, ...(session.plannedGameId ? { gameId: session.plannedGameId } : {}) } })} />}
        {isUpcoming && myStatus !== "Left" && myStatus !== "Removed" && <Note inset>{t("sessions.upcomingHint")}</Note>}
        {(myStatus === "Left" || myStatus === "Removed") && <Note inset>{t(myStatus === "Left" ? "sessions.youLeft" : "sessions.youWereRemoved")}</Note>}
        <SessionEndTime session={session} canChange={isOrganizer} onChanged={setSession} />

        <Section title={t("sessions.who")} note={String(session.players?.length ?? 0)}>
          <List>
            {session.players?.map((p, index) => {
              const status = statusOf(p.status);
              // Whoever organises may take out an invitation or a participant while the session is open.
              const removable = isOrganizer && (isActive || isUpcoming) && !p.isOrganizer && (status === "Accepted" || status === "Pending");
              const name = p.userName || t("sessions.playerNameUnavailable");
              return <Row key={p.userId} first={index === 0} inset={68} strongTitle lead={<Avatar name={p.userName || "?"} tint={tint(p.userId)} />}
                title={name} subtitle={p.isOrganizer ? t("sessions.organizerRole") : undefined}
                onPress={removable && !actionLoading ? () => handleRemove(p) : undefined}
                accessibilityLabel={removable ? `${name}, ${t(STATUS_LABEL[status])}. ${t("sessions.removeTitle")}` : undefined}
                accessibilityHint={removable ? t("sessions.removeHint") : undefined}
                detail={<Badge label={t(STATUS_LABEL[status])} tone={STATUS_TONE[status]} />} />;
            })}
          </List>
          {isOrganizer && isUpcoming && <SessionInvitations session={session} />}
        </Section>

        <Section title={t("sessions.matchesHeading")} note={String(matches.length)}>
          {matches.length === 0 ? <Note>{t("sessions.noMatches")}</Note> : <List>
            {matches.map((m, index) => <Row key={m.id} first={index === 0} inset={72} strongTitle title={m.gameName}
              lead={<GameCover uri={m.gameImageUrl} size={44} />}
              subtitle={[matchTime(m.matchDate, i18n.language), matchResultText(m, t),
                session.endDate && m.createdAt && new Date(m.createdAt) > new Date(session.endDate) ? t("sessions.registeredAfter") : null].filter(Boolean).join(" · ")}
              detail={m.players?.length ? <Text style={[type.caption, styles.scores]}>{m.players.map(p =>
                (p.userName?.trim() || t("sessions.playerNameUnavailable")) + ": " + (p.score == null ? t("sessions.scoreUndefined") : String(p.score))).join(" · ")}</Text> : undefined}
              accessibilityLabel={t("success.viewMatch") + ": " + m.gameName}
              onPress={() => router.push({ pathname: "/games/matches/[id]", params: { id: m.id, originSessionId: session.id } })} />)}
          </List>}
        </Section>

        {!isOrganizer && myStatus === "Accepted" && (isActive || isUpcoming) && <Section title={t("sessions.participation")}>
          <List>
            <Row first title={t("sessions.leaveTitle")} tone="danger" end="none" onPress={actionLoading ? undefined : handleLeave} accessibilityLabel={t("sessions.leaveTitle")} />
          </List>
        </Section>}

        {isOrganizer && (isActive || isUpcoming) && <Section title={t("sessions.manage")}>
          <List>
            {isActive && <Row first title={t("sessions.closeTitle")} tone="danger" end="none" onPress={handleClose} accessibilityLabel={t("sessions.closeTitle")} />}
            {isUpcoming && <Row first title={t("sessions.cancelTitle")} tone="danger" end="none" onPress={handleCancel} accessibilityLabel={t("sessions.cancelTitle")} />}
          </List>
          <Note inset>{t("sessions.manageHint")}</Note>
        </Section>}
      </ScrollView>
      {canPlan && <PlannedGamePicker visible={pickingGame} current={planned} onClose={() => setPickingGame(false)} onPick={game => { void changePlannedGame(game); }} />}
    </ScreenLayout>
  );
}
const STATUS_LABEL: Record<string, string> = {
  Accepted: "sessions.accepted", Declined: "sessions.declined", Pending: "sessions.pending", Left: "sessions.left", Removed: "sessions.removed",
};
const STATUS_TONE: Record<string, "primary" | "danger" | "pending" | "neutral"> = {
  Accepted: "primary", Declined: "danger", Pending: "pending", Left: "neutral", Removed: "neutral",
};
function matchTime(value: string | undefined, language: string) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" }).format(date) : null;
}
function InfoRow({ icon, text }: { icon: Icon; text: string }) {
  useThemeScheme();
  return <View style={styles.infoRow}><Glyph name={icon} size={18} color={colors.muted} /><Text style={[type.body, styles.flex]}>{text}</Text></View>;
}
const styles = themedStyles(() => ({
  late: { gap: space.xs },
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: space.lg, paddingBottom: 32, gap: space.xl },
  flex: { flex: 1, minWidth: 0 },
  summary: { gap: space.sm },
  statusRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: colors.text },
  infoRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  scores: { marginTop: 2 },
  invite: { gap: space.md, padding: space.lg, borderRadius: 14, backgroundColor: colors.pendingSoft },
  actions: { flexDirection: "row", gap: space.md },
  planned: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.sm },
  plannedMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingLeft: space.lg, minHeight: touch },
  plannedAction: { minHeight: touch, minWidth: touch, justifyContent: "center", paddingHorizontal: space.sm },
}));
