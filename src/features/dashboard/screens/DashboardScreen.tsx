/**
 * Início answers «what do I do now?» (the lighter composition): one highlight — the session happening now, else an
 * invitation to answer (the nearest deadline first), else the matches to rate, else a quiet «Tudo em dia» — then the
 * other things waiting («Para ti»), what is coming («A seguir»), the latest matches («Recente») and one line for the
 * year. Registering in general stays on the tab bar's «Novo»; someone new gets three ways to start.
 */
import { cloneElement, ReactElement, useCallback, useRef, useState } from "react";
import { Alert, RefreshControl, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenScroll from "@/src/ui/Screen";
import { Badge, Button, Glyph, Hero, LeadIcon, List, Row, Section, icons } from "@/src/ui/components";
import { colors, isLarge, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDateTime, locale } from "@/src/ui/format";
import { ROUTES } from "@/src/constants/routes";
import { RootState } from "@/src/store/store";
import { useGameSessions } from "@/src/features/games/sessions/hooks/useGameSessions";
import { GameSession, sessionMatchCount } from "@/src/features/games/sessions/types/GameSession";
import { normalizeInviteStatus } from "@/src/features/games/sessions/types/GameSessionPlayer";
import sessionService from "@/src/features/games/sessions/services/sessionService";
import { usePendingJournal } from "@/src/features/games/matches/hooks/usePendingJournal";
import MatchHistoryRow from "@/src/features/games/matches/components/MatchHistoryRow";
import { getIncomingRequests } from "@/src/features/friends/services/friendshipService";
import { LoadFailedRow } from "@/src/ui/ScreenState";
import { isOfflineError } from "@/src/services/networkError";
import useStatistics from "@/src/features/statistics/hooks/useStatistics";
import { localISO, periodQuery } from "@/src/features/statistics/utils/period";
import { Summary } from "@/src/features/statistics/types/Statistics";
import { useRecentMatches } from "../hooks/useRecentMatches";

const SHOWN_UPCOMING = 2;
type Highlight = "active" | "invite" | "ratings" | "failed" | "clear" | "start";

export default function DashboardScreen() {
  useThemeScheme();
  const router = useRouter();
  const { t, i18n } = useTranslation("dashboard");
  const language = i18n?.language ?? "pt";
  const { width, fontScale } = useWindowDimensions();
  const large = isLarge(width, fontScale);
  const user = useSelector((state: RootState) => state.auth.user);
  const { sessions, fetchSessions, failure: sessionsFailure } = useGameSessions();
  const { count: pendingRatings, latest: latestToRate, refetch: refetchRatings, error: ratingsFailure } = usePendingJournal();
  // E8-01: «Tudo em dia» and «Começa aqui» only when invitations and ratings were really checked.
  const checkFailed = !!sessionsFailure || !!ratingsFailure;
  const checkOffline = isOfflineError(sessionsFailure) || isOfflineError(ratingsFailure);
  const recent = useRecentMatches();
  const [query] = useState(() => periodQuery("year", localISO(new Date()), Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"));
  const year = useStatistics(query);
  // Keep the last numbers on screen while a refresh reloads them.
  const lastYear = useRef<Summary | null>(null);
  if (year.data) lastYear.current = year.data;
  const yearData = year.data ?? lastYear.current;
  const [requests, setRequests] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [answering, setAnswering] = useState(false);

  const loadRequests = useCallback(() => getIncomingRequests().then(list => setRequests(list.length)).catch(() => setRequests(0)), []);
  const refetchYear = useRef(year.refetch);
  refetchYear.current = year.refetch;
  const refresh = useCallback(async () => {
    refetchYear.current();
    await Promise.all([fetchSessions(), refetchRatings(), recent.refetch(), loadRequests()]);
  }, [fetchSessions, refetchRatings, recent.refetch, loadRequests]);
  // The first focus loads the requests; later focuses (back from registering, answering…) refresh everything quietly.
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focused.current) void refresh(); else void loadRequests();
    focused.current = true;
  }, [refresh, loadRequests]));

  const mine = (session: GameSession) => {
    if (session.organizerId === user?.id) return true;
    const link = session.players?.find(player => player.userId === user?.id);
    return link != null && normalizeInviteStatus(link.status) === "Accepted";
  };
  const active = sessions.filter(s => s.status === "Active" && mine(s)).sort((a, b) => time(b.startDate) - time(a.startDate))[0];
  // Invitations to answer, the nearest deadline (or start) first.
  const invites = sessions.filter(s => {
    if (s.status === "Cancelled" || s.status === "Closed" || s.organizerId === user?.id) return false;
    const link = s.players?.find(p => p.userId === user?.id);
    return link != null && normalizeInviteStatus(link.status) === "Pending";
  }).sort((a, b) => (time(a.effectiveDeadline ?? a.scheduledStartDate) || Infinity) - (time(b.effectiveDeadline ?? b.scheduledStartDate) || Infinity));
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const upcoming = sessions.filter(s => s.status === "Upcoming" && mine(s) && (!s.scheduledStartDate || time(s.scheduledStartDate) >= startOfToday))
    .sort((a, b) => (time(a.scheduledStartDate) || Infinity) - (time(b.scheduledStartDate) || Infinity));
  const isNew = recent.items?.length === 0 && !recent.error && sessions.length === 0;
  // While the recent list is still loading, nothing quiet is claimed yet (neither «Tudo em dia» nor «Começa aqui»).
  const highlight: Highlight | null = active ? "active" : invites.length ? "invite" : pendingRatings > 0 ? "ratings" : checkFailed ? "failed" : recent.items === null ? null : isNew ? "start" : "clear";
  const invite = highlight === "invite" ? invites[0] : undefined;

  const hour = new Date().getHours();
  const greeting = t(hour < 12 ? "greetings.morning" : hour < 19 ? "greetings.afternoon" : "greetings.evening");
  const today = new Intl.DateTimeFormat(locale(language), { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const n = (value: number) => new Intl.NumberFormat(locale(language)).format(value);
  const openSession = (id: string) => router.push({ pathname: ROUTES.SESSION_DETAIL, params: { id } } as never);
  const since = (start: string) => new Date(start).toDateString() === new Date().toDateString()
    ? t("now.sinceToday", { time: timeOf(start, language) }) : t("now.since", { date: formatDateTime(start, language) });
  const when = (s: GameSession) => s.scheduledStartDate ? formatDateTime(s.scheduledStartDate, language) : t("upcoming.noDate");
  async function answer(accept: boolean) {
    if (!invite || answering) return;
    setAnswering(true);
    try { await sessionService.respondInvite(invite.id, accept); await fetchSessions(); }
    catch (err: any) { Alert.alert(t("invite.errorTitle"), err?.response?.data?.message ?? t("invite.error")); }
    finally { setAnswering(false); }
  }

  // «Para ti»: what waits besides the highlight, one compact row each.
  const otherInvites = invites.filter(s => s.id !== invite?.id);
  const forYou: ReactElement<{ first?: boolean }>[] = [
    ...otherInvites.slice(0, 2).map(s => <Row key={s.id} inset={68} strongTitle lead={<LeadIcon name="email-outline" tone="pending" />} title={t("todo.invite", { name: s.name })}
      subtitle={[t("todo.from", { name: s.organizerUserName }), when(s)].join(" · ")} onPress={() => openSession(s.id)} />),
    ...(otherInvites.length > 2 ? [<Row key="all-invites" inset={68} title={t("todo.allInvites", { count: invites.length })} tone="link" onPress={() => router.push(ROUTES.SESSIONS as never)} />] : []),
    ...(pendingRatings > 0 && highlight !== "ratings" ? [<Row key="ratings" inset={68} strongTitle lead={<LeadIcon name={icons.journal} tone="pending" />} title={t("todo.ratings", { count: pendingRatings })}
      value={n(pendingRatings)} onPress={() => router.push(ROUTES.PENDING_JOURNAL as never)} />] : []),
    ...(requests > 0 ? [<Row key="requests" inset={68} strongTitle lead={<LeadIcon name="account-plus-outline" tone="pending" />} title={t("todo.requests", { count: requests })}
      subtitle={t("todo.requestsHint")} onPress={() => router.push(ROUTES.FRIEND_REQUESTS as never)} />] : []),
  ];

  return (
    // The tab bar already owns the bottom safe inset.
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <ScreenScroll refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.primary]} tintColor={colors.primary}
        onRefresh={() => { setRefreshing(true); void refresh().finally(() => setRefreshing(false)); }} />}>
        <ScreenHeader mode="root" title={`${greeting}, ${user?.userName?.trim() || t("player")}`} subtitle={capitalize(today)} />

        {highlight === "active" && active && <Hero>
          <View style={styles.head}>
            <View style={styles.pill}><Glyph name="play" size={14} color={colors.onPrimary} /><Text style={styles.pillText}>{t("now.label")}</Text></View>
            {!!active.startDate && <Text style={type.caption}>{since(active.startDate)}</Text>}
          </View>
          <Text style={type.title}>{active.name}</Text>
          <Text style={type.caption}>{[t("now.confirmed", { count: active.players?.filter(p => normalizeInviteStatus(p.status) === "Accepted").length ?? 0 }),
            sessionMatchCount(active) ? t("now.matches", { count: sessionMatchCount(active) }) : null, active.location || null].filter(Boolean).join(" · ")}</Text>
          <View style={[styles.buttons, large && styles.stack]}>
            <Button variant="primary" icon="plus" title={t("now.registerHere")} style={!large && styles.flex}
              onPress={() => router.push({ pathname: "/games/sessions/register", params: { sessionId: active.id } } as never)} />
            <Button title={t("now.open")} accessibilityLabel={t("now.openAccessibility", { name: active.name })} style={styles.white} onPress={() => openSession(active.id)} />
          </View>
        </Hero>}

        {highlight === "invite" && invite && <Hero>
          <TouchableOpacity style={styles.open} onPress={() => openSession(invite.id)} accessibilityRole="button" accessibilityLabel={t("invite.open", { name: invite.name })}>
            <Text style={[type.caption, strong]}>{t("invite.from", { name: invite.organizerUserName })}</Text>
            <Text style={type.title}>{invite.name}</Text>
            <Text style={type.caption}>{[when(invite), invite.location || null, invite.plannedGameName || null].filter(Boolean).join(" · ")}</Text>
          </TouchableOpacity>
          {!!invite.responseDeadline && <View style={styles.badge}><Badge label={t("invite.replyBy", { date: formatDateTime(invite.responseDeadline, language) })} tone="pending" /></View>}
          <View style={[styles.buttons, large && styles.stack]}>
            <Button variant="primary" title={t("invite.going")} style={!large && styles.flex} loading={answering} disabled={answering} onPress={() => answer(true)}
              accessibilityLabel={t("invite.goingTo", { name: invite.name })} />
            <Button title={t("invite.notGoing")} style={styles.white} disabled={answering} onPress={() => answer(false)} accessibilityLabel={t("invite.notGoingTo", { name: invite.name })} />
          </View>
        </Hero>}

        {highlight === "ratings" && <Hero>
          <View style={styles.head}><LeadIcon name={icons.journal} tone="pending" /><Text style={[type.title, styles.flex]}>{t("todo.ratings", { count: pendingRatings })}</Text></View>
          {latestToRate && <Text style={type.caption}>{t("ratings.latest", { game: latestToRate.gameName, date: formatDate(latestToRate.matchDate, language) })}</Text>}
          <Button variant="primary" title={t("ratings.rateNow")} onPress={() => latestToRate?.id
            ? router.push({ pathname: ROUTES.MATCH_JOURNAL, params: { id: latestToRate.id } } as never) : router.push(ROUTES.PENDING_JOURNAL as never)} />
        </Hero>}

        {highlight === "failed" && <LoadFailedRow message={t(checkOffline ? "checkFailed.offline" : "checkFailed.other")} offline={checkOffline} onRetry={() => { void refresh(); }} />}

        {highlight === "clear" && <View style={styles.clear} accessible accessibilityLabel={`${t("clear.title")} ${t("clear.hint")}`}>
          <Glyph name="check" size={18} color={colors.muted} />
          <Text style={[type.body, styles.flex]}><Text style={strong}>{t("clear.title")}</Text> {t("clear.hint")}</Text>
        </View>}

        {highlight === "start" && <Section title={t("start.title")}>
          <List>
            <Row first inset={68} strongTitle lead={<LeadIcon name={icons.add} tone="primary" />} title={t("start.register")} subtitle={t("start.registerHint")} onPress={() => router.push(ROUTES.REGISTER_MATCH as never)} />
            <Row inset={68} lead={<LeadIcon name="account-plus-outline" tone="info" />} title={t("start.friends")} subtitle={t("start.friendsHint")} onPress={() => router.push(ROUTES.FRIEND_SEARCH as never)} />
            <Row inset={68} lead={<LeadIcon name="calendar-plus" tone="info" />} title={t("upcoming.create")} subtitle={t("upcoming.createHint")} onPress={() => router.push(ROUTES.SESSION_CREATE as never)} />
          </List>
        </Section>}

        {forYou.length > 0 && <Section title={t("todo.title")}><List>{forYou.map((row, i) => cloneElement(row, { first: i === 0 }))}</List></Section>}

        {highlight !== "start" && <Section title={t("upcoming.title")}>
          <List>
            {upcoming.slice(0, SHOWN_UPCOMING).map((s, i) => <Row key={s.id} first={i === 0} inset={64} strongTitle title={s.name} lead={<DateToken iso={s.scheduledStartDate} language={language} />}
              subtitle={[s.scheduledStartDate ? timeOf(s.scheduledStartDate, language) : t("upcoming.noDate"), s.location || null,
                t("upcoming.confirmed", { count: s.acceptedGuestCount ?? 0 })].filter(Boolean).join(" · ")} onPress={() => openSession(s.id)} />)}
            {upcoming.length > SHOWN_UPCOMING && <Row title={t("upcoming.allCount", { count: upcoming.length })} tone="link" onPress={() => router.push(ROUTES.SESSIONS as never)} />}
            {upcoming.length === 0 && <Row first title={t("upcoming.create")} subtitle={t("upcoming.createHint")} tone="link" onPress={() => router.push(ROUTES.SESSION_CREATE as never)} />}
          </List>
        </Section>}

        {!!recent.items?.length && <Section title={t("recent.title")}>
          <List>
            {recent.items.map((m, i) => <MatchHistoryRow key={m.id} item={m} first={i === 0} onPress={() => router.push({ pathname: ROUTES.MATCH_DETAILS, params: { id: m.id } } as never)} />)}
            <Row title={t("recent.history", { count: recent.total })} tone="link" onPress={() => router.push({ pathname: ROUTES.PLAY, params: { area: "matches" } } as never)} />
          </List>
        </Section>}
        {recent.error && !recent.items?.length && <List><Row first title={t("lastMatch.loadError")} subtitle={t("lastMatch.retry")} end="none" onPress={() => { void recent.refetch(); }} /></List>}

        {!!yearData?.matches && <List>
          <Row first title={t("year.line", { year: query.start.slice(0, 4), matches: t("year.matchesCount", { count: yearData.matches }), wins: t("year.winsCount", { count: yearData.results.wins }) })}
            value={t("year.statisticsShort")} onPress={() => router.push(ROUTES.STATISTICS as never)} accessibilityHint={t("year.statistics")} />
        </List>}
      </ScreenScroll>
    </SafeAreaView>
  );
}

