/**
 * Phase 4 — what the BGG community says on the game page, from data the API already keeps (same /thing request):
 * - «Número de jogadores»: the box range, «Melhor com» and «Recomendado com» (October rules, computed by the API) and a
 *   sheet with the raw votes per count. Without enough votes it says so; it never invents a recommendation.
 * - «No BGG»: categories, mechanics, designers and publishers with their original English names (translation is
 *   suspended). Long lists show the first ones and «Ver todas».
 * A game not read from BGG since these data exist shows neither block (nothing to say yet).
 */
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import Sheet from "@/src/ui/Sheet";
import { Card, Section } from "@/src/ui/components";
import { colors, space, strong, touch, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { Game } from "../types/Game";
import { formatCounts, hasPlayerVotes, MIN_POLL_VOTES } from "@/src/features/library/utils/playerFit";

type Votes = NonNullable<Game["playerVotes"]>;

export function GamePlayerCommunity({ game }: { game: Game }) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const [open, setOpen] = useState(false);
  if (game.playerPollVotes == null) return null;
  const votes = game.playerVotes ?? [];
  const box = game.minPlayers || game.maxPlayers
    ? (game.minPlayers && game.maxPlayers && game.minPlayers !== game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers}` : String(game.minPlayers || game.maxPlayers)) : null;
  const known = hasPlayerVotes(game);
  const best = formatCounts(game.bestPlayers), recommended = formatCounts(game.recommendedPlayers);
  return <Section title={t("details.community.title")}>
    <Card padded>
      <View style={styles.lines}>
        {!!box && <Line label={t("details.community.box")} value={box} />}
        {known && !!best && <Line label={t("details.community.best")} value={best} strongValue />}
        {known && !!recommended && <Line label={t("details.community.recommended")} value={recommended} />}
        {!known && <Text style={type.body}>{t("details.community.notEnough")}</Text>}
        <Text style={type.caption}>{t("details.community.votes", { count: game.playerPollVotes })}</Text>
      </View>
      {votes.length > 0 && <TouchableOpacity style={styles.link} onPress={() => setOpen(true)} accessibilityRole="button">
        <Text style={[type.body, strong, { color: colors.primary }]}>{t("details.community.seeVotes")}</Text>
      </TouchableOpacity>}
    </Card>
    <Sheet visible={open} title={t("details.community.votesTitle")} onClose={() => setOpen(false)} closeLabel={t("details.community.close")}>
      <VoteTable votes={votes} />
      <Text style={[type.caption, styles.rules]}>{t("details.community.rules", { min: MIN_POLL_VOTES })}</Text>
    </Sheet>
  </Section>;
}

function Line({ label, value, strongValue }: { label: string; value: string; strongValue?: boolean }) {
  useThemeScheme();
  return <View style={styles.line} accessible accessibilityLabel={`${label}: ${value}`}>
    <Text style={[type.body, styles.flex]}>{label}</Text>
    <Text style={[type.body, strong, strongValue && { color: colors.primaryText }]}>{value}</Text>
  </View>;
}

/** One row per count: a bar split into Best / Recommended / Not recommended, with the numbers. */
export function VoteTable({ votes }: { votes: Votes }) {
  useThemeScheme();
  const { t } = useTranslation("games");
  return <View style={styles.table}>
    <View style={styles.legend}>
      <Key color={colors.primary} label={t("details.community.answerBest")} />
      <Key color={colors.info} label={t("details.community.answerRecommended")} />
      <Key color={colors.track} label={t("details.community.answerNot")} />
    </View>
    {votes.map(v => {
      const total = v.best + v.recommended + v.notRecommended;
      const part = (n: number) => (total ? `${(n / total) * 100}%` : "0%") as `${number}%`;
      const label = t("details.community.players", { n: v.players });
      return <View key={v.players} style={styles.voteRow} accessible
        accessibilityLabel={t("details.community.rowA11y", { players: label, best: v.best, recommended: v.recommended, not: v.notRecommended })}>
        <Text style={[type.body, strong, styles.count]}>{v.players}</Text>
        <View style={styles.flex}>
          <View style={styles.bar}>
            <View style={{ width: part(v.best), backgroundColor: colors.primary }} />
            <View style={{ width: part(v.recommended), backgroundColor: colors.info }} />
            <View style={{ width: part(v.notRecommended), backgroundColor: colors.track }} />
          </View>
          <Text style={type.micro}>{`${v.best} · ${v.recommended} · ${v.notRecommended}`}{total < MIN_POLL_VOTES ? ` · ${t("details.community.few")}` : ""}</Text>
        </View>
      </View>;
    })}
  </View>;
}

function Key({ color, label }: { color: string; label: string }) {
  useThemeScheme();
  return <View style={styles.key}><View style={[styles.swatch, { backgroundColor: color }]} /><Text style={type.micro}>{label}</Text></View>;
}

const SHOWN = 6;

/** Categories, mechanics, designers and publishers, as BGG names them. */
export function GameBggTerms({ game }: { game: Game }) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const groups = ([
    ["categories", game.categories], ["mechanics", game.mechanics], ["designers", game.designers], ["publishers", game.publishers],
  ] as const).filter(([, names]) => !!names?.length) as [string, string[]][];
  if (game.playerPollVotes == null || !groups.length) return null;
  return <Section title={t("details.terms.title")} note={t("details.terms.note")}>
    <Card padded>
      <View style={styles.groups}>{groups.map(([key, names]) => <TermGroup key={key} title={t(`details.terms.${key}`)} names={names} />)}</View>
    </Card>
  </Section>;
}

function TermGroup({ title, names }: { title: string; names: string[] }) {
  useThemeScheme();
  const { t } = useTranslation("games");
  const [all, setAll] = useState(false);
  const shown = all ? names : names.slice(0, SHOWN);
  return <View style={styles.group}>
    <Text style={[type.caption, strong]} accessibilityRole="header">{title}</Text>
    <Text style={type.body}>{shown.join(" · ")}</Text>
    {names.length > SHOWN && <TouchableOpacity style={styles.more} onPress={() => setAll(!all)} accessibilityRole="button">
      <Text style={[type.caption, strong, { color: colors.primary }]}>{all ? t("details.terms.fewer") : t("details.terms.all", { count: names.length })}</Text>
    </TouchableOpacity>}
  </View>;
}

const styles = themedStyles(() => ({
  lines: { gap: space.sm },
  line: { flexDirection: "row", alignItems: "baseline", gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  link: { minHeight: touch, justifyContent: "center", marginTop: space.xs },
  rules: { marginTop: space.lg, marginBottom: space.md },
  table: { gap: space.md },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: colors.hair },
  voteRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  count: { width: 32, textAlign: "right", fontVariant: ["tabular-nums"] },
  bar: { flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: colors.hair, marginBottom: 2 },
  groups: { gap: space.lg },
  group: { gap: 2, alignItems: "flex-start" },
  more: { minHeight: touch, justifyContent: "center" },
}));
