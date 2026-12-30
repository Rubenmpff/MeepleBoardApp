/**
 * Factual summary of a match, the same for everyone who can see it: game, date, mode,
 * result, players with outcomes and scores, and the shared summary. Participants also
 * see «A tua avaliação» right after the result: once given it is closed, with the private note and publishing as
 * secondary actions; before that, «Avaliar». The note opens the diary on the private field. «Avaliações da partida: 2 de 3 ↓»
 * moves this page down to «Outros jogadores» (approved 18/10/2026): the other players' rating, tags and photos — never
 * their notes — open in a sheet, and «Fotografias da partida» gathers everyone's photos with their author. The diary only
 * holds your own. The duration shows how it was obtained; the match creator can correct it (same permission as editing the match).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, LayoutChangeEvent, ScrollView, ScrollViewInstance, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { SafeAreaView } from "react-native-safe-area-context";
import friendRankingsService from "@/src/features/games/friend-rankings/service";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenState from "@/src/ui/ScreenState";
import ScreenScroll from "@/src/ui/Screen";
import { Avatar, Card, Glyph, Row, Section, Button, List, LeadIcon, Badge, icons } from "@/src/ui/components";
import Sheet from "@/src/ui/Sheet";
import { colors, personTints, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDateTime, formatDuration } from "@/src/ui/format";
import { ROUTES } from "@/src/constants/routes";
import { RootState } from "@/src/store/store";
import GameCover from "@/src/ui/GameCover";
import { matchResultText } from "../../sessions/utils/matchResultKey";
import matchService from "../services/matchService";
import DurationField from "../components/DurationField";
import { ExpansionsField, ExpansionOption, toExpansionOptions } from "../components/ExpansionChips";
import type { ExternalReach } from "../../catalog/services/gameService";
import gameService from "../../catalog/services/gameService";
import experienceService from "@/src/features/games/experiences/services/experienceService";
import { Publication } from "@/src/features/games/experiences/types/Experience";
import { JournalEntry } from "@/src/features/games/campaigns/types/Campaign";
import { checkDuration, DurationDraft, draftFrom, durationPayload, emptyDuration } from "../utils/matchDuration";
import { MatchDto } from "../types/MatchForm";
import JournalPhoto from "../../journal/components/JournalPhoto";
import ReasonReportSheet from "@/src/features/friends/components/ReasonReportSheet";
import communityService from "@/src/features/friends/services/communityService";
import { PHOTO_REPORT_REASONS } from "@/src/features/friends/types/Community";

export default function MatchDetailScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const { id, originSessionId } = useLocalSearchParams<{ id: string; originSessionId?: string }>();
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const backToOrigin = () => {
    if (router.canGoBack()) router.back();
    else if (originSessionId) router.replace({ pathname: "/games/sessions/[id]", params: { id: originSessionId } });
    else router.replace(ROUTES.HOME as never);
  };

  const [match, setMatch] = useState<MatchDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [editingDuration, setEditingDuration] = useState(false);
  const [durationDraft, setDurationDraft] = useState<DurationDraft>(emptyDuration);
  const [savingDuration, setSavingDuration] = useState(false);
  const [durationError, setDurationError] = useState(false);
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [publication, setPublication] = useState<Publication | null>(null);
  // New state goes after the existing state.
  const [viewingPlayer, setViewingPlayer] = useState<string | null>(null);
  const [viewingPhoto, setViewingPhoto] = useState<{ url: string; name: string; mine: boolean } | null>(null);
  const [reportingPhoto, setReportingPhoto] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Where «Outros jogadores» is right now: measured on every layout (the rating card and photos arrive later and push it down).
  const othersY = useRef<number | null>(null);
  const scrollWhenMeasured = useRef(false);
  const firstFocus = useRef(true);
  const [friendRankingsAvailable,setFriendRankingsAvailable]=useState(false);
  // Correcting the expansions used (creator only): the game's compatible expansions and the choice being edited.
  const [expansionOptions, setExpansionOptions] = useState<ExpansionOption[] | null>(null);
  const [expansionsExternal, setExpansionsExternal] = useState<ExternalReach>("off");
  const [expansionDraft, setExpansionDraft] = useState<ExpansionOption[] | null>(null);
  const [savingExpansions, setSavingExpansions] = useState(false);
  const [expansionsError, setExpansionsError] = useState(false);
  useEffect(()=>{let active=true;friendRankingsService.available().then(v=>{if(active)setFriendRankingsAvailable(v)});return()=>{active=false}},[]);

  const load = useCallback(async () => {
    if (!id) return;
    setNotFound(false); setLoadError(false); setLoading(true);
    try {
      const data = await matchService.getById(id); if (!data) setNotFound(true); setMatch(data);
      // The diary of a participant: own rating and the discreet count; failures leave the card out.
      matchService.getJournalEntries(id).then(setEntries).catch(() => setEntries(null));
      experienceService.getMine(id).then(setPublication).catch(() => setPublication(null));
    }
    catch { setLoadError(true); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  // Coming back from the diary or the publishing screen: the note, the rating and what is published change there.
  // Quietly, without the loading state (the page keeps its place); a failed refresh keeps what is on screen.
  const refresh = useCallback(() => {
    if (!id) return;
    matchService.getById(id).then(data => { if (data) setMatch(data); }).catch(() => {});
    matchService.getJournalEntries(id).then(setEntries).catch(() => {});
    experienceService.getMine(id).then(setPublication).catch(() => {});
  }, [id]);
  useFocusEffect(useCallback(() => {
    if (firstFocus.current) { firstFocus.current = false; return; }
    refresh();
  }, [refresh]));

  const header = <View style={styles.header}><ScreenHeader title={t("ui.detailsTitle")} leftAccessibilityLabel={t("ui.back")} onLeftPress={backToOrigin} /></View>;
  if (loading) return <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>{header}<ScreenState loading message={t("ui.loading")} /></SafeAreaView>;
  if (loadError || notFound || !match) {
    return <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>{header}
      <ScreenState error={loadError} message={t(loadError ? "ui.loadError" : "ui.notFound")} onRetry={load} retryLabel={t("ui.retry")} />
    </SafeAreaView>;
  }

  const players = [...match.players].sort((a, b) => (a.rankPosition ?? 99) - (b.rankPosition ?? 99));
  const tint = personTints(players.map(p => p.userId), currentUser?.id);
  const isMine = (userId: string) => userId === currentUser?.id;
  const won = (p: (typeof players)[number]) => (match.result != null ? p.outcome === "Win" : p.isWinner);
  const participant = players.some(p => isMine(p.userId));
  const mode = match.gameMode ? t(match.gameMode === "SOLO" ? "modes.solo" : match.gameMode === "COOPERATIVE" ? "modes.cooperative" : "modes.multiplayer") : t("outcomes.modeUnknown");
  const facts = [formatDateTime(match.matchDate, i18n.language), mode, match.location || null].filter(Boolean).join(" · ");
  const myEntry = entries?.find(e => e.userId === currentUser?.id);
  // Your rating only: your diary, or an old rating stored on a match you registered (the API decides). Zero is a rating.
  const ownRating = myEntry?.personalRating ?? match.personalRating ?? null;
  const rated = ownRating != null;
  const ratedCount = (entries ?? []).filter(e => e.personalRating != null && players.some(p => p.userId === e.userId)).length;
  const value = rated ? new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(ownRating!) : null;
  const openJournal = () => router.push({ pathname: ROUTES.MATCH_JOURNAL, params: { id: match.id } } as never);
  const openNote = () => router.push({ pathname: ROUTES.MATCH_JOURNAL, params: { id: match.id, focus: "note" } } as never);
  const scrollToOthers = () => {
    if (othersY.current == null) { scrollWhenMeasured.current = true; return; }
    scrollRef.current?.scrollTo({ y: Math.max(0, othersY.current - space.sm), animated: true });
  };
  const onOthersLayout = (e: LayoutChangeEvent) => {
    othersY.current = e.nativeEvent.layout.y;
    if (scrollWhenMeasured.current) { scrollWhenMeasured.current = false; scrollToOthers(); }
  };
  const others = players.filter(p => !isMine(p.userId));
  const entryOf = (userId: string) => entries?.find(e => e.userId === userId && players.some(p => p.userId === e.userId));
  // Everyone's photos, each with its author; yours say «Tu» and are not reported from here.
  const gallery = players.flatMap(p => (entryOf(p.userId)?.photoUrls ?? []).map(url => ({ url, mine: isMine(p.userId), name: p.userName ?? t("players.player") })));
  const viewed = viewingPlayer ? others.find(p => p.userId === viewingPlayer) : undefined;
  const viewedEntry = viewed ? entryOf(viewed.userId) : undefined;
  // What is in the community now, as one line («Avaliação com o teu nome · 1 fotografia»); null when nothing is published.
  const publishedPhotos = (publication?.photos ?? []).filter(f => !f.hidden).length;
  const publishLine = publication?.hidden ? t("diary.hidden")
    : [publication?.showRating ? t("diary.publishedRating") : null, publication?.commentPublished ? t("diary.publishedComment") : null,
      publishedPhotos ? t("detailCard.photoCount", { count: publishedPhotos }) : null].filter(Boolean).join(" · ") || null;
  const isCreator = !!currentUser?.id && match.creatorId === currentUser.id;
  const method = match.durationMethod;
  const durationText = method === "Pending" ? t("duration.pending") : method === "Unknown" ? t("duration.reviewUnknown") : typeof match.durationInMinutes === "number"
    ? t("duration.review", { value: match.durationInMinutes > 0 ? formatDuration(match.durationInMinutes, i18n.language) : formatDuration(0, i18n.language),
      method: t(method === "Measured" ? "duration.reviewMeasured" : method === "Estimated" ? "duration.reviewEstimated" : "duration.reviewNotStated") })
    : t("duration.none");
  const draftCheck = checkDuration(durationDraft);
  const canSave = !savingDuration && (draftCheck.state === "unknown" || (draftCheck.state === "value" && (!draftCheck.unusual || durationDraft.confirmed)));
  const openDuration = () => { setDurationDraft(draftFrom(match.durationInMinutes, match.durationMethod ?? null)); setDurationError(false); setEditingDuration(true); };
  const usedExpansions: ExpansionOption[] = (match.expansions ?? []).map(e => ({ id: e.id, name: e.name }));
  const loadExpansionOptions = () => {
    setExpansionOptions(null);
    gameService.getMatchExpansionOptions(match.gameId)
      .then(({ expansions, external }) => { setExpansionOptions(toExpansionOptions(expansions)); setExpansionsExternal(external); })
      .catch(() => { setExpansionOptions([]); setExpansionsExternal("unavailable"); });
  };
  const openExpansions = () => { setExpansionsError(false); setExpansionDraft(usedExpansions); loadExpansionOptions(); };
  const saveExpansions = async () => {
    if (!expansionDraft || savingExpansions) return;
    setSavingExpansions(true); setExpansionsError(false);
    try { await matchService.updateExpansions(match.id, expansionDraft); setExpansionDraft(null); await load(); }
    catch { setExpansionsError(true); }
    finally { setSavingExpansions(false); }
  };
  const saveDuration = async () => {
    if (!canSave) return;
    const payload = durationPayload(durationDraft);
    setSavingDuration(true); setDurationError(false);
    try {
      await matchService.updateDuration(match.id, payload.durationInMinutes ?? null, payload.durationMethod ?? null);
      setEditingDuration(false); await load();
    } catch { setDurationError(true); }
    finally { setSavingDuration(false); }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      {header}
      <ScreenScroll ref={scrollRef} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <GameCover uri={match.gameImageUrl} size={96} />
          <View style={styles.heroText}>
            <Text style={type.title}>{match.gameName}</Text>
            <Text style={type.caption}>{facts}</Text>
            <TouchableOpacity style={styles.link} accessibilityRole="button" accessibilityLabel={t("ui.viewGame")} onPress={() => router.push({ pathname: ROUTES.GAME_DETAILS, params: { id: match.gameId } } as never)}>
              <Text style={[type.body, strong, { color: colors.primary }]}>{t("ui.viewGame")}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {participant && entries && <RatingCard rated={rated} value={value} notes={myEntry?.notes ?? null} publishLine={publishLine} hidden={!!publication?.hidden}
          ratedCount={ratedCount} total={players.length} onOpenJournal={openJournal} onOpenNote={openNote} onShowOthers={scrollToOthers} onPublish={() => router.push({ pathname: ROUTES.MATCH_PUBLISH, params: { id: match.id } } as never)} />}

        {/* «Resultado»: the result as recorded (shared victory, tie, «não definido», older record) and each player with their colour. */}
        <Section title={t("result.title")} note={t("players.count", { count: players.length })}>
          <View style={styles.summary}>
            <Glyph name={players.some(won) ? icons.winner : icons.matchFinished} size={20} color={players.some(won) ? colors.pendingIcon : colors.icon} />
            <Text style={[type.body, strong, styles.flex]}>{matchResultText(match, t)}</Text>
          </View>
          <List>
            {players.map((p, index) => <Row key={p.id ?? p.userId} first={index === 0} inset={68} strongTitle
              lead={<View><Avatar name={p.userName ?? "?"} tint={tint(p.userId)} />{won(p) && <View style={styles.winner}><Glyph name="crown" size={12} color={colors.onPrimary} /></View>}</View>}
              title={isMine(p.userId) ? t("players.youNamed", { name: p.userName ?? t("players.player") }) : p.userName ?? t("players.player")}
              subtitle={p.outcome ? t(`outcomes.${p.outcome}`) : t("outcomes.noIndividualResult")}
              value={typeof p.score === "number" ? String(p.score) : undefined}
              accessibilityLabel={[isMine(p.userId) ? t("players.you") : p.userName, p.outcome ? t(`outcomes.${p.outcome}`) : t("outcomes.noIndividualResult"), typeof p.score === "number" ? t("ui.points", { score: p.score }) : null].filter(Boolean).join(", ")} />)}
          </List>
          {isCreator && <Button size="sm" variant="plain" title={t("playersEdit.edit")} iconEnd="chevron-right"
            onPress={() => router.push({ pathname: "/games/matches/[id]/players", params: { id: match.id } } as never)} />}
        </Section>

        {/* «Experiências»: what the players share (ratings, tags, photos), apart from «Jogadores» (results and scores). */}
        {participant && entries && <View onLayout={onOthersLayout} testID="others-section">
          <Section title={t("others.title")}>
            {players.length > 1 && <Text style={type.caption}>{t(rated ? "others.countWithYours" : "others.count", { rated: ratedCount, total: players.length })}</Text>}
            {others.length > 0 && <List>
              {others.map((p, index) => {
                const entry = entryOf(p.userId);
                const summary = sharedSummary(entry, t);
                const name = p.userName ?? t("players.player");
                const rated = entry?.personalRating != null;
                const number = rated ? new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(entry!.personalRating!) : null;
                // Only a row with something shared opens (arrow); the rating alone is already on the row.
                const line = summary ? (rated ? summary : `${t("others.notRated")} · ${summary}`) : rated ? t("others.nothingShared") : t("others.nothing");
                return <Row key={p.userId} first={index === 0} inset={68} strongTitle lead={<Avatar name={name} tint={tint(p.userId)} />} title={name}
                  subtitle={line} value={number ? `${number} / 10` : undefined} onPress={summary ? () => setViewingPlayer(p.userId) : undefined}
                  accessibilityLabel={[name, number ? t("rating.spoken", { value: number }) : null, line].filter(Boolean).join(", ")}
                  accessibilityHint={summary ? t("others.openHint") : undefined} />;
              })}
            </List>}
            <View style={styles.subhead}>
              <Text style={[type.body, strong]} accessibilityRole="header">{t("gallery.title")}</Text>
              {gallery.length > 0 && <Text style={type.caption}>{gallery.length}</Text>}
            </View>
          {gallery.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
            {gallery.map(photo => <TouchableOpacity key={photo.url} accessibilityRole="imagebutton" onPress={() => setViewingPhoto(photo)}
              accessibilityLabel={photo.mine ? t("gallery.openMine") : t("photos.open", { name: photo.name })}>
              <JournalPhoto uri={photo.url} style={styles.galleryPhoto} />
              <View style={styles.author}><Text numberOfLines={1} style={[type.micro, strong, { color: colors.text }]}>{photo.mine ? t("gallery.you") : firstName(photo.name)}</Text></View>
            </TouchableOpacity>)}
          </ScrollView> : <Card padded><Text style={type.caption}>{t("gallery.empty")}</Text></Card>}
          {gallery.length > 0 && <Text style={type.micro}>{t("gallery.footer")}</Text>}
          </Section>
        </View>}

        {/* One list for the facts of the match; the creator corrects duration and expansions from here. */}
        <Section title={t("details.title")}>
          <List>
            <Row first title={durationText} lead={<LeadIcon name={icons.duration} tone={method === "Pending" ? "pending" : "neutral"} />}
              subtitle={isCreator ? t(method === "Pending" ? "duration.add" : "duration.edit") : undefined} onPress={isCreator ? openDuration : undefined}
              detail={method === "Pending" ? <View style={styles.badgeRow}><Badge label={t("history.durationPending")} tone="pending" /></View> : undefined}
              accessibilityLabel={isCreator ? `${durationText}. ${t(method === "Pending" ? "duration.add" : "duration.edit")}` : durationText} />
            {(usedExpansions.length > 0 || isCreator) && <Row title={usedExpansions.length ? usedExpansions.map(e => e.name).join(", ") : t("picker.noExpansions")} lead={<LeadIcon name={icons.expansion} />}
              subtitle={isCreator ? t("expansionsEdit.edit") : t("picker.expansionsUsed")} onPress={isCreator ? openExpansions : undefined} />}
            {!!match.scoreSummary && <Row title={match.scoreSummary} lead={<LeadIcon name={icons.note} />} subtitle={t("ui.summary")} />}
          </List>
        </Section>

        {participant && <Section title={t("details.more")}>
          <List>
            <Row first lead={<LeadIcon name={icons.share} tone="primary" />} title={t("shareCard.open")} subtitle={t("details.shareHint")}
              onPress={() => router.push({ pathname: '/games/matches/[id]/share', params: { id: match.id } } as never)} />
            {friendRankingsAvailable && <Row lead={<LeadIcon name={icons.rankings} tone="info" />} title={i18n.t("friendRankings:confirmTitle")} subtitle={i18n.t("friendRankings:noRating")}
              onPress={() => router.push({ pathname: "/games/friend-rankings/match", params: { id: match.id } } as never)} />}
          </List>
        </Section>}



      </ScreenScroll>
      <Sheet visible={!!expansionDraft} title={t("picker.expansionsUsed")} onClose={() => setExpansionDraft(null)} closeLabel={t("duration.cancel")}
        left={{ label: t("duration.cancel"), onPress: () => setExpansionDraft(null) }}
        right={{ label: t("duration.save"), onPress: saveExpansions, disabled: savingExpansions || expansionOptions === null, bold: true }}>
        <View style={{ gap: space.md }}>
          <ExpansionsField options={expansionOptions === null ? null : [...expansionOptions, ...usedExpansions.filter(u => !expansionOptions.some(o => o.id === u.id))]}
            external={expansionsExternal} onRetry={loadExpansionOptions} selected={expansionDraft ?? []} onChange={setExpansionDraft} />
          <Text style={type.caption}>{t("expansionsEdit.hint")}</Text>
          {expansionsError && <Text style={[type.caption, { color: colors.danger }]}>{t("expansionsEdit.saveError")}</Text>}
        </View>
      </Sheet>
      <Sheet visible={editingDuration} title={t("duration.editTitle")} onClose={() => setEditingDuration(false)} closeLabel={t("duration.cancel")}
        left={{ label: t("duration.cancel"), onPress: () => setEditingDuration(false) }} right={{ label: t("duration.save"), onPress: saveDuration, disabled: !canSave, bold: true }}>
        <View style={{ gap: space.md }}>
          <DurationField value={durationDraft} onChange={setDurationDraft} required={false} />
          {durationError && <Text style={[type.caption, { color: colors.danger }]}>{t("duration.saveError")}</Text>}
        </View>
      </Sheet>
      {/* Another player's experience: what they share with the players (rating, tags, photos). Notes never reach this page. */}
      <Sheet visible={!!viewed} title={viewed ? t("others.sheetTitle", { name: viewed.userName ?? t("players.player") }) : ""} onClose={() => setViewingPlayer(null)} closeLabel={t("photos.close")}
        left={{ label: t("photos.close"), onPress: () => setViewingPlayer(null) }}>
        {viewed && <View style={{ gap: space.md }}>
          <Text style={type.caption}>{viewedEntry?.personalRating != null
            ? t("others.sheetRating", { value: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(viewedEntry.personalRating) }) : t("others.notRated")}</Text>
          {!!viewedEntry?.tags?.trim() && <View style={{ gap: space.xs }}>
            <Text style={type.caption}>{t("others.tags")}</Text>
            <View style={styles.tags}>{splitTags(viewedEntry.tags).map(tag => <Badge key={tag} label={`#${tag}`} tone="primary" />)}</View>
          </View>}
          {!!viewedEntry?.photoUrls?.length && <View style={{ gap: space.xs }}>
            <Text style={type.caption}>{t("others.photos")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
              {viewedEntry.photoUrls.map(url => <TouchableOpacity key={url} accessibilityRole="imagebutton" accessibilityLabel={t("photos.open", { name: viewed.userName ?? t("players.player") })}
                onPress={() => { setViewingPlayer(null); setViewingPhoto({ url, name: viewed.userName ?? t("players.player"), mine: false }); }}>
                <JournalPhoto uri={url} style={styles.galleryPhoto} />
              </TouchableOpacity>)}
            </ScrollView>
          </View>}
        </View>}
      </Sheet>
      <Sheet visible={!!viewingPhoto} title={viewingPhoto ? (viewingPhoto.mine ? t("gallery.viewerMine") : t("photos.viewerOf", { name: viewingPhoto.name })) : t("photos.viewer")}
        onClose={() => setViewingPhoto(null)} closeLabel={t("photos.close")} left={{ label: t("photos.close"), onPress: () => setViewingPhoto(null) }}>
        <View style={{ gap: space.md }}>
          {viewingPhoto && <JournalPhoto uri={viewingPhoto.url} style={styles.photoLarge} />}
          {viewingPhoto && !viewingPhoto.mine && <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("photos.report")} style={styles.reportPhoto}
            onPress={() => { setReportingPhoto(viewingPhoto.url); setViewingPhoto(null); }}>
            <Glyph name="flag-outline" size={20} color={colors.danger} />
            <Text style={[type.body, { color: colors.danger }]}>{t("photos.report")}</Text>
          </TouchableOpacity>}
        </View>
      </Sheet>
      <ReasonReportSheet visible={!!reportingPhoto} title={t("photos.reportTitle")} reasons={PHOTO_REPORT_REASONS} label={r => t(`photos.reasons.${r}`)}
        detailLabel={t("photos.reportDetail")} note={t("photos.reportNote")} cancelLabel={t("photos.cancel")} sendLabel={t("photos.send")}
        onClose={() => setReportingPhoto(null)}
        onSend={async (reason, detail) => { if (!reportingPhoto) return; await communityService.reportPhoto(reportingPhoto, reason, detail); setReportingPhoto(null); Alert.alert(t("photos.reportTitle"), t("photos.reported")); }} />
    </SafeAreaView>
  );
}

