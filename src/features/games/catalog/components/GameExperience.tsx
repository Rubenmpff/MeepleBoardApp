/**
 * «A tua experiência» on the game page (direction C, D4): your matches and wins with the way to all of them (the match
 * history filtered by this game), your journal (your average and what is still to rate), the latest matches, and
 * «Neste jogo» (Companhia, rankings of players, campaigns). Wins count explicit results only, as «Quem ganha» does;
 * your rating stays the average of the ratings you gave your matches. Nothing here changes how anything is calculated.
 */
import { View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import ScreenState from "@/src/ui/ScreenState";
import { Badge, Button, Glyph, LeadIcon, List, Note, Row, Section, icons } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDuration, formatRating } from "@/src/ui/format";
import { matchResultText } from "../../sessions/utils/matchResultKey";
import { MatchDto } from "../../matches/types/MatchForm";
import { Campaign } from "../../campaigns/types/Campaign";

export type JournalTarget = { id: string; date: string; pending: boolean };
const PREVIEW = 3;
const CAMPAIGNS = 3;

type Props = {
  gameName: string;
  language: string;
  userId?: string;
  matches: MatchDto[];
  historyLoading: boolean;
  historyError: boolean;
  onRetryHistory: () => void;
  userRating: number | null;
  campaigns: Campaign[];
  campaignsLoading: boolean;
  campaignsError: boolean;
  onRetryCampaigns: () => void;
  allCampaigns: boolean;
  onToggleCampaigns: () => void;
  onOpenMatch: (id: string) => void;
  onOpenJournal: (id: string) => void;
  onOpenCampaign: (id: string) => void;
  onNewCampaign: () => void;
  /** All your matches of this game: the match history filtered by it (D4). */
  onOpenHistory?: () => void;
  /** Companhia for this game since your first match; absent without matches. */
  company?: { limited: boolean; onOpen: () => void };
  /** Rankings of players for this game, when available. */
  onOpenRankings?: () => void;
};

/** The match to rate next (most recent with an open journal and no rating), or the latest to review. */
export function journalTarget(matches: MatchDto[]): JournalTarget | null {
  const toRate = matches.find(m => m.id && m.personalRating == null && m.journalStatus !== "Closed");
  const latest = matches.find(m => m.id);
  return toRate ? { id: toRate.id!, date: toRate.matchDate, pending: true } : latest ? { id: latest.id!, date: latest.matchDate, pending: false } : null;
}

/** Your outcome in a match: a win only when the result was stated explicitly (older records are not counted), and your place when known. */
export function myResult(match: MatchDto, userId?: string): { win: boolean; place?: number } {
  const me = match.players?.find(p => p.userId === userId);
  const win = match.result != null && !!me && me.outcome === "Win";
  return { win, place: me?.rankPosition && me.rankPosition > 0 ? me.rankPosition : undefined };
}

