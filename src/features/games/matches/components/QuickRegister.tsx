/**
 * Quick registration (direction C, decision C5): game, who played and the result, then «Guardar». The rating is left
 * for later (pending ratings) and the duration «por indicar» (filled in on the match, no task in «Por fazer»).
 * «Pontos, duração e avaliação» continues in the full registration with everything already chosen.
 * Same draft, rules and request as the full registration (utils/matchDraft). Expansions: only the ones of this game you
 * own, one tap each; the full registration offers all of them and keeps what was chosen here.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";
import { Text } from "@/src/ui/Text";
import ScreenHeader from "@/src/ui/ScreenHeader";
import Sheet from "@/src/ui/Sheet";
import GameCover from "@/src/ui/GameCover";
import { Button, Chip, Note, PersonToken, Section, Segmented } from "@/src/ui/components";
import { colors, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import { LoadFailedRow } from "@/src/ui/ScreenState";
import { useUserLibrary } from "@/src/features/library/hooks/useUserLibrary";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";
import { useFriends } from "../../../friends/hooks/useFriends";
import { useGameSearch } from "../../catalog/hooks/useGameSearch";
import { Game } from "../../catalog/types/Game";
import { GameMode as UiMode, getAvailableModes, getDefaultMode } from "../../catalog/types/GameSuggestion";
import sessionService from "../../sessions/services/sessionService";
import { GameSession, gameSessionGuards } from "../../sessions/types/GameSession";
import { sessionPlayerGuards } from "../../sessions/types/GameSessionPlayer";
import { useRegisterMatch } from "../hooks/useRegisterMatch";
import { initialSessionMatchDate } from "../utils/registrationDate";
import { DraftProblem, draftProblem, emptyDraft, MatchDraft, quickForm, startingPlayers } from "../utils/matchDraft";
import GamePicker, { fromLibrary, PickedGame, resolvePicked } from "./GamePicker";
import MatchDateFields from "./MatchDateFields";
import PlayerTokens, { peoplePool, usePersonTints } from "./PlayerTokens";
import ExpansionChips, { ExpansionOption, toExpansionOptions } from "./ExpansionChips";
import gameService from "../../catalog/services/gameService";

type Props = {
  sessionId?: string;
  currentUser?: { id: string; userName: string };
  initialGame?: Game | null;
  /** People already chosen (from a friend's profile); you are always added first. */
  initialPlayers?: { id: string; userName: string }[];
  onRegistered?: () => void;
  /** Continue in the full registration with this draft. */
  onExpand: (draft: MatchDraft) => void;
};

const MODES: UiMode[] = ["multiplayer", "cooperative", "solo"];
const SHOWN_GAMES = 8;
const problemText: Record<DraftProblem, string> = { game: "validation.selectGame", twoPlayers: "form.twoPlayers", sessionNoSolo: "form.sessionNoSolo",
  selectWinner: "validation.selectWinner", twoDrawPlayers: "outcomes.twoDrawPlayers", sharedRequired: "result.sharedRequired", date: "form.dateInvalid" };

