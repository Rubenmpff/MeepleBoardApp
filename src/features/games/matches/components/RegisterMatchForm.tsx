/**
 * The full registration (direction C, «Partida completa»), in three steps: Partida → Resultado → Detalhes.
 * - Partida: the game (library grid and a search over library and catalogue; any catalogue game can be chosen), its
 *   mode (another mode is unofficial and needs a reason), the expansions used and who played (the same pieces as the
 *   quick registration).
 * - Resultado: the result chosen by mode, the crown (winner) or scale (tied) per player, and points when wanted.
 *   Scores never decide the winner; more than one winner is a shared victory that must be confirmed.
 * - Detalhes: what was chosen (tap to correct), when and where, the duration, the rating and the optional notes,
 *   tags and photos; «Guardar partida».
 * Changing mode or answer keeps what stays valid and clears, at that moment, what no longer applies, with «Desfazer».
 * Going back never loses anything. Rating is required (0–10 in half points, zero ≠ not rated) unless «Avaliar depois»;
 * duration needs an answer: a value (estimate by default) or «Não sei». Same draft and rules as the quick registration.
 * A campaign encounter (P2) is this same registration: the campaign's game, fixed; its accepted members as the players;
 * «Título do encontro»; the match and the encounter saved together in one request.
 */
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import ScreenHeader from "@/src/ui/ScreenHeader";
import DialogSurface from "@/src/ui/DialogSurface";
import { useEffect, useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, Alert, ActivityIndicator, Image, Platform, ScrollView, ScrollViewInstance, KeyboardAvoidingView, Keyboard } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import * as ImagePicker from "expo-image-picker";

import { Badge, Button, Chip, EmptyState, Field, Glyph, List, Note, Row, Section, Segmented } from "@/src/ui/components";
import { colors, radius, space, strong, touch, type, themedStyles, media, useThemeScheme } from "@/src/ui/theme";
import { useRegisterMatch } from "../hooks/useRegisterMatch";
import matchService from "../services/matchService";
import sessionService from "../../sessions/services/sessionService";
import gameService from "../../catalog/services/gameService";
import { useGameSearch } from "../../catalog/hooks/useGameSearch";
import { useUserLibrary } from "@/src/features/library/hooks/useUserLibrary";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";
import { toMatchPlayerDto } from "../../../users/utils/playerMappers";
import { Game } from "../../catalog/types/Game";
import { useRouter } from "expo-router";
import MatchSummary from "./MatchSummary";
import MatchResultFields from "./MatchResultFields";
import ResultChoices from "./ResultChoices";
import GamePicker, { PickedGame, resolvePicked } from "./GamePicker";
import GameSummaryCard from "./GameSummaryCard";
import GameStrip from "./GameStrip";
import Sheet from "@/src/ui/Sheet";
import PlayerTokens, { Person, peoplePool, usePersonTints } from "./PlayerTokens";
import RatingControl from "./RatingControl";
import DurationField from "./DurationField";
import { ExpansionsField, ExpansionOption, toExpansionOptions } from "./ExpansionChips";
import type { ExternalReach } from "../../catalog/services/gameService";
import { hasCompleteScores } from "../utils/registrationScores";
import MatchDateFields from "./MatchDateFields";
import { initialSessionMatchDate } from "../utils/registrationDate";
import { checkDuration, durationComplete, durationPayload, DurationDraft, emptyDuration } from "../utils/matchDuration";
import { formatDateTime, formatDuration } from "@/src/ui/format";
import { draftResult, draftToForm, newRequestId, participantsProblem, resultProblem, startingPlayers, MatchDraft, SoloResult } from "../utils/matchDraft";
import { MatchDto, MatchFormData } from "../types/MatchForm";
import { PlayerState } from "../../../users/types/PlayerState";
import { useFriends } from "../../../friends/hooks/useFriends";
import { GameSession, gameSessionGuards } from "../../sessions/types/GameSession";
import { sessionPlayerGuards } from "../../sessions/types/GameSessionPlayer";
import {
  getAvailableModes, getDefaultMode,
  GameMode, AvailableModes,
} from "../../catalog/types/GameSuggestion";

type Props = {
  sessionId?: string;
  currentUser?: { id: string; userName: string };
  onRegistered?: () => void;
  /** Game chosen before opening the form (e.g. from a game page); the user can still change it. */
  initialGame?: Game | null;
  /** People already chosen (from a friend's profile); you are always added first. */
  initialPlayers?: { id: string; userName: string }[];
  /** P2: register a campaign encounter (game fixed, members as players, «Título do encontro», one atomic request). */
  campaign?: { id: string; name: string; game: Game; members: { userId: string; userName: string }[] };
};

type Step = 0 | 1 | 2;
/** The message for each rule broken (utils/matchDraft), as before. */
const problemText = { game: "validation.selectGame", twoPlayers: "form.twoPlayers", sessionNoSolo: "form.sessionNoSolo", selectWinner: "validation.selectWinner",
  twoDrawPlayers: "outcomes.twoDrawPlayers", sharedRequired: "result.sharedRequired", date: "form.dateInvalid" } as const;
const LAST: Step = 2;
const MODES: GameMode[] = ["multiplayer", "cooperative", "solo"];
const MAX_PHOTOS = 5;

/** What a mode or answer change cleared, so «Desfazer» can put it back. */
type Snapshot = { gameMode: GameMode; unofficialMode: GameMode | null; soloResult: SoloResult; teamResult: "win" | "loss" | "draw" | null;
  competitiveResult: "Win" | "Draw" | "Undefined"; sharedVictoryAllowed: boolean; winners: string[] };
type Notice = { kind: "mode" | "result"; mode?: GameMode; snapshot: Snapshot } | null;

