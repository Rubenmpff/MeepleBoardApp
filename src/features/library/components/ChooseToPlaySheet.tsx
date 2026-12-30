/**
 * Phase 6 — «Escolher um jogo» (evolution of C2). Requirements («Tem de ser») apart from preferences («De
 * preferência»), each with «Indiferente» or «Sem limite»; three suggestions in order, each with a short reason, and
 * «Outras 3»; when nothing meets the requirements, the changes that would help, with how many games each gives. The
 * criteria never change on their own. Fixed rules (utils/recommend.ts), no AI and no draw.
 *
 * Narrow screens go from the criteria to the suggestions; wide ones (tablet) show both side by side, the list
 * following every change.
 */
import { useMemo, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import Sheet from "@/src/ui/Sheet";
import GameCover from "@/src/ui/GameCover";
import { OptionGroup } from "@/src/ui/Filters";
import { Button, Note } from "@/src/ui/components";
import { colors, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { CollectionEntry, termOptions, WEIGHT_BANDS, WeightBand } from "../utils/collectionHelpers";
import { PLAYER_LEVELS, PlayerLevel } from "../utils/playerFit";
import { PlayerLevelNote, TermOptions } from "./TermOptions";
import {
  Adjustment, adjustments, applyAdjustment, choosablePool, ChooseCriteria, countMatching, EMPTY_CRITERIA, hasCriteria, HistoryPreference, ModePreference,
  PAGE_SIZE, pageOf, PLAYER_CHOICES, PlayersChoice, ReasonPart, recommend, Suggestion, TIME_CHOICES,
} from "../utils/recommend";

type T = (key: string, o?: Record<string, unknown>) => string;
type Props = {
  visible: boolean;
  entries: CollectionEntry[];
  criteria: ChooseCriteria;
  onChangeCriteria: (criteria: ChooseCriteria) => void;
  onOpen: (entry: CollectionEntry) => void;
  onClose: () => void;
};

/** Wide enough for criteria and suggestions side by side. */
export const WIDE_CHOOSER = 900;
const ANY = "any" as const;

export function ChooseToPlaySheet({ visible, entries, criteria, onChangeCriteria, onOpen, onClose }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_CHOOSER;
  const [step, setStep] = useState<"criteria" | "results">("criteria");
  const [page, setPage] = useState(0);
  const result = useMemo(() => recommend(entries, criteria), [entries, criteria]);
  const fixes = useMemo(() => (result.suggestions.length ? [] : adjustments(entries, criteria)), [entries, criteria, result.suggestions.length]);
  const shown = pageOf(result.suggestions, page);
  const showResults = wide || step === "results";
  const change = (next: ChooseCriteria) => { setPage(0); onChangeCriteria(next); };
  const close = () => { setStep("criteria"); setPage(0); onClose(); };
  // Phase 3: only the categories and mechanics your games already have, the most frequent first.
  const pool = useMemo(() => choosablePool(entries), [entries]);
  const categories = useMemo(() => termOptions(pool, "categories"), [pool]);
  const mechanics = useMemo(() => termOptions(pool, "mechanics"), [pool]);

  const criteriaView = <View style={styles.column}>
    <Group tone="must" title={t("choose.mustTitle")} hint={t("choose.mustHint")}>
      <OptionGroup<PlayersChoice | typeof ANY> title={t("choose.players")}
        options={[{ key: ANY, label: t("choose.any") }, ...PLAYER_CHOICES.map(n => ({ key: n, label: n === 6 ? "6+" : String(n) }))]}
        selected={[criteria.players ?? ANY]} onChange={next => change({ ...criteria, players: next[0] === ANY ? undefined : next[0], playersLevel: next[0] === ANY ? undefined : criteria.playersLevel })} />
      {criteria.players != null && <>
        <OptionGroup<PlayerLevel> title={t("ui.playerLevel")} options={PLAYER_LEVELS.map(l => ({ key: l, label: t(`ui.playerLevel_${l}`) }))}
          selected={[criteria.playersLevel ?? "box"]} onChange={next => change({ ...criteria, playersLevel: next[0] === "recommended" || next[0] === "best" ? next[0] : undefined })} />
        {!!criteria.playersLevel && <PlayerLevelNote />}
      </>}
      <OptionGroup<number | typeof ANY> title={t("choose.time")}
        options={[{ key: ANY, label: t("choose.noLimit") }, ...TIME_CHOICES.map(m => ({ key: m, label: timeLabel(m, t) }))]}
        selected={[criteria.maxMinutes ?? ANY]} onChange={next => change({ ...criteria, maxMinutes: next[0] === ANY ? undefined : next[0] })} />
    </Group>
    <Group tone="prefer" title={t("choose.preferTitle")} hint={t("choose.preferHint")}>
      <OptionGroup<ModePreference | typeof ANY> title={t("choose.mode")}
        options={[{ key: ANY, label: t("choose.any") }, { key: "competitive", label: t("choose.competitive") }, { key: "cooperative", label: t("ui.cooperative") }]}
        selected={[criteria.mode ?? ANY]} onChange={next => change({ ...criteria, mode: next[0] === ANY ? undefined : next[0] })} />
      <OptionGroup<WeightBand | typeof ANY> title={t("choose.weight")}
        options={[{ key: ANY, label: t("choose.any") }, ...WEIGHT_BANDS.map(w => ({ key: w, label: t(`ui.weight_${w}`) }))]}
        selected={[criteria.weight ?? ANY]} onChange={next => change({ ...criteria, weight: next[0] === ANY ? undefined : next[0] })} />
      <OptionGroup<HistoryPreference | typeof ANY> title={t("choose.history")}
        options={[{ key: ANY, label: t("choose.any") }, { key: "stale", label: t("choose.stale") }, { key: "never", label: t("choose.never") }]}
        selected={[criteria.history ?? ANY]} onChange={next => change({ ...criteria, history: next[0] === ANY ? undefined : next[0] })} />
      <TermOptions title={t("ui.categories")} options={categories} selected={criteria.categories ?? []}
        onChange={next => change({ ...criteria, categories: next.length ? next : undefined })} />
      <TermOptions title={t("ui.mechanics")} options={mechanics} selected={criteria.mechanics ?? []}
        onChange={next => change({ ...criteria, mechanics: next.length ? next : undefined })} />
    </Group>
  </View>;

  const resultsView = <View style={[styles.column, wide && styles.results]} accessibilityLiveRegion="polite">
    {result.suggestions.length > 0 ? <>
      <Text style={type.caption}>{t("choose.serving", { count: result.suggestions.length })}</Text>
      {shown.map((s, i) => <SuggestionRow key={s.entry.gameId} rank={pageStart(page, result.suggestions.length) + i + 1} suggestion={s} first={i === 0 && page === 0} t={t} onPress={() => onOpen(s.entry)} />)}
      {result.unknown > 0 && <Note>{t("choose.unknown", { count: result.unknown })}</Note>}
      {result.byBox > 0 && <Note>{t("ui.judgedByBox", { count: result.byBox })}</Note>}
      <Text style={styles.small}>{t("choose.how")}</Text>
    </> : <NothingFits pool={result.pool} unknown={result.unknown} fixes={fixes} t={t} onApply={a => change(applyAdjustment(criteria, a))} />}
  </View>;

  const more = result.suggestions.length > shown.length;
  const top = shown[0]?.entry;
  const footer = showResults
    ? (result.suggestions.length > 0 && <View style={styles.actions}>
      {more && <View style={styles.flex}><Button title={t("choose.more")} icon="refresh" onPress={() => setPage(p => p + 1)} /></View>}
      {top && <View style={styles.flex}><Button variant="primary" title={t("choose.open", { name: top.gameName })} onPress={() => onOpen(top)} /></View>}
    </View>)
    : <Button variant="primary" title={t("choose.see", { count: countMatching(entries, criteria) })} onPress={() => setStep("results")} />;

  return <Sheet visible={visible} title={t(showResults && !wide ? "choose.resultsTitle" : "choose.title")} onClose={close} closeLabel={t("ui.close")}
    left={!wide && step === "results" ? { label: t("choose.criteria"), onPress: () => setStep("criteria"), back: true } : { label: t("ui.close"), onPress: close }}
    right={(wide || step === "criteria") && hasCriteria(criteria) ? { label: t("choose.clear"), onPress: () => change(EMPTY_CRITERIA) } : undefined}
    footer={footer || undefined}>
    {wide ? <View style={styles.row}>{criteriaView}{resultsView}</View> : showResults ? resultsView : criteriaView}
  </Sheet>;
}

const pageStart = (page: number, total: number) => {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (((page % pages) + pages) % pages) * PAGE_SIZE;
};

function Group({ tone, title, hint, children }: { tone: "must" | "prefer"; title: string; hint: string; children: React.ReactNode }) {
  useThemeScheme();
  return <View style={styles.group}>
    <View style={styles.groupHead}>
      <Text style={[styles.eyebrow, { color: tone === "must" ? colors.primaryText : colors.info }]} accessibilityRole="header">{title}</Text>
      <Text style={type.caption}>{hint}</Text>
    </View>
    {children}
  </View>;
}

function SuggestionRow({ rank, suggestion, first, t, onPress }: { rank: number; suggestion: Suggestion; first: boolean; t: T; onPress: () => void }) {
  useThemeScheme();
  const reason = reasonText(suggestion.reason, t);
  return <Pressable style={({ pressed }) => [styles.suggestion, first && styles.suggestionFirst, pressed && styles.pressed]} onPress={onPress}
    accessibilityRole="button" accessibilityLabel={`${rank}. ${suggestion.entry.gameName}. ${reason}`} accessibilityHint={t("ui.viewPage")}>
    <Text style={[styles.rank, first && styles.rankFirst]}>{rank}</Text>
    <GameCover uri={suggestion.entry.gameImageUrl} size={56} />
    <View style={styles.flex}>
      <Text style={[type.body, strong]} numberOfLines={2}>{suggestion.entry.gameName}</Text>
      <Text style={type.caption}>{reason}</Text>
    </View>
  </Pressable>;
}

function NothingFits({ pool, unknown, fixes, t, onApply }: { pool: number; unknown: number; fixes: Adjustment[]; t: T; onApply: (a: Adjustment) => void }) {
  useThemeScheme();
  return <View style={styles.column}>
    <View style={styles.nothing}>
      <Text style={type.title}>{t(pool ? "choose.nothingTitle" : "choose.emptyTitle")}</Text>
      <Text style={type.body}>{pool ? t(fixes.length ? "choose.nothingFixes" : "choose.nothingNoFix") : t("choose.emptyHint")}</Text>
    </View>
    {fixes.map(a => <Pressable key={a.kind + ("value" in a ? a.value : "")} style={({ pressed }) => [styles.fix, pressed && styles.pressed]} onPress={() => onApply(a)}
      accessibilityRole="button" accessibilityLabel={`${adjustmentLabel(a, t)}. ${t("choose.fixCount", { count: a.count })}`}>
      <Text style={[type.body, strong, styles.flex]}>{adjustmentLabel(a, t)}</Text>
      <Text style={[type.body, strong, { color: colors.primaryText }]}>{t("choose.fixCount", { count: a.count })}</Text>
    </Pressable>)}
    {unknown > 0 && <Note>{t("choose.unknown", { count: unknown })}</Note>}
    {fixes.length > 0 && <Text style={styles.small}>{t("choose.nothingChanges")}</Text>}
  </View>;
}

export function timeLabel(minutes: number, t: T): string {
  return minutes < 60 ? t("choose.upToMinutes", { count: minutes }) : t("choose.upToHours", { count: minutes / 60 });
}

export function adjustmentLabel(a: Adjustment, t: T): string {
  switch (a.kind) {
    case "time": return t("choose.fixTime", { time: timeLabel(a.value, t).toLocaleLowerCase() });
    case "anyTime": return t("choose.fixAnyTime");
    case "players": return t("choose.fixPlayers", { count: a.value, label: a.value === 6 ? "6+" : String(a.value) });
    case "anyPlayers": return t("choose.fixAnyPlayers");
    case "level": return t(`choose.fixLevel_${a.value}`);
  }
}

/** «Para 2–5 · 20 min · cooperativo · não jogas há 3 meses»: what met the criteria, and what a preference missed. */
export function reasonText(parts: ReasonPart[], t: T): string {
  const out: string[] = [];
  for (const p of parts) {
    if (p.kind === "players") {
      const min = p.min ?? p.max, max = p.max ?? p.min;
      out.push(t("choose.forPlayers", { range: min === max ? String(min) : `${min}–${max}` }));
    } else if (p.kind === "minutes") out.push(t("choose.minutes", { count: p.value }));
    else if (p.kind === "mode") out.push(t(p.met ? `choose.is_${p.value}` : `choose.not_${p.value}`));
    else if (p.kind === "weight") out.push(p.value ? t(p.met ? "choose.weightIs" : "choose.weightOther", { weight: t(`ui.weight_${p.value}`).toLocaleLowerCase() }) : t("choose.weightUnknown"));
    else if (p.kind === "community") out.push(t(`choose.community_${p.verdict}`, { n: p.players === 6 ? "6+" : p.players, count: p.votes }));
    else if (p.kind === "terms") out.push(p.names.join(", "));
    else if (p.kind === "byBox") out.push(t("choose.byBox"));
    else if (p.kind === "history") out.push(p.timesPlayed === 0 ? t("choose.neverPlayed") : p.days == null ? t("choose.playedTimes", { count: p.timesPlayed }) : sinceText(p.days, t));
  }
  return out.join(" · ");
}

function sinceText(days: number, t: T): string {
  if (days < 1) return t("choose.playedToday");
  if (days < 14) return t("choose.playedDays", { count: days });
  if (days < 60) return t("choose.playedWeeks", { count: Math.floor(days / 7) });
  if (days < 365) return t("choose.playedMonths", { count: Math.floor(days / 30) });
  return t("choose.playedYears", { count: Math.floor(days / 365) });
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", gap: space.xl, alignItems: "flex-start" },
  column: { flex: 1, minWidth: 0, gap: space.md },
  results: { flex: 1.1 },
  group: { gap: space.md, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hair, padding: space.lg },
  groupHead: { gap: 2 },
  eyebrow: { ...type.micro, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
  suggestion: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hair },
  suggestionFirst: { borderColor: colors.primary },
  rank: { ...type.title, width: 22, textAlign: "center", color: colors.chevron },
  rankFirst: { color: colors.primary },
  pressed: { opacity: 0.7 },
  flex: { flex: 1, minWidth: 0 },
  actions: { flexDirection: "row", gap: space.md },
  nothing: { gap: space.xs, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hair, padding: space.lg },
  fix: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, paddingHorizontal: space.lg, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hair },
  small: { ...type.micro, color: colors.muted },
}));