/** «A tua avaliação» on the match page: the saved (closed) rating or the call to rate, the personal note and the publication. */
function RatingCard({ rated, value, notes, publishLine, hidden, ratedCount, total, onOpenJournal, onOpenNote, onShowOthers, onPublish }: {
  rated: boolean; value: string | null; notes: string | null; publishLine: string | null; hidden: boolean;
  ratedCount: number; total: number; onOpenJournal: () => void; onOpenNote: () => void; onShowOthers: () => void; onPublish: () => void;
}) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  return <View style={styles.ratingCard}>
    <View style={styles.ratingHead}>
      <Text style={styles.ratingLabel}>{t("detailCard.label")}</Text>
      {rated && <View style={styles.lockBadge}><Glyph name="lock-outline" size={13} color={colors.muted} /><Text style={[type.micro, strong]}>{t("detailCard.saved")}</Text></View>}
    </View>
    <Text style={[styles.ratingValue, !rated && { color: colors.empty }]} accessibilityLabel={value ? t("rating.spoken", { value }) : t("rating.notRated")}>{value ?? "—"}<Text style={styles.ratingScale}> / 10</Text></Text>
    {/* «Guardada» plus who sees it; the rule (it cannot change) stays explicit in the diary and before confirming. */}
    {!rated && <Text style={type.caption}>{t("detailCard.notRated")}</Text>}
    <Text style={type.caption}>{rated ? t("detailCard.visibleShort") : t("detailCard.visibleToPlayers")}</Text>
    {rated ? <>
      <View style={styles.hr} />
      <Row first inset={52} lead={<Glyph name="lock-outline" size={20} color={notes ? colors.muted : colors.primary} />}
        title={notes ? t("detailCard.noteSet") : t("detailCard.addNote")} subtitle={notes ? `${t("detailCard.onlyYou")} · ${notes}` : t("detailCard.onlyYou")}
        tone={notes ? "default" : "link"} onPress={onOpenNote} />
      <Row inset={52} lead={<Glyph name={publishLine && !hidden ? "earth" : "comment-text-outline"} size={20} color={colors.icon} />}
        title={publishLine ? t("detailCard.inCommunity") : t("detailCard.publish")} subtitle={publishLine ?? t("detailCard.publishHint")}
        onPress={onPublish} />
    </> : <Button variant="primary" title={t("detailCard.rate")} icon={<Glyph name="star" size={18} color={colors.onPrimary} />} onPress={onOpenJournal} />}
    {/* The other players' experiences are further down this page; the shortcut moves there (it does not open the diary). */}
    {total > 1 && <Row inset={68} lead={<LeadIcon name="account-multiple-outline" />} title={t("detailCard.othersCount", { rated: ratedCount, total })}
      subtitle={t("detailCard.othersHere")} end="down" onPress={onShowOthers} accessibilityHint={t("detailCard.othersHint")} />}
  </View>;
}

