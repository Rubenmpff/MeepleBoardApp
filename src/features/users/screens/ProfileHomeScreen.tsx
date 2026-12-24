import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "@/src/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import { ROUTES } from "@/src/constants/routes";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenScroll from "@/src/ui/Screen";
import { Avatar, Button, Hero, IconButton, Row, Section, List, LeadIcon } from "@/src/ui/components";
import { colors, personTints, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import useStatistics from "@/src/features/statistics/hooks/useStatistics";
import { localISO, periodQuery } from "@/src/features/statistics/utils/period";
import { useFriends } from "@/src/features/friends/hooks/useFriends";
import { getIncomingRequests } from "@/src/features/friends/services/friendshipService";
import { useReloadOnReturn } from "@/src/hooks/useReloadOnReturn";
import { usePendingJournal } from "@/src/features/games/matches/hooks/usePendingJournal";
import resourceService from "@/src/features/games/resources/services/resourceService";

// Perfil: who I am, my year, my friends (with requests) and my account (settings, pending ratings, about and credits).
export default function ProfileHomeScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("navigation");
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const [query] = useState(() => periodQuery("year", localISO(new Date()), Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"));
  const year = useStatistics(query);
  const { friends, error: friendsError, offline: friendsOffline, stale: friendsStale, refetch } = useFriends();
  const { count: pendingRatings, refetch: refetchRatings } = usePendingJournal();
  // E8-02: «O teu ano à mesa» and the ratings to do change with matches registered elsewhere; reloaded on return only then.
  useReloadOnReturn("play", () => { year.refetch(); void refetchRatings(); });
  // The last numbers stay while they reload (or if the reload fails), as on Início.
  const lastYear = useRef(year.data);
  if (year.data) lastYear.current = year.data;
  const yearData = year.data ?? lastYear.current;
  const [requests, setRequests] = useState<number | null>(null);
  const loadRequests = useCallback(() => { getIncomingRequests().then(list => setRequests(list.length)).catch(() => setRequests(null)); }, []);
  useEffect(loadRequests, [loadRequests]);
  // Administrators (the role that already manages resources) also moderate reported experience comments.
  const [canModerate, setCanModerate] = useState(false);
  useEffect(() => { Promise.resolve(resourceService.canManage?.()).then(v => setCanModerate(!!v)).catch(() => setCanModerate(false)); }, []);
  useFocusEffect(useCallback(() => { loadRequests(); }, [loadRequests]));
  const n = (v: number) => new Intl.NumberFormat(i18n.language).format(v);
  const top = [...friends].sort((a, b) => b.sharedMatchesCount - a.sharedMatchesCount).slice(0, 3);
  const tint = personTints(friends.map(f => f.id), user?.id);
  const name = user?.userName ?? "";
  return <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
    <ScreenScroll>
      <View>
        <ScreenHeader mode="root" title={t("me.title")} />
        <View style={styles.identity}>
          <Avatar name={name} size={64} tint={tint(user?.id)} />
          <View style={styles.flex}><Text style={type.title}>{name}</Text>{!!user?.email && <Text style={type.caption}>{user.email}</Text>}</View>
          <IconButton icon="pencil-outline" accessibilityLabel={t("me.editProfile")} onPress={() => router.push("/settings/account" as never)} />
        </View>
      </View>

      <Hero>
        <View style={styles.yearHead}><Text style={[type.head, styles.flex]}>{t("me.year")}</Text><Text style={type.caption}>{t("me.yearToDate", { year: query.start.slice(0, 4) })}</Text></View>
        <View style={styles.numbers}>
          {[[yearData?.matches, "matches"], [yearData?.distinctGames, "games"], [yearData?.results.wins, "wins"]].map(([value, label]) =>
            <View key={label as string} style={styles.flex}><Text style={type.display}>{value == null ? "—" : n(value as number)}</Text><Text style={type.caption}>{t(`me.${label}`)}</Text></View>)}
        </View>
        <Button title={t("me.viewStatistics")} icon="chart-bar" style={styles.white} onPress={() => router.push(ROUTES.STATISTICS as never)} />
      </Hero>

      <Section title={t("me.friends")} note={friendsError && !friendsStale ? undefined : t("me.friendsCount", { count: friends.length })}>
        <List>
          {!!requests && <Row first inset={68} strongTitle title={t("me.requests", { count: requests })} subtitle={t("me.requestsHint")}
            lead={<LeadIcon name="account-plus-outline" tone="pending" />} onPress={() => router.push(ROUTES.FRIEND_REQUESTS as never)} />}
          {top.map((f, i) => <Row key={f.id} first={!requests && i === 0} inset={68} strongTitle title={f.userName} subtitle={t("me.sharedMatches", { count: f.sharedMatchesCount })}
            lead={<Avatar name={f.userName} tint={tint(f.id)} />} onPress={() => router.push({ pathname: ROUTES.USER_PROFILE, params: { id: f.id } } as never)} />)}
          {friends.length === 0 && !friendsError && <Text style={[type.body, styles.message]}>{t("me.noFriends")}</Text>}
          {!!friendsError && <Row first title={friendsStale ? t(friendsOffline ? "common:stale.offline" : "common:stale.failed") : t("me.loadError")} subtitle={t("me.retry")} end="none" onPress={() => refetch(true)} />}
          <Row first={!requests && top.length === 0 && !friendsError && friends.length > 0} title={t("me.allFriends")} tone="link" onPress={() => router.push(ROUTES.FRIENDS as never)} />
        </List>
      </Section>

      <Section title={t("me.account")}>
        <List>
          <Row first inset={68} lead={<LeadIcon name="cog-outline" />} title={t("settings")} subtitle={t("me.settingsHint")} onPress={() => router.push(ROUTES.SETTINGS as never)} />
          <Row inset={68} lead={<LeadIcon name="star-outline" />} title={t("me.pendingJournal")} value={pendingRatings ? n(pendingRatings) : undefined} onPress={() => router.push(ROUTES.PENDING_JOURNAL as never)} />
          {canModerate && <Row inset={68} lead={<LeadIcon name="shield-check-outline" />} title={t("me.moderation")} subtitle={t("me.moderationHint")} onPress={() => router.push(ROUTES.EXPERIENCE_MODERATION as never)} />}
          <Row inset={68} lead={<LeadIcon name="information-outline" />} title={t("me.about")} subtitle={t("me.aboutHint")} onPress={() => router.push(ROUTES.ABOUT as never)} />
        </List>
      </Section>
    </ScreenScroll>
  </SafeAreaView>;
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, minWidth: 0 },
  identity: { flexDirection: "row", alignItems: "center", gap: space.lg, marginTop: space.sm },
  yearHead: { flexDirection: "row", alignItems: "baseline", gap: space.md },
  numbers: { flexDirection: "row", gap: space.md },
  white: { backgroundColor: colors.card },
  message: { padding: space.lg, color: colors.muted },
}));
