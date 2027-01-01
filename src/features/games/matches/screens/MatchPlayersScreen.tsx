/**
 * «Corrigir jogadores»: whoever registered a match corrects who played and the result together (PUT /matches/{id}/players).
 * The same choices and checks as registering: the people come from the session (its accepted participants), the campaign
 * (its members) or your friends, and the people already in the match stay offered even if they would not be now. You stay
 * in the match. The result is stated again with the corrected players, so winners, ties and scores never point at
 * someone who left. Matches already counted elsewhere follow on the next read.
 */
import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, TouchableOpacity } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/src/ui/Text";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenState from "@/src/ui/ScreenState";
import { Button, Glyph, Note, Section, Segmented } from "@/src/ui/components";
import { colors, space, strong, themedStyles, type, useThemeScheme } from "@/src/ui/theme";
import { RootState } from "@/src/store/store";
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import { useFriends } from "@/src/features/friends/hooks/useFriends";
import sessionService from "@/src/features/games/sessions/services/sessionService";
import campaignService from "@/src/features/games/campaigns/services/campaignService";
import { sessionPlayerGuards } from "@/src/features/games/sessions/types/GameSessionPlayer";
import type { GameMode as UiMode } from "../../catalog/types/GameSuggestion";
import { PlayerState } from "../../../users/types/PlayerState";
import PlayerTokens, { peoplePool, usePersonTints } from "../components/PlayerTokens";
import ResultChoices from "../components/ResultChoices";
import MatchResultFields from "../components/MatchResultFields";
import matchService from "../services/matchService";
import { MatchDto } from "../types/MatchForm";
import { apiMode, CompetitiveResult, draftResult, participantsProblem, resultProblem, SoloResult, TeamResult } from "../utils/matchDraft";
import { hasCompleteScores } from "../utils/registrationScores";

const PROBLEM_TEXT = { twoPlayers: "form.twoPlayers", sessionNoSolo: "form.sessionNoSolo", selectWinner: "validation.selectWinner",
  twoDrawPlayers: "outcomes.twoDrawPlayers", sharedRequired: "result.sharedRequired" } as const;

type Draft = { mode: UiMode; players: PlayerState[]; competitiveResult: CompetitiveResult; soloResult: SoloResult; teamResult: TeamResult;
  sharedVictoryAllowed: boolean; scoresEnabled: boolean };

/** The match as it is stored, as a draft of the registration's result step. Older matches keep their single winner. */
export function draftOf(match: MatchDto): Draft {
  const mode: UiMode = match.gameMode === "COOPERATIVE" ? "cooperative" : match.gameMode === "SOLO" || (!match.gameMode && match.isSoloGame) ? "solo" : "multiplayer";
  const result = match.result ?? null;
  const selected = new Set(match.resultPlayerIds ?? match.players.filter(p => result && p.outcome === result).map(p => p.userId));
  return {
    mode,
    players: match.players.map(p => ({ id: p.userId, username: p.userName ?? "", score: typeof p.score === "number" ? String(p.score) : "",
      isWinner: mode === "multiplayer" && (result ? (result === "Win" || result === "Draw") && selected.has(p.userId) : match.winnerId === p.userId) })),
    competitiveResult: result === "Draw" || result === "Undefined" ? result : "Win",
    soloResult: result === "Win" ? "player_win" : result === "Loss" ? "game_win" : result === "Draw" ? "draw" : "none",
    teamResult: result === "Win" ? "win" : result === "Loss" ? "loss" : result === "Draw" ? "draw" : null,
    sharedVictoryAllowed: !!match.sharedVictoryAllowed,
    scoresEnabled: match.players.some(p => typeof p.score === "number"),
  };
}

/** The request: everyone in the draft, the result restated, one score each when scores are on. */
export function playersRequest(d: Draft) {
  const { result, resultPlayerIds } = draftResult(d);
  return {
    playerIds: d.players.map(p => p.id), gameMode: apiMode(d.mode), result, resultPlayerIds,
    sharedVictoryAllowed: d.mode === "multiplayer" && result === "Win" && d.sharedVictoryAllowed,
    scoresEnabled: d.scoresEnabled,
    playerScores: d.scoresEnabled ? d.players.map(p => ({ userId: p.id, score: Number(p.score) })) : undefined,
  };
}