export default function RegisterMatchForm({ sessionId, currentUser, onRegistered, initialGame, initialPlayers = [], campaign }: Props) {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const scrollRef = useRef<ScrollViewInstance>(null);
  const isSessionMatch = !!sessionId;

  const steps = useMemo(() => [t("steps.match"), t("steps.result"), t("steps.details")], [t]);
  const locale = i18n.resolvedLanguage === "pt" ? "pt-PT" : "en-GB";
  const getModeLabel = (mode: GameMode): string => t(mode === "solo" ? "modes.solo" : mode === "cooperative" ? "modes.cooperative" : "modes.competitive");

  const { submitMatch, loading, error, savedMatchId: existingMatchId } = useRegisterMatch();
  const { friends, loading: friendsLoading } = useFriends();
  const { searchGame } = useGameSearch();
  const { library, loading: libraryLoading, error: libraryError, offline: libraryOffline, refetch: reloadLibrary } = useUserLibrary();

  const [session, setSession] = useState<GameSession | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [step, setStep] = useState<Step>(0);
  useEffect(() => {
    Keyboard.dismiss();
    setDatePicker(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const [selectedGame, setSelectedGame] = useState<Game | null>(campaign?.game ?? initialGame ?? null);
  // «Procurar»: the catalogue picker in a sheet; the library strip covers the usual games in one tap.
  const [searching, setSearching] = useState(false);
  const [selectedExpansions, setSelectedExpansions] = useState<ExpansionOption[]>([]);
  const [gameMode, setGameMode] = useState<GameMode>("multiplayer");
  const [soloResult, setSoloResult] = useState<SoloResult>("none");
  const [playerState, setPlayerState] = useState<PlayerState[]>(() => initialPlayers.length ? startingPlayers(currentUser, initialPlayers).map(p => ({ ...p, score: "" })) : []);
  const multiplayerDraft = useRef<PlayerState[]>([]);
  const [location, setLocation] = useState("");
  const [duration, setDuration] = useState<DurationDraft>(emptyDuration);
  const [comments, setComments] = useState("");

  const [personalRating, setPersonalRating] = useState<number | undefined>();
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const router = useRouter();
  const [savedMatch, setSavedMatch] = useState<MatchDto | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const submittedMatch = useRef<MatchDto | null>(savedMatch);
  const submitting = useRef(false);
  const photoBusy = useRef(false);
  const durationTouched = !!(duration.hours || duration.minutes || duration.method);

  const [unofficialMode, setUnofficialMode] = useState<GameMode | null>(null);
  const [unofficialJustification, setUnofficialJustification] = useState("");
  const [showUnofficialModal, setShowUnofficialModal] = useState(false);
  const [pendingUnofficialMode, setPendingUnofficialMode] = useState<GameMode | null>(null);
  const [scoresEnabled, setScoresEnabled] = useState(false);
  const [matchDate, setMatchDate] = useState(() => new Date());
  const [datePicker, setDatePicker] = useState<"date" | "time" | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showResultErrors, setShowResultErrors] = useState(false);
  const [teamResult, setTeamResult] = useState<"win" | "loss" | "draw" | null>(null);
  const [competitiveResult, setCompetitiveResult] = useState<"Win" | "Draw" | "Undefined">("Win");
  const [sharedVictoryAllowed, setSharedVictoryAllowed] = useState(false);
  // New state goes after the existing state, in this order.
  const [picked, setPicked] = useState<PickedGame | null>(null);
  const [resolvingGame, setResolvingGame] = useState(false);
  const [pickError, setPickError] = useState(false);
  const [showRatingErrors, setShowRatingErrors] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [editingWhen, setEditingWhen] = useState(false);
  // The expansions this game can have in a match (only compatible ones; null while loading).
  const [expansionOptions, setExpansionOptions] = useState<ExpansionOption[] | null>(null);
  const [ratingDeferred, setRatingDeferred] = useState(false);
  // The draft's idempotency key (utils/matchDraft): kept across attempts; a new one only for a new match.
  const [requestId, setRequestId] = useState(() => newRequestId());
  const [encounterTitle, setEncounterTitle] = useState("");
  const initializedSessionDate = useRef<string | null>(null);
  const matchDateEdited = useRef(false);
  const restoreWinners = useRef<string[] | null>(null);
  // Leaving: «Cancelar» (any step) asks when something would be lost; the back gesture, Android's back button and the
  // header's «‹ step» go to the previous step. After saving, only photos still uploading make leaving ask; a save in
  // flight makes it wait (the request times out), and the match is never sent twice (submittedMatch, clientRequestId).
  const formDirty = (!!selectedGame && selectedGame.id !== initialGame?.id) || !!location || durationTouched || !!comments
    || personalRating !== undefined || ratingDeferred || !!notes || !!tags || !!encounterTitle || pendingPhotos.length > 0;
  const navigationGuard = useUnsavedChanges((!savedMatch && formDirty) || uploadingPhotos, loading,
    sessionId ? `/games/sessions/${sessionId}` : campaign ? `/games/campaigns/${campaign.id}` : undefined,
    step > 0 && !savedMatch ? () => setStep(s => (s - 1) as Step) : null);

  useEffect(() => {
    let mounted = true;
    async function loadSession() {
      if (!sessionId) { setSession(null); return; }
      try {
        setSessionLoading(true);
        const data = await sessionService.getById(sessionId);
        if (mounted) {
          setSession(data);
          if (data && initializedSessionDate.current !== sessionId && !matchDateEdited.current) {
            setMatchDate(current => initialSessionMatchDate(data, current));
            initializedSessionDate.current = sessionId;
          }
        }
      } catch { if (mounted) setSession(null); }
      finally { if (mounted) setSessionLoading(false); }
    }
    loadSession();
    return () => { mounted = false; };
  }, [sessionId]);

  // Open while it runs, or for a forgotten match within 48 h of its end (SESS-ESQ01).
  const sessionIsActive = !!session && gameSessionGuards.acceptsMatches(session);
  const acceptedSessionPlayers = useMemo(() => (session?.players ?? []).filter(sessionPlayerGuards.isAccepted), [session]);
  const currentUserForSelector = useMemo(() => {
    if (!currentUser?.id) return undefined;
    if (!isSessionMatch) return currentUser;
    return acceptedSessionPlayers.some(p => p.userId === currentUser.id) ? currentUser : undefined;
  }, [currentUser, isSessionMatch, acceptedSessionPlayers]);
  // In a session its accepted players; in a campaign its accepted members; otherwise your friends.
  const pool = useMemo(() => peoplePool(friends, isSessionMatch ? acceptedSessionPlayers : campaign ? campaign.members : null, currentUser?.id),
    [friends, isSessionMatch, acceptedSessionPlayers, campaign, currentUser?.id]);
  const tint = usePersonTints(pool, currentUser?.id);

  const ownedLibrary = useMemo(() => (library ?? []).filter(e => e.status === GameLibraryStatus.Owned), [library]);
  const selectedOwned = !!selectedGame && ownedLibrary.some(e => e.gameId === selectedGame.id);

  const availableModes = useMemo((): AvailableModes => {
    if (!selectedGame) return {
      solo:        { available: true,  source: null, label: t("modes.solo"),        icon: "account-outline"   },
      multiplayer: { available: true,  source: null, label: t("modes.competitive"), icon: "sword-cross"   },
      cooperative: { available: false, source: null, label: t("modes.cooperative"), icon: "handshake-outline" },
    };
    return getAvailableModes(selectedGame, (selectedExpansions[0] as Game | undefined) ?? null);
  }, [selectedGame, selectedExpansions, t]);

  useEffect(() => {
    if (!selectedGame) return;
    const best = getDefaultMode(selectedGame, null);
    setGameMode(isSessionMatch && best === "solo" ? "multiplayer" : best);
    setUnofficialMode(null);
    setUnofficialJustification("");
    setSoloResult("none");
    setTeamResult(null);
    // Expansions only add modes: choosing them never resets the mode or the result already chosen.
  }, [selectedGame?.id]);

  // The expansions this game can have in a match (MeepleBoard's and BoardGameGeek's); yours are offered first.
  // «BoardGameGeek not reached» is kept apart from «no expansions», with «Tentar de novo».
  const [expansionsExternal, setExpansionsExternal] = useState<ExternalReach>("off");
  const [expansionsAttempt, setExpansionsAttempt] = useState(0);
  useEffect(() => {
    let on = true;
    setExpansionOptions(null);
    if (!selectedGame?.id || selectedGame.isExpansion) { setExpansionOptions([]); setExpansionsExternal("off"); return; }
    Promise.resolve().then(() => gameService.getMatchExpansionOptions(selectedGame.id))
      .then(result => { if (on) { setExpansionOptions(toExpansionOptions(result?.expansions ?? [])); setExpansionsExternal(result?.external ?? "off"); } })
      .catch(() => { if (on) { setExpansionOptions([]); setExpansionsExternal("unavailable"); } });
    return () => { on = false; };
  }, [selectedGame?.id, expansionsAttempt]);
  const ownedExpansion = (e: ExpansionOption) => ownedLibrary.some(l => l.gameId === e.id || (!!e.bggId && l.bggId === e.bggId));
  const ownedExpansions = (expansionOptions ?? []).filter(ownedExpansion);

  const isSolo = gameMode === "solo";
  const isCooperative = gameMode === "cooperative";
  // Same draft and rules as the quick registration (utils/matchDraft).
  const draft: MatchDraft = { game: selectedGame, mode: gameMode, players: playerState, competitiveResult, soloResult, teamResult, sharedVictoryAllowed, expansions: selectedExpansions, matchDate, sessionId, requestId };
  const { result, resultPlayerIds, outcomeFor } = draftResult(draft);
  const isUnofficial = unofficialMode === gameMode;
  const officialModes = MODES.filter(m => availableModes[m].available && !(isSessionMatch && m === "solo"));
  const otherModes = MODES.filter(m => !availableModes[m].available && !(isSessionMatch && m === "solo"));
  const modeItems = officialModes.includes(gameMode) ? officialModes : [...officialModes, gameMode];

  // Solo: only you take part; the people chosen before come back when you leave solo.
  useEffect(() => {
    if (isSolo && currentUser?.id) {
      setPlayerState(prev => {
        if (prev.length > 1) multiplayerDraft.current = prev;
        return [{ id: currentUser.id, username: currentUser.userName, score: prev.find(p => p.id === currentUser.id)?.score ?? "", isWinner: false }];
      });
    } else if (multiplayerDraft.current.length) {
      const draft = multiplayerDraft.current;
      const winners = restoreWinners.current;
      multiplayerDraft.current = []; restoreWinners.current = null;
      setPlayerState(prev => draft.map(p => ({ ...p, isWinner: !!winners?.includes(p.id),
        score: p.id === currentUser?.id ? prev.find(player => player.id === p.id)?.score ?? p.score : p.score })));
    }
  }, [isSolo, currentUser?.id, currentUser?.userName]);
  // You always take part (in a session, when you are one of its accepted players).
  useEffect(() => {
    const me = currentUserForSelector;
    if (isSolo || !me || playerState.some(p => p.id === me.id)) return;
    setPlayerState(prev => prev.some(p => p.id === me.id) ? prev : [{ id: me.id, username: me.userName, score: "", isWinner: false }, ...prev]);
  }, [isSolo, currentUserForSelector?.id, playerState.length]);
  // A game chosen before opening (e.g. from a game page) arrives asynchronously.
  useEffect(() => {
    if (initialGame && !selectedGame) setSelectedGame(initialGame);
  }, [initialGame?.id]);

  /* ── Mode and answer changes: keep what stays valid, clear the rest now, offer «Desfazer» ── */
  const snapshot = (): Snapshot => ({ gameMode, unofficialMode, soloResult, teamResult, competitiveResult, sharedVictoryAllowed, winners: playerState.filter(p => p.isWinner).map(p => p.id) });
  const hasResultChoices = playerState.some(p => p.isWinner) || teamResult !== null || soloResult !== "none" || sharedVictoryAllowed;
  const switchMode = (mode: GameMode, unofficial: boolean) => {
    if (mode !== gameMode) {
      setNotice(hasResultChoices ? { kind: "mode", mode, snapshot: snapshot() } : null);
      setPlayerState(prev => prev.map(p => ({ ...p, isWinner: false })));
      setTeamResult(null); setSoloResult("none"); setSharedVictoryAllowed(false);
    }
    setGameMode(mode);
    setUnofficialMode(unofficial ? mode : null);
    if (!unofficial) setUnofficialJustification("");
  };
  const changeCompetitiveResult = (value: "Win" | "Draw" | "Undefined") => {
    if (value === competitiveResult) return;
    const winners = playerState.filter(p => p.isWinner).length;
    setNotice(winners || sharedVictoryAllowed ? { kind: "result", snapshot: snapshot() } : null);
    setCompetitiveResult(value); setSharedVictoryAllowed(false);
    setPlayerState(prev => prev.map(p => ({ ...p, isWinner: false })));
  };
  const undo = () => {
    if (!notice) return;
    const s = notice.snapshot;
    if (s.gameMode !== "solo" && isSolo) restoreWinners.current = s.winners;
    else setPlayerState(prev => prev.map(p => ({ ...p, isWinner: s.winners.includes(p.id) })));
    setGameMode(s.gameMode); setUnofficialMode(s.unofficialMode); setSoloResult(s.soloResult); setTeamResult(s.teamResult);
    setCompetitiveResult(s.competitiveResult); setSharedVictoryAllowed(s.sharedVictoryAllowed);
    setNotice(null);
  };

  const handleModePress = (mode: GameMode) => {
    if (isSessionMatch && mode === "solo") return;
    if (availableModes[mode].available) switchMode(mode, false);
  };
  const openOtherMode = () => { setPendingUnofficialMode(otherModes.length === 1 ? otherModes[0] : null); setUnofficialJustification(""); setShowUnofficialModal(true); };
  const handleConfirmUnofficial = () => {
    if (!pendingUnofficialMode || (isSessionMatch && pendingUnofficialMode === "solo") || unofficialJustification.trim().length < 5) return;
    switchMode(pendingUnofficialMode, true);
    setShowUnofficialModal(false);
    setPendingUnofficialMode(null);
  };
  const handleCancelUnofficial = () => { setShowUnofficialModal(false); setPendingUnofficialMode(null); if (!isUnofficial) setUnofficialJustification(""); };

  /* ── Game and people ── */
  const chooseGame = (game: Game) => {
    if (game.id !== selectedGame?.id) { setSelectedGame(game); setSelectedExpansions([]); }
    setSearching(false); setPicked(null); setPickError(false);
  };
  const confirmPick = async () => {
    if (!picked || resolvingGame) return;
    if (picked.owned && picked.game.id) return chooseGame(picked.game);
    setResolvingGame(true);
    try {
      const game = await resolvePicked(picked, searchGame);
      if (!game) { setPickError(true); return; }
      chooseGame(game);
    } finally { setResolvingGame(false); }
  };
  const openSearch = () => { setPicked(null); setPickError(false); setSearching(true); };
  const togglePerson = (person: Person) => setPlayerState(prev => prev.some(p => p.id === person.id)
    ? prev.filter(p => p.id !== person.id) : [...prev, { id: person.id, username: person.name, score: "", isWinner: false }]);

  /* ── Validation by step ── */
  const participants = participantsProblem(draft);
  const validateParticipants = () => {
    if (!participants) return true;
    Alert.alert(t("validation.errorTitle"), t(problemText[participants]));
    return false;
  };
  const validateResult = (): boolean => {
    setShowResultErrors(true);
    if (!validateParticipants()) return false;
    if (!hasCompleteScores(playerState, scoresEnabled)) return false;
    const problem = resultProblem(draft);
    if (problem) { Alert.alert(t("validation.errorTitle"), t(problemText[problem])); return false; }
    return true;
  };
  const validateRatingDate = (): boolean => {
    setShowRatingErrors(true);
    if (!ratingDeferred && (personalRating === undefined || !Number.isFinite(personalRating) || personalRating < 0 || personalRating > 10 || !Number.isInteger(personalRating * 2))) {
      Alert.alert(t("validation.errorTitle"), t("rating.error")); return false;
    }
    if (!durationComplete(duration)) {
      const c = checkDuration(duration);
      Alert.alert(t("validation.errorTitle"), t(c.state === "value" ? (c.unusual === "long" ? "duration.long" : "duration.short") : c.state === "invalid" ? (c.reason === "minutes" ? "duration.minutesRange" : c.reason === "zero" ? "duration.zero" : "duration.format") : "duration.error",
        c.state === "value" ? { value: formatDuration(c.minutes, i18n.language) } : undefined)); return false;
    }
    if (!Number.isFinite(matchDate.getTime()) || matchDate.getTime() > Date.now() + 60000) {
      Alert.alert(t("validation.errorTitle"), t("form.dateInvalid")); return false;
    }
    return true;
  };
  const canGoNext = (): boolean => step === 0 ? !!selectedGame : playerState.length > 0;
  const goNext = () => {
    if (step === 0 && !validateParticipants()) return;
    if (step === 1 && !validateResult()) return;
    if (step === 1) setNotice(null);
    if (step < LAST && canGoNext()) setStep((s) => (s + 1) as Step);
  };
  const goPrev = () => { if (step > 0) setStep((s) => (s - 1) as Step); };

  const handlePickPendingPhoto = async () => {
    if (pendingPhotos.length >= MAX_PHOTOS) { Alert.alert(t("validation.errorTitle"), t("photos.limit", { count: MAX_PHOTOS })); return; }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert(t("photos.permissionTitle"), t("photos.permission")); return; }
    const picture = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsEditing: false });
    if (picture.canceled || !picture.assets?.[0]?.uri) return;
    setPendingPhotos((prev) => [...prev, picture.assets[0].uri]);
  };
  const handleRemovePendingPhoto = (uri: string) => setPendingPhotos((prev) => prev.filter((p) => p !== uri));

  const clearAll = () => {
    submittedMatch.current = null;
    multiplayerDraft.current = [];
    matchDateEdited.current = false;
    initializedSessionDate.current = null;
    navigationGuard.markUnsaved();
    setSelectedGame(null); setSelectedExpansions([]); setPlayerState([]);
    setLocation(""); setDuration(emptyDuration); setComments("");
    setPersonalRating(undefined); setRatingDeferred(false); setNotes(""); setTags(""); setPendingPhotos([]);
    setUnofficialMode(null); setUnofficialJustification("");
    setSavedMatch(null); setFailedPhotos([]); setScoresEnabled(false);
    setMatchDate(isSessionMatch && session ? initialSessionMatchDate(session, new Date()) : new Date());
    setCompetitiveResult("Win"); setSharedVictoryAllowed(false);
    setShowDetails(false); setShowResultErrors(false); setShowRatingErrors(false); setDatePicker(null); setTeamResult(null);
    setPicked(null); setNotice(null); setEditingWhen(false);
    setSearching(false); setGameMode("multiplayer"); setSoloResult("none"); setStep(0); setRequestId(newRequestId());
  };

  const handleSubmit = async () => {
    if (submittedMatch.current || submitting.current) return;
    if (!selectedGame) return Alert.alert(t("validation.errorTitle"), t("validation.selectGame"));
    if (playerState.length === 0) return Alert.alert(t("validation.errorTitle"), t("validation.addPlayer"));
    if (currentUserForSelector && !playerState.some(p => p.id === currentUserForSelector.id))
      return Alert.alert(t("validation.errorTitle"), t("selector.participationRequired"));
    if (!validateParticipants()) { setStep(0); return; }
    if (!validateResult()) { setStep(1); return; }
    if (!validateRatingDate()) return;

    const winnerId = result === "Win" && !isCooperative ? isSolo ? currentUser?.id : resultPlayerIds.length === 1 ? resultPlayerIds[0] : undefined : undefined;
    let players: MatchFormData["players"];
    try {
      players = toMatchPlayerDto(scoresEnabled ? playerState : playerState.map(p => ({ ...p, score: "" })));
    } catch (failure) {
      return Alert.alert(t("validation.errorTitle"), (failure as Error).message);
    }
    const payload: MatchFormData = draftToForm(draft, {
      scoresEnabled,
      location: location.trim() || undefined,
      ...durationPayload(duration),
      scoreSummary: comments.trim() || undefined,
      // Scores come with the players here (the quick registration has none).
      players: players.map(p => ({ ...p, isWinner: outcomeFor(p.userId) === "Win", outcome: outcomeFor(p.userId) })),
      winnerId,
      personalRating: ratingDeferred ? undefined : personalRating,
      ratingDeferred: ratingDeferred || undefined,
      notes: notes.trim() || undefined,
      tags: tags.trim() || undefined,
      unofficialModeJustification: isUnofficial ? unofficialJustification : undefined,
      ...(campaign ? { campaignId: campaign.id, addToCampaign: true, campaignSessionTitle: encounterTitle.trim() || undefined } : {}),
    });

    submitting.current = true;
    try {
      const created = await submitMatch(payload);
      if (!created) return;
      submittedMatch.current = created;
      setSavedMatch(created);
      const failed: string[] = [];
      setUploadingPhotos(true);
      try {
        for (const uri of pendingPhotos) {
          try { await matchService.uploadJournalPhoto(created.id, uri); }
          catch { failed.push(uri); }
        }
      } finally { setUploadingPhotos(false); }
      setFailedPhotos(failed);
    } finally { submitting.current = false; }
  };

  const retryPhotos = async () => {
    if (!submittedMatch.current || photoBusy.current || uploadingPhotos) return;
    photoBusy.current = true;
    setUploadingPhotos(true);
    const remaining: string[] = [];
    try {
      for (const uri of failedPhotos) {
        try { await matchService.uploadJournalPhoto(submittedMatch.current.id, uri); }
        catch { remaining.push(uri); }
      }
      setFailedPhotos(remaining);
    } finally { photoBusy.current = false; setUploadingPhotos(false); }
  };

  const returnToSession = () => {
    if (uploadingPhotos || photoBusy.current) return;
    if (onRegistered) onRegistered();
    else if (sessionId) router.dismissTo({ pathname: "/games/sessions/[id]", params: { id: sessionId } });
    else if (campaign) router.dismissTo({ pathname: "/games/campaigns/[id]", params: { id: campaign.id } } as never);
  };

  if (savedMatch) return <View style={styles.screen}>
    <ScreenHeader title={t("success.savedTitle")} appearance="refresh" subtitle={session?.name ?? campaign?.name}
      onLeftPress={isSessionMatch || campaign ? returnToSession : navigationGuard.cancel} />
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.stack}>
        <MatchSummary match={savedMatch} />
        {uploadingPhotos && <Text style={type.caption}>{t("photos.uploading")}</Text>}
        {!uploadingPhotos && failedPhotos.length > 0 && <View style={{ gap: space.sm }}>
          <Text style={type.caption}>{t("success.photosFailed", { count: failedPhotos.length })}</Text>
          <Button title={t("success.retryPhotos")} variant="secondary" onPress={retryPhotos} />
        </View>}
        <Button variant="primary" title={t(isSessionMatch ? "sessions.backToSession" : campaign ? "campaignEncounter.back" : "form.newMatch")} disabled={uploadingPhotos}
          onPress={isSessionMatch || campaign ? returnToSession : () => { if (onRegistered) onRegistered(); else clearAll(); }} />
        <Button title={t("success.viewMatch")} variant="secondary" disabled={uploadingPhotos}
          onPress={() => router.push({ pathname: "/games/matches/[id]", params: { id: savedMatch.id, originSessionId: sessionId } })} />
      </View>
    </ScrollView>
  </View>;

  if (isSessionMatch && sessionLoading)
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (isSessionMatch && !sessionLoading && !session)
    return <View style={styles.screen}><EmptyState icon="alert-circle-outline" title={t("session.notFoundTitle")} message={t("session.notFoundDescription")} /></View>;
  if (isSessionMatch && session && !sessionIsActive) {
    // An ended session never becomes active again: say when it ended and where the match can still be recorded.
    const upcoming = session.status === "Upcoming";
    const when = upcoming
      ? session.scheduledStartDate && t("sessions.end.starts", { date: formatDateTime(session.scheduledStartDate, i18n.language) })
      : session.endDate && t(session.closedAutomatically ? "sessions.end.endedAuto" : "sessions.end.ended", { date: formatDateTime(session.endDate, i18n.language) });
    return <View style={styles.screen}><EmptyState icon="calendar-outline" title={upcoming ? t("session.upcomingTitle") : t("session.closedTitle")}
      message={[when, upcoming ? t("session.inactiveDescription") : t("session.closedDescription")].filter(Boolean).join("\n")} /></View>;
  }
  if (isSessionMatch && session && (acceptedSessionPlayers.length === 0 || !currentUserForSelector))
    return <View style={styles.screen}><EmptyState icon="account-outline" title={t(currentUserForSelector ? "session.noAcceptedTitle" : "session.notEligibleTitle")}
      message={t(currentUserForSelector ? "session.noAcceptedDescription" : "session.notEligibleDescription")} /></View>;

  const modeLabel = getModeLabel(gameMode) + (isUnofficial ? ` · ${t("header.unofficialBadge")}` : "");
  const noticeBar = notice && <View style={styles.notice} accessibilityLiveRegion="polite">
    <Glyph name="information-outline" size={20} color={colors.info} />
    <Text style={[type.caption, styles.flex, { color: colors.text }]}>{notice.kind === "mode" ? t("modeNotice.mode", { mode: getModeLabel(notice.mode!) }) : t("modeNotice.result")}</Text>
    <Button size="sm" variant="plain" title={t("modeNotice.undo")} onPress={undo} />
  </View>;
  const sameDay = matchDate.toDateString() === new Date().toDateString();
  // «Hoje · qua., 15 out. 2026 · 21:30»: composed from parts so every engine shows the short month name.
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" }).format(matchDate);
  const month = new Intl.DateTimeFormat(locale, { month: "short" }).format(matchDate);
  const whenText = [sameDay ? t("when.today") : null, `${weekday} ${matchDate.getDate()} ${month} ${matchDate.getFullYear()}`.replace(/^(\S+?),?\s/, "$1, "),
    matchDate.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ");
  const nameOf = (p: PlayerState) => p.id === currentUser?.id ? t("quick.you") : p.username || t("sessions.playerNameUnavailable");
  const winnersText = playerState.filter(p => p.isWinner).map(nameOf).join(", ");
  const resultText = isSolo ? t(result === "Win" ? "result.iWon" : result === "Loss" ? "result.iLost" : result === "Draw" ? "result.draw" : "result.undefined")
    : isCooperative ? t(result === "Win" ? "result.weWon" : result === "Loss" ? "result.weLost" : result === "Draw" ? "result.draw" : "result.undefined")
    : result === "Undefined" ? t("result.undefined") : result === "Draw" ? t("outcomes.tiedNamed", { name: winnersText })
    : resultPlayerIds.length > 1 ? t("outcomes.winnersNamed", { name: winnersText })
    : `${t("summary.winner")}: ${winnersText || "—"}`;
  const competitive = !isSolo && !isCooperative;
  const resultKind = isSolo ? "solo" : isCooperative ? "cooperative" : "competitive";

  const footer = <View style={styles.footer}>
    {step === LAST && !!error && <Text style={[type.caption, { color: colors.danger }]} accessibilityRole="alert">{existingMatchId ? t("form.savedWithOtherData") : error}</Text>}
    {step === LAST && !!existingMatchId && <Button size="sm" variant="plain" title={t("form.openSavedMatch")} iconEnd="chevron-right"
      onPress={() => { navigationGuard.allowExit(); router.replace({ pathname: "/games/matches/[id]", params: { id: existingMatchId } } as never); }} />}
    <View style={styles.navRow}>
      <View style={styles.next}>
        {step < LAST
          ? <Button variant="primary" title={t("navigation.continue")} onPress={goNext} disabled={!canGoNext()} loading={resolvingGame} />
          : <Button variant="primary" title={uploadingPhotos ? t("photos.uploading") : t("navigation.save")} onPress={handleSubmit} loading={loading || uploadingPhotos} />}
      </View>
    </View>
  </View>;

  const context = step > 0 && selectedGame && <Text style={type.caption} numberOfLines={2}>{`${selectedGame.name} · ${modeLabel}`}</Text>;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView ref={scrollRef} keyboardDismissMode="on-drag" contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        <View style={styles.page}>
          {/* Step 1: «Cancelar». Later steps: «‹ previous step» on the left, ✕ «Cancelar registo» on the right. */}
          {step === 0
            ? <ScreenHeader mode="cancel" title={t(campaign ? "campaignEncounter.title" : "header.registerMatch")} subtitle={session?.name ?? campaign?.name} onLeftPress={navigationGuard.cancel} />
            : <ScreenHeader title={t(campaign ? "campaignEncounter.title" : "header.registerMatch")} subtitle={session?.name ?? campaign?.name}
              leftLabel={steps[step - 1]} leftAccessibilityLabel={t("navigation.backTo", { step: steps[step - 1] })} onLeftPress={goPrev}
              rightIcon="close" rightAccessibilityLabel={t("navigation.cancelRegistration")} onRightPress={navigationGuard.cancel} />}
          <ProgressBar current={step} labels={steps} />
          {context}

          {/* ══ 1 · Partida: jogo, modo, expansões, quem jogou ══ */}
          {step === 0 && <>
            <Section title={t("quick.game")} action={campaign ? undefined : <Button size="sm" variant="plain" icon="magnify" title={t("quick.search")} onPress={openSearch} />}>
              {campaign && selectedGame ? <GameSummaryCard game={selectedGame} />
                : <GameStrip library={library} loading={libraryLoading} failed={!!libraryError} offline={libraryOffline} onRetry={() => { void reloadLibrary(); }} selected={selectedGame} onPick={chooseGame} />}
              {campaign ? <Note>{t("campaignEncounter.gameFixed")}</Note> : !!selectedGame && !selectedOwned && <Note>{t("picker.notOwnedNote")}</Note>}
              {campaign && <Field label={t("campaignEncounter.titleLabel")} placeholder={t("campaignEncounter.titlePlaceholder")} value={encounterTitle}
                onChangeText={setEncounterTitle} maxLength={200} help={t("campaignEncounter.titleHelp")} />}
            </Section>

            {selectedGame && <>
            {!selectedGame.isExpansion && <Section title={t("picker.expansionsUsed")}>
              <ExpansionsField options={expansionOptions} external={expansionsExternal} onRetry={() => setExpansionsAttempt(n => n + 1)}
                selected={selectedExpansions} onChange={setSelectedExpansions} owned={ownedExpansion} />
              {!selectedExpansions.length && ownedExpansions.length > 0 &&
                <Note>{t("picker.ownedExpansionsQuestion", { count: ownedExpansions.length, names: ownedExpansions.map(e => e.name).join(", ") })}</Note>}
            </Section>}

            <Section title={t("modes.sectionTitle")}>
              {modeItems.length > 1
                ? <Segmented role="button" value={gameMode} onChange={handleModePress} items={modeItems.map(m => ({ key: m, label: getModeLabel(m) }))} />
                : <Note>{t("quick.modeCatalog", { mode: getModeLabel(gameMode) })}</Note>}
              {isUnofficial ? <View style={styles.warning}>
                <Badge label={t("header.unofficialBadge")} tone="pending" />
                <Text style={[type.caption, { color: colors.pendingText }]}>{t("modes.unofficialWarning", { justification: unofficialJustification })}</Text>
              </View> : <Note>{[officialModes.length > 1 ? t("modes.chooseMode") : null, isSessionMatch ? t("form.sessionNoSolo") : null,
                selectedGame.minPlayers || selectedGame.maxPlayers ? t("modes.playersRange", { min: selectedGame.minPlayers ?? 1, max: selectedGame.maxPlayers ?? selectedGame.minPlayers }) : null].filter(Boolean).join(" · ")}</Note>}
              {otherModes.length > 0 && <View style={styles.inline}><Button size="sm" variant="plain" title={t("modes.other")} iconEnd="chevron-right" onPress={openOtherMode} /></View>}
              {noticeBar}
            </Section>

            <Section title={t("quick.players")}>
              {isSolo ? <Note>{t("quick.soloOnly")}</Note> : !isSessionMatch && friendsLoading ? <ActivityIndicator color={colors.primary} />
                : <PlayerTokens me={currentUserForSelector} pool={pool} players={playerState} onToggle={togglePerson} tint={tint} />}
              {!isSolo && <Note>{t(isSessionMatch ? "form.sessionPlayersHint" : campaign ? "campaignEncounter.playersHint" : "form.quickPlayersHint")}</Note>}
            </Section>

            <DialogSurface visible={showUnofficialModal} onRequestClose={handleCancelUnofficial}>
              <Text style={type.head} accessibilityRole="header">{t("modes.modalTitle")}</Text>
              <View style={styles.chips}>
                {otherModes.map(m => <Chip key={m} label={getModeLabel(m)} selected={pendingUnofficialMode === m} onPress={() => setPendingUnofficialMode(m)}
                  accessibilityRole="radio" accessibilityState={{ selected: pendingUnofficialMode === m }} />)}
              </View>
              <Text style={type.caption}>
                {t("modes.modalBeforeMode")}<Text style={[type.caption, strong]}>{pendingUnofficialMode ? getModeLabel(pendingUnofficialMode) : "…"}</Text>{t("modes.modalAfterMode")}
                <Text style={[type.caption, strong, { color: colors.danger }]}>{t("modes.modalRankingWarning")}</Text>
              </Text>
              <Field label={t("modes.reasonLabel")} value={unofficialJustification} onChangeText={setUnofficialJustification} placeholder={t("modes.reasonPlaceholder")}
                multiline maxLength={200} style={styles.multiline} textAlignVertical="top" help={`${unofficialJustification.length}/200`} />
              <View style={styles.navRow}>
                <View style={styles.back}><Button title={t("modes.cancel")} onPress={handleCancelUnofficial} /></View>
                <View style={styles.back}><Button variant="primary" title={t("modes.useAnyway")} onPress={handleConfirmUnofficial}
                  disabled={!pendingUnofficialMode || unofficialJustification.trim().length < 5} /></View>
              </View>
            </DialogSurface>
            </>}
          </>}

          {/* ══ 2 · Resultado ══ */}
          {step === 1 && <>
            {noticeBar}
            <Section title={t(competitive ? "quick.whoWon" : "quick.howWent")}>
              <ResultChoices kind={resultKind} value={result} onChange={value => {
                if (isSolo) setSoloResult(value === "Win" ? "player_win" : value === "Loss" ? "game_win" : value === "Draw" ? "draw" : "none");
                else if (isCooperative) setTeamResult(value === "Win" ? "win" : value === "Loss" ? "loss" : value === "Draw" ? "draw" : null);
                else changeCompetitiveResult(value as "Win" | "Draw" | "Undefined");
              }} />
              {competitive && result !== "Undefined" && <Note>{t(result === "Draw" ? "quick.tapTied" : "result.tapWinners")}</Note>}
            </Section>
            <Section title={t("review.scores")}>
              <MatchResultFields players={playerState} onChange={setPlayerState} scoresEnabled={scoresEnabled} onScoresEnabled={setScoresEnabled} tint={tint} nameOf={nameOf}
                selection={competitive && result !== "Undefined" ? (result === "Draw" ? "tied" : "winner") : null} outcomeFor={outcomeFor} showErrors={showResultErrors} />
              {competitive && result !== "Undefined" && showResultErrors && resultPlayerIds.length < (result === "Draw" ? 2 : 1) &&
                <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>{t(result === "Draw" ? "outcomes.twoDrawPlayers" : "validation.selectWinner")}</Text>}
              {competitive && result === "Win" && resultPlayerIds.length > 1 && <View style={styles.shared}>
                <Text style={[type.caption, { color: colors.pendingText }]}>{t("result.shared")}</Text>
                <TouchableOpacity accessibilityRole="checkbox" accessibilityLabel={t("result.sharedConfirm")} accessibilityState={{ checked: sharedVictoryAllowed }} onPress={() => setSharedVictoryAllowed(v => !v)} style={styles.rowButton}>
                  <Glyph name={sharedVictoryAllowed ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={colors.primary} />
                  <Text style={[type.body, strong, styles.flex]}>{t("result.sharedConfirm")}</Text>
                </TouchableOpacity>
              </View>}
              <Note>{t("result.explain")}</Note>
            </Section>
          </>}

          {/* ══ 3 · Detalhes: o que foi escolhido, quando e onde, duração, avaliação, notas ══ */}
          {step === 2 && selectedGame && <>
            <List>
              <Row first title={t("review.game")} subtitle={[encounterTitle.trim() || null, selectedGame.name, modeLabel, selectedExpansions.length ? t("summary.withExpansions", { names: selectedExpansions.map(e => e.name).join(", ") }) : null, playerState.map(nameOf).join(", ")].filter(Boolean).join(" · ")} onPress={() => setStep(0)}
                accessibilityLabel={t("review.fixLabel", { section: t("review.game") })} />
              <Row title={t("review.result")} subtitle={[resultText, scoresEnabled ? t("form.withScores") : null].filter(Boolean).join(" · ")} onPress={() => setStep(1)}
                accessibilityLabel={t("review.fixLabel", { section: t("review.result") })} />
            </List>

            <Section title={t("when.title")}>
              <View style={styles.rowButton}>
                <View style={styles.flex}><Text style={[type.body, strong]}>{whenText}</Text></View>
                <Button size="sm" variant="plain" title={editingWhen ? t("when.done") : t("when.edit")} accessibilityLabel={t("when.editLabel")} onPress={() => setEditingWhen(v => !v)} />
              </View>
              {editingWhen && <MatchDateFields value={matchDate} locale={locale} picker={datePicker} onPickerChange={setDatePicker}
                onChange={date => { matchDateEdited.current = true; setMatchDate(date); }} />}
            </Section>

            <DurationField value={duration} onChange={setDuration} showError={showRatingErrors} />
            <RatingControl value={personalRating} onChange={setPersonalRating} showError={showRatingErrors} note={t("rating.closedOnSave")}
              deferred={ratingDeferred} onDefer={setRatingDeferred} />

            <List>
              <Row first title={t("details.optionalTitle")} subtitle={showDetails ? undefined : t("details.optionalSubtitle")}
                end={showDetails ? "collapse" : "expand"} onPress={() => setShowDetails(v => !v)} />
            </List>
            {showDetails && <View style={styles.stack}>
              <Field label={t("details.locationLabel")} placeholder={t("details.locationPlaceholder")} value={location} onChangeText={setLocation} />
              <Field label={t("details.commentsLabel")} placeholder={t("details.commentsPlaceholder")} value={comments} onChangeText={setComments} multiline style={styles.multiline} textAlignVertical="top" />
              <Field label={t("details.notesLabel")} placeholder={t("details.notesPlaceholder")} value={notes} onChangeText={setNotes} multiline style={styles.multiline} textAlignVertical="top" />
              <Field label={t("details.tagsLabel")} placeholder={t("details.tagsPlaceholder")} value={tags} onChangeText={setTags} />
              {tags.trim() !== "" && <View style={styles.chips}>{tags.split(",").filter(tag => tag.trim()).map((tag, i) => <Badge key={i} label={`#${tag.trim()}`} tone="primary" />)}</View>}
              <Text style={[type.body, strong]}>{t("photos.label")}{pendingPhotos.length > 0 ? ` · ${pendingPhotos.length}/${MAX_PHOTOS}` : ""}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {pendingPhotos.map((uri, pi) => <View key={pi} style={styles.photoThumbWrap}>
                  <Image source={{ uri }} style={styles.photoThumb} />
                  <TouchableOpacity style={styles.photoRemoveBtn} accessibilityRole="button" accessibilityLabel={t("photos.remove")} onPress={() => handleRemovePendingPhoto(uri)}>
                    <Glyph name="close" size={14} color={media.on} />
                  </TouchableOpacity>
                </View>)}
                {pendingPhotos.length < MAX_PHOTOS && <TouchableOpacity style={styles.photoAddBtn} accessibilityRole="button" accessibilityLabel={t("photos.add")} onPress={handlePickPendingPhoto} activeOpacity={0.8}>
                  <Glyph name="camera-plus-outline" size={22} color={colors.primary} />
                  <Text style={[type.caption, strong, { color: colors.primary }]}>{t("photos.add")}</Text>
                </TouchableOpacity>}
              </ScrollView>
              <Note>{t("photos.hint")}</Note>
            </View>}
          </>}
        </View>
      </ScrollView>
      {footer}
      <Sheet visible={searching} title={t("quick.searchTitle")} onClose={() => setSearching(false)} closeLabel={t("navigation.back")} minHeight={520}
        left={{ label: i18n.t("navigation:cancel"), onPress: () => setSearching(false) }}
        right={{ label: t("quick.choose"), bold: true, disabled: !picked || resolvingGame, onPress: () => { void confirmPick(); } }}>
        <GamePicker value={picked} onPick={p => { setPicked(p); setPickError(false); }} />
        {pickError && <Text style={[type.caption, { color: colors.danger }]}>{t("picker.notFound")}</Text>}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

/* ── Sub-components ── */

function ProgressBar({ current, labels }: { current: number; labels: readonly string[] }) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const caption = t("form.stepOf", { current: current + 1, total: labels.length, label: labels[current] });
  return <View style={styles.progress} accessible accessibilityRole="progressbar" accessibilityLabel={caption} accessibilityValue={{ min: 1, max: labels.length, now: current + 1 }}>
    <View style={styles.progressTrack}>{labels.map((label, i) => <View key={label} style={[styles.progressSegment, i <= current && styles.progressDone]} />)}</View>
    <Text style={type.caption}>{caption}</Text>
  </View>;
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: space.lg, paddingBottom: space.xl, backgroundColor: colors.background },
  page: { backgroundColor: colors.background, gap: space.xl },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background },
  stack: { gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  inline: { flexDirection: "row", marginTop: -space.xs },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  warning: { gap: space.xs, alignItems: "flex-start" },
  notice: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingLeft: space.md, paddingVertical: space.xs, borderRadius: radius.control, backgroundColor: colors.infoSoft },
  shared: { gap: space.xs, padding: space.md, borderRadius: radius.control, backgroundColor: colors.pendingSoft },
  rowButton: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: touch },
  multiline: { minHeight: 88 },
  progress: { gap: 6, marginTop: -space.md },
  progressTrack: { flexDirection: "row", gap: 4 },
  progressSegment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.field },
  progressDone: { backgroundColor: colors.primary },
  pickbar: { flexDirection: "row", alignItems: "center", gap: space.sm },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.line, gap: space.xs },
  navRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm },
  back: { flex: 1, minWidth: 110 },
  next: { flex: 2, minWidth: 140 },
  photoThumb: { width: 96, height: 96, borderRadius: radius.control, backgroundColor: colors.track },
  photoThumbWrap: { position: "relative", marginRight: space.md },
  photoRemoveBtn: { position: "absolute", top: 0, right: 0, width: touch, height: touch, borderRadius: touch / 2, alignItems: "center", justifyContent: "center", backgroundColor: media.strong },
  photoAddBtn: { width: 96, height: 96, borderRadius: radius.control, alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: colors.primarySoft },
}));