/** The day of a session at a glance: weekday and day of the month. */
function DateToken({ iso, language }: { iso?: string | null; language: string }) {
  useThemeScheme();
  if (!iso) return <LeadIcon name="calendar-blank-outline" />;
  const date = new Date(iso);
  return <View style={styles.token} accessible={false}>
    <Text style={styles.tokenDay} numberOfLines={1}>{new Intl.DateTimeFormat(locale(language), { weekday: "short" }).format(date).replace(".", "").slice(0, 3).toLocaleUpperCase(locale(language))}</Text>
    <Text style={styles.tokenNumber}>{date.getDate()}</Text>
  </View>;
}

const time = (value?: string | null) => (value ? new Date(value).getTime() || 0 : 0);
const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase() + value.slice(1);
const timeOf = (value: string, language: string) => new Intl.DateTimeFormat(locale(language), { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, minWidth: 0 },
  white: { backgroundColor: colors.card },
  head: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm },
  pill: { flexDirection: "row", alignItems: "center", gap: space.xs, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: space.sm, paddingVertical: 2 },
  pillText: { ...type.micro, color: colors.onPrimary, fontWeight: "600" },
  buttons: { flexDirection: "row", gap: space.sm },
  stack: { flexDirection: "column" },
  badge: { flexDirection: "row" },
  open: { gap: 2, minHeight: 44 },
  clear: { flexDirection: "row", alignItems: "flex-start", gap: space.sm, paddingVertical: space.sm },
  token: { width: 44, alignItems: "center" },
  tokenDay: { ...type.micro, color: colors.primaryText, fontWeight: "700" },
  tokenNumber: { ...type.head, fontVariant: ["tabular-nums"] },
}));