export default function GameExperience(p: Props) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const tm = (key: string, options?: Record<string, unknown>) => t(`matches:${key}`, options);
  const { matches, language } = p;
  const journal = journalTarget(matches);
  const rated = matches.filter(m => m.personalRating != null).length;
  const pending = matches.filter(m => m.id && m.personalRating == null && m.journalStatus !== "Closed").length;
  const wins = matches.filter(m => myResult(m, p.userId).win).length;
  const campaigns = p.allCampaigns ? p.campaigns : p.campaigns.slice(0, CAMPAIGNS);

  const campaignRows = (first: boolean) => <>
    {p.campaignsLoading || p.campaignsError ? <ScreenState loading={p.campaignsLoading} error={p.campaignsError} message={t(p.campaignsLoading ? "ui.loadingCampaigns" : "ui.loadError")}
      onRetry={p.campaignsError ? p.onRetryCampaigns : undefined} retryLabel={t("ui.retry")} />
      : campaigns.map((c, i) => <Row key={c.id} first={first && i === 0} inset={68} lead={<LeadIcon name="hexagon-outline" tone="info" />} strongTitle title={c.name} accessibilityLabel={c.name}
        subtitle={[c.status === "Active" ? t("details.campaignStatus.active") : c.status === "Completed" ? t("details.campaignStatus.completed") : t("details.campaignStatus.abandoned"),
          t("details.members", { count: c.memberCount }), t("details.matches", { count: c.matchCount }),
          c.averagePersonalRating ? `★ ${formatRating(c.averagePersonalRating, language)}` : null].filter(Boolean).join(" · ")}
        onPress={() => p.onOpenCampaign(c.id)} />)}
    {p.campaigns.length > CAMPAIGNS && <Row title={t(p.allCampaigns ? "details.showFewer" : "details.showAllCampaigns", { count: p.campaigns.length })} tone="link"
      end={p.allCampaigns ? "collapse" : "expand"} onPress={p.onToggleCampaigns} />}
    <Row first={first && !campaigns.length && !p.campaignsLoading && !p.campaignsError} inset={68} lead={<LeadIcon name={icons.add} tone="primary" />} title={t("details.newCampaign")} tone="link" end="none" onPress={p.onNewCampaign} />
  </>;

  if (p.historyLoading || p.historyError) return <Section title={t("details.experience.title")}>
    <ScreenState loading={p.historyLoading} error={p.historyError} message={t(p.historyLoading ? "ui.loadingHistory" : "ui.loadError")}
      onRetry={p.historyError ? p.onRetryHistory : undefined} retryLabel={t("ui.retry")} />
  </Section>;

  const inThisGame = <Section title={t("details.inThisGame")}>
    <List>
      {p.company && <Row first inset={68} lead={<LeadIcon name={icons.players} tone="info" />} title={t("details.experience.company")} strongTitle
        subtitle={t(p.company.limited ? "details.experience.companyLimited" : "details.experience.companyHint", { name: p.gameName })} onPress={p.company.onOpen} />}
      {p.onOpenRankings && <Row first={!p.company} inset={68} lead={<LeadIcon name={icons.rankings} tone="info" />} title={t("friendRankings:entry")} strongTitle onPress={p.onOpenRankings} />}
      {campaignRows(!p.company && !p.onOpenRankings)}
    </List>
  </Section>;

  if (!matches.length) return <>
    <Section title={t("details.experience.title")}><Note>{t("details.experience.empty")}</Note></Section>
    {inThisGame}
  </>;

  const last = matches[0]?.matchDate;
  return <>
    <Section title={t("details.experience.title")}>
      <List>
        <Row first inset={68} lead={<LeadIcon name={icons.wins} tone="primary" />} strongTitle
          title={[t("details.experience.matchesCount", { count: matches.length }), t("details.experience.winsCount", { count: wins })].join(" · ")}
          subtitle={last ? t("details.experience.lastOn", { date: formatDate(last, language) }) : undefined}
          onPress={p.onOpenHistory} accessibilityHint={t("details.experience.openHistory")} />
        {journal && <Row inset={68} lead={<LeadIcon name={icons.journal} tone={pending ? "pending" : "info"} />} strongTitle title={t("details.experience.journal")}
          subtitle={p.userRating != null ? t("details.experience.average", { value: formatRating(p.userRating, language), count: rated }) : t("details.ratings.personalNone")}
          detail={pending > 0 ? <View style={styles.badge}><Badge label={t("details.experience.toRate", { count: pending })} tone="pending" /></View> : undefined}
          accessibilityLabel={t(journal.pending ? "details.ratings.rateMatch" : "details.ratings.reviewJournal", { date: formatDate(journal.date, language) })}
          onPress={() => p.onOpenJournal(journal.id)} />}
      </List>
    </Section>

    <View style={styles.latest}>
      <View style={styles.head}>
        <Text style={[type.head, styles.flex]} accessibilityRole="header">{t("details.experience.latest")}</Text>
        {matches.length > PREVIEW && p.onOpenHistory && <Button size="sm" variant="plain" title={t("details.experience.seeAll", { count: matches.length })} onPress={p.onOpenHistory} />}
      </View>
      <List>
        {matches.slice(0, PREVIEW).map((m, i) => {
          const mine = myResult(m, p.userId);
          const result = matchResultText(m, tm);
          const sub = [formatDate(m.matchDate, language), m.players?.length ? t("details.experience.players", { count: m.players.length }) : null,
            m.durationInMinutes ? formatDuration(m.durationInMinutes, language) : null,
            m.personalRating != null ? `★ ${formatRating(m.personalRating, language)}` : t("details.experience.notRated")].filter(Boolean).join(" · ");
          return <Row key={m.id ?? i} first={i === 0} inset={60} title={result} subtitle={sub} accessibilityLabel={`${formatDate(m.matchDate, language)}. ${result}`}
            lead={<View style={[styles.token, mine.win && styles.tokenWin]}>
              {mine.place && !mine.win ? <Text style={styles.place}>{t("details.experience.place", { place: mine.place })}</Text>
                : <Glyph name={mine.win ? icons.winner : icons.match} size={18} color={mine.win ? colors.pendingIcon : colors.icon} />}
            </View>}
            onPress={m.id ? () => p.onOpenMatch(m.id) : undefined} />;
        })}
      </List>
    </View>

    {inThisGame}
  </>;
}

const styles = themedStyles(() => ({
  flex: { flex: 1, minWidth: 0 },
  latest: { gap: space.sm },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  badge: { flexDirection: "row", marginTop: 4 },
  token: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.track },
  tokenWin: { backgroundColor: colors.pendingSoft },
  place: { fontSize: 12, fontWeight: "700", color: colors.muted },
}));