export default function QuickRegister({ sessionId, currentUser, initialGame, initialPlayers = [], onRegistered, onExpand }: Props) {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const router = useRouter();
  const { friends } = useFriends();
  const { library, loading: libraryLoading, error: libraryError, offline: libraryOffline, refetch: reloadLibrary } = useUserLibrary();
  const { searchGame } = useGameSearch();
  const { submitMatch, loading, error, savedMatchId } = useRegisterMatch();
  const me = currentUser;
  const [draft, setDraft] = useState<MatchDraft>(() => ({ ...emptyDraft(sessionId, null), players: startingPlayers(me, initialPlayers) }));
  const [session, setSession] = useState<GameSession | null>(null);
  const [sheet, setSheet] = useState(false);
  const [picked, setPicked] = useState<PickedGame | null>(null);
  const [resolving, setResolving] = useState(false);
  const [problem, setProblem] = useState<DraftProblem | null>(null);
  const [datePicker, setDatePicker] = useState<"date" | "time" | null>(null);
  const submitting = useRef(false);
  const dirty = draft.players.length !== startingPlayers(me, initialPlayers).length || (!!draft.game && draft.game.id !== initialGame?.id);
  const guard = useUnsavedChanges(dirty, loading, sessionId ? `/games/sessions/${sessionId}` : undefined);
  const locale = i18n.resolvedLanguage === "pt" ? "pt-PT" : "en-GB";

  /* ── Game and mode ── */
  const withMode = (d: MatchDraft, mode: UiMode): MatchDraft => ({ ...d, mode, competitiveResult: "Win", soloResult: "none", teamResult: null,
    sharedVictoryAllowed: false, players: d.players.map(p => ({ ...p, isWinner: false })) });
  const chooseGame = (game: Game) => setDraft(d => {
    const best = getDefaultMode(game, null);
    return withMode({ ...d, game, expansions: d.game?.id === game.id ? d.expansions : [] }, sessionId && best === "solo" ? "multiplayer" : best);
  });
  useEffect(() => { if (initialGame && !draft.game) chooseGame(initialGame); }, [initialGame?.id]);
  const modes = draft.game ? getAvailableModes(draft.game, null) : null;
  const officialModes = MODES.filter(m => modes?.[m].available && !(sessionId && m === "solo"));
  const modeLabel = (m: UiMode) => t(m === "solo" ? "modes.solo" : m === "cooperative" ? "modes.cooperative" : "modes.competitive");

  const owned = useMemo(() => (library ?? []).filter(e => e.status === GameLibraryStatus.Owned)
    .sort((a, b) => (b.lastPlayedAt ?? "").localeCompare(a.lastPlayedAt ?? "") || a.gameName.localeCompare(b.gameName))
    .slice(0, SHOWN_GAMES).map(fromLibrary), [library]);
  // Your expansions of this game (only compatible ones are offered by the API).
  // E8-09: fetched once per game; the library arriving later only filters them again, without asking the API.
  const [gameExpansions, setGameExpansions] = useState<{ gameId: string; list: ExpansionOption[] } | null>(null);
  const expansionsFor = draft.game?.isExpansion ? undefined : draft.game?.id;
  useEffect(() => {
    let on = true;
    if (!expansionsFor) return;
    Promise.resolve().then(() => gameService.getMatchExpansions(expansionsFor))
      .then(list => { if (on) setGameExpansions({ gameId: expansionsFor, list: toExpansionOptions(list) }); })
      .catch(() => { if (on) setGameExpansions({ gameId: expansionsFor, list: [] }); });
    return () => { on = false; };
  }, [expansionsFor]);
  const yourExpansions = useMemo(() => !expansionsFor || gameExpansions?.gameId !== expansionsFor ? [] : gameExpansions.list
    .filter(e => (library ?? []).some(l => l.status === GameLibraryStatus.Owned && (l.gameId === e.id || (!!e.bggId && l.bggId === e.bggId)))),
  [expansionsFor, gameExpansions, library]);
  const strip = draft.game && !owned.some(g => g.id === draft.game!.id) ? [draft.game, ...owned] : owned;
  const confirmPick = async () => {
    if (!picked || resolving) return;
    setResolving(true);
    try { const game = await resolvePicked(picked, searchGame); if (game) { chooseGame(game); setSheet(false); setPicked(null); } }
    finally { setResolving(false); }
  };

  /* ── Session: its accepted players and day; an inactive session is explained by the full registration ── */
  // The draft as it is now: the session may answer after the person has already changed it (E8, QuickRegister:122).
  const currentDraft = useRef(draft);
  useEffect(() => { currentDraft.current = draft; }, [draft]);
  useEffect(() => {
    if (!sessionId) return;
    let on = true;
    sessionService.getById(sessionId).then(data => {
      if (!on) return;
      setSession(data);
      const accepted = (data?.players ?? []).filter(sessionPlayerGuards.isAccepted);
      if (!data || !gameSessionGuards.acceptsMatches(data) || !accepted.some(p => p.userId === me?.id)) { onExpand(currentDraft.current); return; }
      setDraft(d => ({ ...d, matchDate: initialSessionMatchDate(data, d.matchDate) }));
    }).catch(() => { if (on) onExpand(currentDraft.current); });
    return () => { on = false; };
  }, [sessionId]);

  /* ── People ── */
  const pool = useMemo(() => peoplePool(friends, sessionId ? (session?.players ?? []).filter(sessionPlayerGuards.isAccepted) : null, me?.id),
    [sessionId, session, friends, me?.id]);
  const tint = usePersonTints(pool, me?.id);
  const togglePerson = (person: { id: string; name: string }) => setDraft(d => ({ ...d, sharedVictoryAllowed: false,
    players: d.players.some(p => p.id === person.id) ? d.players.filter(p => p.id !== person.id) : [...d.players, { id: person.id, username: person.name, isWinner: false }] }));
  const solo = draft.mode === "solo";
  // Solo keeps the people chosen before, for a change of mind, but only you take part.
  const effective = (): MatchDraft => solo && me ? { ...draft, players: [{ id: me.id, username: me.userName, isWinner: false }] } : draft;

  /* ── Result ── */
  const participants = effective().players;
  const pressWinner = (id: string) => setDraft(d => ({ ...d, players: d.players.map(p => d.competitiveResult === "Draw"
    ? (p.id === id ? { ...p, isWinner: !p.isWinner } : p) : { ...p, isWinner: p.id === id ? !p.isWinner : false }) }));
  const setCompetitive = (value: "Win" | "Draw" | "Undefined") => setDraft(d => ({ ...d, competitiveResult: d.competitiveResult === value ? "Win" : value,
    sharedVictoryAllowed: false, players: d.players.map(p => ({ ...p, isWinner: false })) }));
  const nameOf = (id: string) => id === me?.id ? t("quick.you") : participants.find(p => p.id === id)?.username ?? "";

  /* ── Save ── */
  const save = async () => {
    if (submitting.current || loading) return;
    const d = effective();
    const found = draftProblem(d);
    setProblem(found);
    if (found) return;
    submitting.current = true;
    try {
      const created = await submitMatch(quickForm(d));
      if (!created) return; // the error is shown; everything chosen stays
      guard.allowExit();
      Toast.show({ type: "success", text1: t("quick.saved"), text2: t("quick.savedHint") });
      if (onRegistered) onRegistered();
      else router.replace({ pathname: "/games/matches/[id]", params: { id: created.id } } as never);
    } finally { submitting.current = false; }
  };

  const resultChips = (items: { key: string; label: string; on: boolean; press: () => void }[]) => <View style={styles.chips}>
    {items.map(i => <Chip key={i.key} label={i.label} selected={i.on} onPress={i.press} accessibilityRole="radio" accessibilityState={{ selected: i.on }} />)}
  </View>;

  return <View style={styles.screen}>
    <View style={styles.header}><ScreenHeader mode="cancel" title={t("quick.title")} subtitle={session?.name} onLeftPress={guard.cancel} /></View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* E8-10: «Procurar» on the title line, like the other section actions. */}
      <Section title={t("quick.game")} action={<Button size="sm" variant="plain" icon="magnify" title={t("quick.search")} onPress={() => setSheet(true)} />}>
        {!!draft.game && !!modes && officialModes.length === 1 && <Text style={type.caption}>{t("quick.modeCatalog", { mode: modeLabel(officialModes[0]) })}</Text>}
        {strip.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {strip.map(game => {
            const on = draft.game?.id === game.id;
            return <TouchableOpacity key={game.id} style={styles.gameItem} onPress={() => chooseGame(game)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={game.name}>
              <View style={[styles.cover, on && styles.coverOn]}><GameCover uri={game.imageUrl} size={64} /></View>
              <Text style={[type.micro, on && [strong, { color: colors.text }]]} numberOfLines={2}>{game.name}</Text>
            </TouchableOpacity>;
          })}
        </ScrollView> : libraryError ? <LoadFailedRow message={t(libraryOffline ? "common:errors.network" : "quick.libraryFailed")} offline={libraryOffline} onRetry={() => { void reloadLibrary(); }} />
          : libraryLoading ? null : <Note>{t("quick.noGames")}</Note>}
        {draft.game && officialModes.length > 1 && <Segmented role="button" value={draft.mode} onChange={m => setDraft(d => withMode(d, m))}
          items={officialModes.map(m => ({ key: m, label: modeLabel(m) }))} />}
        {yourExpansions.length > 0 && <ExpansionChips options={yourExpansions} selected={draft.expansions} owned={() => true}
          onChange={expansions => setDraft(d => ({ ...d, expansions }))} />}
        {/* A mode outside the catalogue needs a justification: the full registration asks for it. */}
        {draft.game && <View style={styles.headRow}><Button size="sm" variant="plain" title={t("quick.otherMode")} iconEnd="chevron-right" onPress={() => onExpand(draft)} /></View>}
      </Section>

      {draft.game && <Section title={t("quick.players")}>
        {solo ? <Note>{t("quick.soloOnly")}</Note> : <PlayerTokens me={me} pool={pool} players={draft.players} onToggle={togglePerson} tint={tint} />}
      </Section>}

      {draft.game && <Section title={t(draft.mode === "multiplayer" ? "quick.whoWon" : "quick.howWent")}>
        {draft.mode === "multiplayer" && <>
          {draft.competitiveResult !== "Undefined" && <View style={styles.tokens}>
            {participants.map(p => <PersonToken key={p.id} name={nameOf(p.id)} tint={tint(p.id)} selected winner={p.isWinner}
              role={draft.competitiveResult === "Draw" ? "checkbox" : "radio"} onPress={() => pressWinner(p.id)}
              accessibilityLabel={p.isWinner ? t("quick.winnerLabel", { name: nameOf(p.id) }) : nameOf(p.id)} />)}
          </View>}
          {resultChips([{ key: "draw", label: t("quick.tieFirst"), on: draft.competitiveResult === "Draw", press: () => setCompetitive("Draw") },
            { key: "none", label: t("result.undefined"), on: draft.competitiveResult === "Undefined", press: () => setCompetitive("Undefined") }])}
          {draft.competitiveResult !== "Undefined" && <Note>{t(draft.competitiveResult === "Draw" ? "quick.tapTied" : "quick.tapWinner")}</Note>}
        </>}
        {draft.mode === "cooperative" && resultChips((["win", "loss", "draw", null] as const).map(r => ({ key: String(r), label: t(r === "win" ? "result.weWon" : r === "loss" ? "result.weLost" : r === "draw" ? "result.draw" : "result.undefined"),
          on: draft.teamResult === r, press: () => setDraft(d => ({ ...d, teamResult: r })) })))}
        {solo && resultChips((["player_win", "game_win", "draw", "none"] as const).map(r => ({ key: r, label: t(r === "player_win" ? "result.iWon" : r === "game_win" ? "result.iLost" : r === "draw" ? "result.draw" : "result.undefined"),
          on: draft.soloResult === r, press: () => setDraft(d => ({ ...d, soloResult: r })) })))}
      </Section>}

      {draft.game && <Section title={t("quick.when")} note={sessionId ? t("quick.inSession", { name: session?.name ?? "" }) : undefined}>
        <MatchDateFields value={draft.matchDate} locale={locale} picker={datePicker} onPickerChange={setDatePicker}
          onChange={matchDate => setDraft(d => ({ ...d, matchDate }))} />
        <Note>{t("quick.later")}</Note>
      </Section>}
    </ScrollView>

    <View style={styles.footer}>
      {!!(problem || error) && <Text style={[type.caption, { color: colors.danger }]} accessibilityRole="alert">{problem ? t(problemText[problem]) : savedMatchId ? t("form.savedWithOtherData") : error}</Text>}
      {!problem && !!savedMatchId && <Button size="sm" variant="plain" title={t("form.openSavedMatch")} iconEnd="chevron-right"
        onPress={() => { guard.allowExit(); router.replace({ pathname: "/games/matches/[id]", params: { id: savedMatchId } } as never); }} />}
      <Button variant="primary" title={t("quick.save")} onPress={save} loading={loading} disabled={!draft.game} />
      <Button variant="plain" title={t("quick.more")} iconEnd="chevron-right" onPress={() => onExpand(draft)} disabled={loading} />
    </View>

    <Sheet visible={sheet} title={t("quick.searchTitle")} onClose={() => setSheet(false)} closeLabel={t("navigation.back")} minHeight={520}
      left={{ label: i18n.t("navigation:cancel"), onPress: () => setSheet(false) }}
      right={{ label: t("quick.choose"), bold: true, disabled: !picked || resolving, onPress: confirmPick }}>
      <GamePicker value={picked} onPick={setPicked} />
    </Sheet>
  </View>;
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: space.lg },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xl },
  flex: { flex: 1, minWidth: 0 },
  headRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: -space.sm },
  strip: { gap: space.md, paddingVertical: 2 },
  gameItem: { width: 80, gap: 6 },
  cover: { borderRadius: radius.control, borderWidth: 2, borderColor: "transparent", padding: 2, alignSelf: "flex-start" },
  coverOn: { borderColor: colors.primary },
  tokens: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.xs, rowGap: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: space.sm },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.xs, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
}));