export default function MatchPlayersScreen() {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const { friends } = useFriends();
  const [match, setMatch] = useState<MatchDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [people, setPeople] = useState<{ userId: string; userName: string }[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [initial, setInitial] = useState("");
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const m = id ? await matchService.getById(id) : null;
        if (!on) return;
        if (!m) { setFailed(true); return; }
        setMatch(m);
        const d = draftOf(m); setDraft(d); setInitial(JSON.stringify(d));
        // In a session its accepted participants; in a campaign its accepted members; otherwise your friends.
        if (m.gameSessionId) {
          const s = await sessionService.getById(m.gameSessionId);
          if (on) setPeople((s.players ?? []).filter(sessionPlayerGuards.isAccepted).map(p => ({ userId: p.userId, userName: p.userName })));
        } else if (m.campaignId) {
          const c = await campaignService.getById(m.campaignId);
          if (on) setPeople(c.members.filter(x => x.status === "Accepted").map(x => ({ userId: x.userId, userName: x.userName })));
        }
      } catch { if (on) setFailed(true); }
    })();
    return () => { on = false; };
  }, [id]);

  const dirty = !!draft && JSON.stringify(draft) !== initial;
  const guard = useUnsavedChanges(dirty, saving);
  // Whoever is in the match stays offered, also someone who is no longer a friend or left the session.
  const pool = useMemo(() => {
    const base = peoplePool(friends, people, currentUser?.id);
    const extra = (match?.players ?? []).filter(p => p.userId !== currentUser?.id && !base.some(b => b.id === p.userId))
      .map(p => ({ id: p.userId, name: p.userName ?? t("players.player") }));
    return [...extra, ...base];
  }, [friends, people, match, currentUser?.id, t]);
  const tint = usePersonTints(pool, currentUser?.id);

  const header = <ScreenHeader mode="cancel" title={t("playersEdit.title")} onLeftPress={() => router.back()} />;
  if (failed) return <SafeAreaView style={styles.screen}>{header}<ScreenState error message={t("playersEdit.loadError")} /></SafeAreaView>;
  if (!match || !draft || !currentUser) return <SafeAreaView style={styles.screen}>{header}<ScreenState loading message={t("ui.loading")} /></SafeAreaView>;
  if (match.creatorId !== currentUser.id) return <SafeAreaView style={styles.screen}>{header}<ScreenState error message={t("playersEdit.creatorOnly")} /></SafeAreaView>;

  const me = { id: currentUser.id, userName: currentUser.userName };
  const inSession = !!match.gameSessionId;
  const update = (patch: Partial<Draft>) => setDraft(d => d ? { ...d, ...patch } : d);
  const { result, outcomeFor, resultPlayerIds } = draftResult(draft);
  const competitive = draft.mode === "multiplayer";
  const nameOf = (p: PlayerState) => p.id === me.id ? t("quick.you") : p.username || t("sessions.playerNameUnavailable");
  const toggle = (person: { id: string; name: string }) => update({ players: draft.players.some(p => p.id === person.id)
    ? draft.players.filter(p => p.id !== person.id)
    : [...draft.players, { id: person.id, username: person.name, score: "", isWinner: false }] });
  // Solo keeps only you; another mode keeps everyone chosen, with the winners cleared (the result is chosen again).
  const setMode = (mode: UiMode) => mode !== draft.mode && update({ mode, players: draft.players.filter(p => mode !== "solo" || p.id === me.id).map(p => ({ ...p, isWinner: false })),
    teamResult: null, soloResult: "none", sharedVictoryAllowed: false });
  const modes: UiMode[] = inSession ? ["multiplayer", "cooperative"] : ["multiplayer", "cooperative", "solo"];

  const save = async () => {
    setShowErrors(true); setError(null);
    const problem = participantsProblem({ ...draft, sessionId: match.gameSessionId ?? undefined }) ?? resultProblem(draft);
    if (problem) { Alert.alert(t("validation.errorTitle"), t(PROBLEM_TEXT[problem as keyof typeof PROBLEM_TEXT] ?? "validation.errorTitle")); return; }
    if (!hasCompleteScores(draft.players, draft.scoresEnabled)) return;
    setSaving(true);
    try {
      await matchService.updatePlayers(match.id, playersRequest(draft));
      guard.allowExit();
      router.back();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? t("playersEdit.saveError"));
    } finally { setSaving(false); }
  };

  return <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
    {header}
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Section title={t("modes.sectionTitle")}>
        <Segmented role="button" value={draft.mode} onChange={setMode}
          items={modes.map(m => ({ key: m, label: t(m === "solo" ? "modes.solo" : m === "cooperative" ? "modes.cooperative" : "modes.competitive") }))} />
      </Section>
      <Section title={t("quick.players")}>
        {draft.mode === "solo" ? <Note>{t("quick.soloOnly")}</Note>
          : <PlayerTokens me={me} pool={pool} players={draft.players} onToggle={toggle} tint={tint} />}
        <Note>{t(inSession ? "playersEdit.sessionHint" : match.campaignId ? "playersEdit.campaignHint" : "playersEdit.hint")}</Note>
      </Section>
      <Section title={t(competitive ? "quick.whoWon" : "quick.howWent")}>
        <ResultChoices kind={draft.mode === "solo" ? "solo" : draft.mode === "cooperative" ? "cooperative" : "competitive"} value={result} onChange={value => {
          if (draft.mode === "solo") update({ soloResult: value === "Win" ? "player_win" : value === "Loss" ? "game_win" : value === "Draw" ? "draw" : "none" });
          else if (draft.mode === "cooperative") update({ teamResult: value === "Win" ? "win" : value === "Loss" ? "loss" : value === "Draw" ? "draw" : null });
          else if (value !== draft.competitiveResult) update({ competitiveResult: value as CompetitiveResult, sharedVictoryAllowed: false, players: draft.players.map(p => ({ ...p, isWinner: false })) });
        }} />
        {competitive && result !== "Undefined" && <Note>{t(result === "Draw" ? "quick.tapTied" : "result.tapWinners")}</Note>}
      </Section>
      <Section title={t("review.scores")}>
        <MatchResultFields players={draft.players} onChange={players => update({ players })}
          scoresEnabled={draft.scoresEnabled} onScoresEnabled={scoresEnabled => update({ scoresEnabled })} tint={tint} nameOf={nameOf}
          selection={competitive && result !== "Undefined" ? (result === "Draw" ? "tied" : "winner") : null} outcomeFor={outcomeFor} showErrors={showErrors} />
        {competitive && result === "Win" && resultPlayerIds.length > 1 && <TouchableOpacity accessibilityRole="checkbox" accessibilityLabel={t("result.sharedConfirm")}
          accessibilityState={{ checked: draft.sharedVictoryAllowed }} onPress={() => update({ sharedVictoryAllowed: !draft.sharedVictoryAllowed })} style={styles.rowButton}>
          <Glyph name={draft.sharedVictoryAllowed ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={colors.primary} />
          <Text style={[type.body, strong, styles.flex]}>{t("result.sharedConfirm")}</Text>
        </TouchableOpacity>}
        <Note>{t("playersEdit.explain")}</Note>
      </Section>
      {!!error && <Text style={[type.caption, { color: colors.danger }]} accessibilityRole="alert">{error}</Text>}
      <Button variant="primary" title={t("playersEdit.save")} onPress={save} loading={saving} disabled={!dirty} />
    </ScrollView>
  </SafeAreaView>;
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: space.lg, paddingBottom: 40, gap: space.xl },
  rowButton: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 44 },
  flex: { flex: 1, minWidth: 0 },
}));