const splitTags = (tags: string | null | undefined) => (tags ?? "").split(",").map(tag => tag.trim()).filter(Boolean);
const firstName = (name: string) => name.split(/\s+/)[0] || name;
/** «2 etiquetas · 2 fotografias» — what a player shares with the players; null when nothing. */
function sharedSummary(entry: JournalEntry | undefined, t: (key: string, options?: Record<string, unknown>) => string) {
  const tags = splitTags(entry?.tags).length, photos = entry?.photoUrls?.length ?? 0;
  if (!tags && !photos) return null;
  return [tags ? t("others.tagCount", { count: tags }) : t("others.noTags"), photos ? t("others.photoCount", { count: photos }) : t("others.noPhotos")].join(" · ");
}

const styles = themedStyles(() => ({
  summary: { flexDirection: "row", alignItems: "center", gap: space.sm },
  badgeRow: { flexDirection: "row", marginTop: 4 },
  subhead: { flexDirection: "row", alignItems: "baseline", gap: space.sm, paddingTop: space.sm },
  gallery: { gap: space.md, paddingHorizontal: space.lg },
  galleryPhoto: { width: 136, height: 136, borderRadius: 14, backgroundColor: colors.line },
  author: { position: "absolute", left: space.sm, bottom: space.sm, maxWidth: 136 - 2 * space.sm, backgroundColor: colors.card, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  photoLarge: { width: "100%", aspectRatio: 1, borderRadius: 12, backgroundColor: colors.line },
  reportPhoto: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 44 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  screen: { flex: 1, backgroundColor: colors.background },
  ratingCard: { marginHorizontal: space.lg, marginBottom: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs, borderRadius: 16, borderCurve: "continuous", borderWidth: 1, borderColor: colors.pendingLine, backgroundColor: colors.pendingSoft },
  ratingHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ratingLabel: { ...type.micro, ...strong, letterSpacing: 0.4, textTransform: "uppercase" },
  lockBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  ratingValue: { fontSize: 40, lineHeight: 46, fontWeight: "800", color: colors.text, fontVariant: ["tabular-nums"] },
  ratingScale: { fontSize: 17, fontWeight: "600", color: colors.muted },
  hr: { height: 1, backgroundColor: colors.pendingLine, marginHorizontal: -space.lg },
  header: { paddingHorizontal: space.lg },
  content: { paddingTop: space.xs },
  flex: { flex: 1, minWidth: 0 },
  hero: { flexDirection: "row", alignItems: "center", gap: space.lg },
  heroText: { flex: 1, minWidth: 0, gap: space.xs },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  result: { flexDirection: "row", alignItems: "center", gap: space.md },
  winner: { position: "absolute", right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.card },
}));
