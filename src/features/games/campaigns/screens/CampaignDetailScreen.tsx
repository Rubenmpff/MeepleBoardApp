/**
 * Campaign detail: summary, pending invitation, then Sessões / Membros / Notas.
 * Status changes and leaving live at the end of the page, each with a confirmation.
 */
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import { CAMPAIGN_STATUS_TONES } from "@/src/styles/statusColors";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import Sheet from "@/src/ui/Sheet";
import GameCover from "@/src/ui/GameCover";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View, ScrollView, TouchableOpacity, StyleSheet, Alert, RefreshControl } from "react-native";
import { Text, TextInput } from "@/src/ui/Text";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import campaignService from "@/src/features/games/campaigns/services/campaignService";
import { Campaign, CampaignMatch, JournalEntry, getCampaignStatusKey, getCampaignMemberStatusKey } from "@/src/features/games/campaigns/types/Campaign";
import { formatRating as formatValue, formatDuration, formatRating } from "@/src/ui/format";
import { Avatar, Card, EmptyState, Field, Note, Row, Section, Segmented, Glyph, Button, List, Badge, LeadIcon, icons } from "@/src/ui/components";
import { ROUTES } from "@/src/constants/routes";
import { colors, personTints, radius, space, strong, touch, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { useFriends } from "@/src/features/friends/hooks/useFriends";
import { RootState } from "@/src/store/store";
import { useReloadOnReturn } from "@/src/hooks/useReloadOnReturn";
type Tab = "matches" | "members" | "notes";
interface DaySession {
  dateKey: string;
  sessionNumber: number;
  matches: CampaignMatch[];
}
/** C07: encounters grouped by the viewer's local day (a late-night encounter belongs to the evening it was played). */
export function groupMatchesByDay(matches: CampaignMatch[]): DaySession[] {
  const groups: Record<string, CampaignMatch[]> = {};
  const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  matches.forEach((m) => {
    const key = localKey(new Date(m.matchDate));
    if (!groups[key]) groups[key] = [];
    groups[key].push(m);
  });
  Object.values(groups).forEach(arr =>
    arr.sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime())
  );
  const keys = Object.keys(groups).sort((a, b) => a.localeCompare(b));
  return keys.map((key, idx) => ({
    dateKey: key, sessionNumber: idx + 1, matches: groups[key],
  })).reverse();
}
export default function CampaignDetailScreen() {
  useThemeScheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const { t, i18n } = useTranslation("campaigns");
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.2;
  const locale = i18n.resolvedLanguage === "pt" ? "pt-PT" : "en-GB";
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>("matches");
  const [actionLoading, setActionLoading] = useState(false);
  const [journalEntries, setJournalEntries] = useState<Record<string, JournalEntry[]>>({});
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);
  const selectedJournalMatch = useRef(expandedMatch);
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [loadError, setLoadError] = useState(false);
  // Correcting an encounter's title: which one, and the text.
  const [titleEdit, setTitleEdit] = useState<{ matchId: string; title: string } | null>(null);
  const [inviting, setInviting] = useState(false);
  const { friends } = useFriends();
  const navigationGuard = useUnsavedChanges(editingNotes && notesDraft !== (campaign?.notes ?? ""), actionLoading, "/(app)/games/campaigns");
  // E8-02: back from an encounter registered (or a diary saved) elsewhere, the campaign reloads quietly — only then.
  const markFresh = useReloadOnReturn("play", () => { void fetchCampaign(true, true); });
  // `quiet`: that reload — a failure keeps the campaign on screen, without an alert.
  const fetchCampaign = useCallback(async (silent = false, quiet = false) => {
    if (!id) return;
    markFresh();
    try {
      setLoadError(false);
      if (!silent) setLoading(true);
      const data = await campaignService.getById(id);
      setCampaign(data);
      setNotesDraft(data.notes ?? "");
    } catch {
      if (quiet) return;
      setLoadError(true);
      Alert.alert(t("common.error"), t("detail.loadError"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, t, markFresh]);
  useEffect(() => { fetchCampaign(); }, [fetchCampaign]);
  // campaign.creatorId is who MANAGES the campaign now; member.isCreator is who wrote it (kept after an account deletion).
  const isManager = campaign?.creatorId === currentUser?.id;
  const isActive  = campaign?.status === "Active";
  const myMember  = useMemo(() => campaign?.members?.find(m => m.userId === currentUser?.id), [campaign, currentUser?.id]);
  const isMember  = myMember?.status === "Accepted";
  const isPending = myMember?.status === "Pending";
  const daySessions = useMemo(() => campaign ? groupMatchesByDay(campaign.matches) : [], [campaign]);
  const loadJournal = async (matchId: string) => {
    try {
      const entries = await campaignService.getJournalEntries(matchId);
      setJournalEntries(prev => ({ ...prev, [matchId]: entries }));
    } catch {
      if (selectedJournalMatch.current === matchId) {
        selectedJournalMatch.current = null;
        setExpandedMatch(null);
        Alert.alert(t("common.error"), t("detail.sessions.journalLoadError"));
      }
    }
  };
  const toggleMatch = async (matchId: string) => {
    if (expandedMatch === matchId) { selectedJournalMatch.current = null; setExpandedMatch(null); return; }
    selectedJournalMatch.current = matchId;
    setExpandedMatch(matchId);
    // Managers who did not play only see the encounter's actions, never its diary.
    if (!campaign?.matches.find(m => m.matchId === matchId)?.canReadJournal) return;
    if (!journalEntries[matchId]) await loadJournal(matchId);
  };
  const saveNotes = async () => {
    if (!id || !campaign) return;
    setActionLoading(true);
    try {
      await campaignService.update(id, { name: campaign.name, notes: notesDraft.trim() || undefined });
      setEditingNotes(false);
      await fetchCampaign(true);
    } catch (err: any) {
      Alert.alert(t("common.error"), err?.message ?? t("detail.loadError"));
    } finally {
      setActionLoading(false);
    }
  };
  const handleRespondInvite = async (accept: boolean) => {
    setActionLoading(true);
    try {
      await campaignService.respondInvite(id!, accept);
      await fetchCampaign(true);
    } catch (err: any) { Alert.alert(t("common.error"), err?.message ?? t("detail.loadError")); }
    finally { setActionLoading(false); }
  };
  const handleRemoveMember = (userId: string, userName: string) => {
    Alert.alert(t("detail.members.removeTitle"), t("detail.members.removeConfirm", { name: userName }), [
      { text: t("common.no"), style: "cancel" },
      { text: t("common.remove"), style: "destructive", onPress: async () => {
        try { await campaignService.removeMember(id!, userId); await fetchCampaign(true); }
        catch (err: any) { Alert.alert(t("common.error"), err?.message ?? t("detail.loadError")); }
      }},
    ]);
  };
  const handleLeave = () => {
    Alert.alert(t("detail.members.leaveTitle"), t("detail.members.leaveConfirm"), [
      { text: t("common.no"), style: "cancel" },
      { text: t("detail.members.leave"), style: "destructive", onPress: async () => {
        try { await campaignService.leave(id!); router.back(); }
        catch (err: any) { Alert.alert(t("common.error"), err?.message ?? t("detail.loadError")); }
      }},
    ]);
  };
  const saveTitle = async () => {
    if (!titleEdit) return;
    setActionLoading(true);
    try { await campaignService.updateEncounter(id!, titleEdit.matchId, titleEdit.title.trim() || null); setTitleEdit(null); await fetchCampaign(true); }
    catch (err: any) { Alert.alert(t("common.error"), err?.message ?? t("detail.loadError")); }
    finally { setActionLoading(false); }
  };
  const removeEncounter = (matchId: string, title: string) => Alert.alert(t("detail.sessions.removeTitle"), t("detail.sessions.removeConfirm", { title }), [
    { text: t("common.no"), style: "cancel" },
    { text: t("detail.sessions.remove"), style: "destructive", onPress: async () => {
      try { await campaignService.removeMatch(id!, matchId); await fetchCampaign(true); }
      catch (err: any) { Alert.alert(t("common.error"), err?.message ?? t("detail.loadError")); }
    }},
  ]);
  // C08: one request at a time (a second tap does nothing while the first runs); a failure is said and nothing changes.
  const busy = useRef(false);
  const confirmStatus = (title: string, message: string, confirmLabel: string, destructive: boolean, action: () => Promise<void>) =>
    Alert.alert(title, message, [
      { text: t("common.no"), style: "cancel" },
      { text: confirmLabel, style: destructive ? "destructive" : "default", onPress: async () => {
        if (busy.current) return;
        busy.current = true; setActionLoading(true);
        try { await action(); await fetchCampaign(true); }
        catch (err: any) { Alert.alert(t("common.error"), err?.response?.data?.message ?? err?.message ?? t("detail.actions.error")); }
        finally { busy.current = false; setActionLoading(false); }
      }},
    ]);
  // C01: invite friends who are not members yet (the API keeps the rules: accepted friends, no blocks).
  const invite = async (userId: string) => {
    if (busy.current) return;
    busy.current = true; setActionLoading(true);
    try { await campaignService.invite(id!, userId); await fetchCampaign(true); }
    catch (err: any) { Alert.alert(t("common.error"), err?.response?.data?.message ?? err?.message ?? t("detail.members.inviteError")); }
    finally { busy.current = false; setActionLoading(false); }
  };
  if (loading) return <ScreenLayout title={t("ui.detailTitle")}><ScreenState loading message={t("ui.loading")} /></ScreenLayout>;
  if (!campaign || loadError) return <ScreenLayout title={t("ui.detailTitle")}><ScreenState error={loadError} message={t(loadError ? "detail.loadError" : "detail.notFound")} onRetry={() => fetchCampaign()} retryLabel={t("ui.retry")} /></ScreenLayout>;
  const facts = [t("list.members", { count: campaign.memberCount }), campaign.matchCount > 0 ? t("list.matches", { count: campaign.matchCount }) : null,
    campaign.averagePersonalRating != null ? `★ ${formatRating(campaign.averagePersonalRating, i18n.language)}` : null].filter(Boolean).join(" · ");
  const canManage = (isManager && isActive) || (isMember && !isManager);
  const tint = personTints(campaign.members.map(m => m.userId), currentUser?.id);
  return (
    <ScreenLayout title={t("ui.detailTitle")} keyboard>
      <ScrollView
        keyboardDismissMode="on-drag"
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchCampaign(true); }} colors={[colors.primary]} tintColor={colors.primary} />}
      >
        <View style={[styles.hero, compact && styles.heroStacked]}>
          <GameCover uri={campaign.gameImageUrl} size={72} />
          <View style={styles.flex}>
            <Text style={type.title}>{campaign.name}</Text>
            {!!campaign.gameName && <Text style={type.body}>{campaign.gameName}</Text>}
            <View style={styles.heroMeta}>
              <Badge label={t(getCampaignStatusKey(campaign.status))} tone={CAMPAIGN_STATUS_TONES[campaign.status]} />
              <Text style={type.caption}>{facts}</Text>
            </View>
          </View>
        </View>

        {isPending && <View style={styles.invite}>
          <Text style={[type.body, strong, { color: colors.pendingText }]}>{t("detail.invite.title")}</Text>
          <Text style={type.caption}>{t("detail.invite.message")}</Text>
          <View style={styles.actions}>
            <View style={styles.flex}><Button variant="primary" title={t("detail.invite.accept")} loading={actionLoading} onPress={() => handleRespondInvite(true)} /></View>
            <View style={styles.flex}><Button title={t("detail.invite.decline")} variant="secondary" disabled={actionLoading} onPress={() => handleRespondInvite(false)} /></View>
          </View>
        </View>}

        <Segmented items={[
          { key: "matches", label: t("detail.tabs.sessions", { count: daySessions.length }) },
          { key: "members", label: t("detail.tabs.members", { count: campaign.memberCount }) },
          { key: "notes", label: t("detail.tabs.notes") },
        ] as { key: Tab; label: string }[]} value={tab} onChange={setTab} />

        {tab === "matches" && <View style={styles.tabContent}>
          {/* A completed or abandoned campaign keeps its encounters but takes no new ones nor new members. */}
          {!isActive && <Note>{t(campaign.status === "Completed" ? "detail.closed.completed" : "detail.closed.abandoned")}</Note>}
          {isMember && isActive && <Button variant="primary" title={t("detail.sessions.newEncounter")} icon={<Glyph name="plus" size={20} color={colors.onPrimary} />}
            onPress={() => router.push({
              pathname: "/(app)/games/campaigns/encounter/create" as any,
              // Only the campaign: its game and members are read from the API (C06).
              params: { campaignId: campaign.id }
            })} />}
          {daySessions.length === 0 ? (isActive ? <EmptyState title={t("detail.sessions.emptyTitle")} message={t("detail.sessions.emptyMessage")} /> : <Note>{t("detail.sessions.noneClosed")}</Note>)
            : daySessions.map(session => <Section key={session.dateKey} title={t("detail.sessions.session", { number: session.sessionNumber })}
              note={new Date(session.dateKey + "T00:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}>
              <Card>
                {session.matches.map((cm: CampaignMatch, index) => {
                  const isExp = expandedMatch === cm.matchId;
                  const entries = journalEntries[cm.matchId] ?? [];
                  const myEntry = entries.find(e => e.userId === currentUser?.id);
                  const title = cm.sessionTitle || cm.gameName || t("detail.sessions.encounter");
                  const readable = cm.canReadJournal === true;
                  return <View key={cm.id} style={index > 0 && styles.divider}>
                    <TouchableOpacity style={styles.matchHeader} disabled={!readable && !cm.canEdit && !cm.canRemove} onPress={() => { void toggleMatch(cm.matchId); }}
                      accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: isExp, disabled: !readable }}>
                      <View style={styles.flex}>
                        <Text style={[type.body, strong]}>{title}</Text>
                        <View style={styles.matchMeta}>
                          <Text style={type.caption}>{[cm.durationInMinutes ? formatDuration(cm.durationInMinutes, i18n.language) : null, journalEntries[cm.matchId] ? t("detail.sessions.ratings", { count: entries.length }) : null].filter(Boolean).join(" · ")}</Text>
                          {/* Before the diary is opened, the campaign answer says whether the viewer already rated this match. */}
                          {!(journalEntries[cm.matchId] ? myEntry?.personalRating != null : cm.viewerRated) && isMember && readable && <Badge label={t("detail.sessions.evaluate")} tone="pending" />}
                        </View>
                      </View>
                      {readable || cm.canEdit || cm.canRemove ? <Glyph name={isExp ? "chevron-up" : "chevron-down"} size={22} color={colors.chevron} /> : <Text style={type.caption}>{t("detail.sessions.participantsOnly")}</Text>}
                    </TouchableOpacity>
                    {isExp && (cm.canEdit || cm.canRemove) && <View style={styles.encounterActions}>
                      {cm.canEdit && <Button size="sm" variant="plain" icon="pencil-outline" title={t("detail.sessions.editTitle")} onPress={() => setTitleEdit({ matchId: cm.matchId, title: cm.sessionTitle ?? "" })} />}
                      {cm.canRemove && <Button size="sm" variant="plain" icon="delete-outline" title={t("detail.sessions.remove")} onPress={() => removeEncounter(cm.matchId, title)} />}
                    </View>}
                    {/* Each player's rating and tags; your own rating, private note and photos are kept in the match's diary,
                        with its rules (a saved rating is closed). */}
                    {isExp && readable && <List style={styles.journal}>
                      {entries.map((entry: JournalEntry, i) => <Row key={entry.id} first={i === 0} inset={60} lead={<Avatar name={entry.userName} size={36} tint={tint(entry.userId)} />}
                        title={entry.userId === currentUser?.id ? t("detail.sessions.you", { name: entry.userName }) : entry.userName}
                        subtitle={entry.tags ? entry.tags.split(",").filter(tag => tag.trim()).map(tag => `#${tag.trim()}`).join("  ") : undefined}
                        value={entry.personalRating != null ? formatValue(entry.personalRating, i18n.language) : undefined}
                        detail={entry.personalRating == null ? <View style={styles.pendingRow}><Badge label={t("detail.sessions.evaluate")} tone="pending" /></View> : undefined} />)}
                      {isMember && <Row first={!entries.length} inset={60} lead={<LeadIcon name={icons.journal} tone={myEntry?.personalRating != null ? "info" : "pending"} />}
                        strongTitle title={myEntry?.personalRating != null ? t("detail.sessions.openJournal") : t("detail.sessions.rateInJournal")}
                        onPress={() => router.push({ pathname: ROUTES.MATCH_JOURNAL, params: { id: cm.matchId } } as never)} />}
                    </List>}
                  </View>;
                })}
              </Card>
            </Section>)}
        </View>}

        {tab === "members" && <View style={styles.tabContent}>
          {isMember && isActive && <Button title={t("detail.members.invite")} variant="secondary" icon={<Glyph name="account-plus-outline" size={20} color={colors.primary} />}
            onPress={() => setInviting(true)} disabled={actionLoading} />}
          <Card>
            {campaign.members.map((m, index) => <View key={m.userId} style={[styles.member, index > 0 && styles.divider]}>
              <Avatar name={m.userName} tint={tint(m.userId)} />
              <View style={styles.flex}>
                <Text style={[type.body, strong]}>{m.userName}</Text>
                <Text style={type.caption}>{[m.isCreator ? t("detail.members.creator") : null, m.userId === campaign.creatorId && !m.isCreator ? t("detail.members.manager") : null, t(getCampaignMemberStatusKey(m.status))].filter(Boolean).join(" · ")}</Text>
              </View>
              {isManager && !m.isCreator && m.userId !== currentUser?.id && (m.status === "Accepted" || m.status === "Pending") && <TouchableOpacity onPress={() => handleRemoveMember(m.userId, m.userName)} style={styles.iconButton}
                accessibilityRole="button" accessibilityLabel={t("ui.removeMember", { name: m.userName })}>
                <Glyph name="account-remove-outline" size={20} color={colors.danger} />
              </TouchableOpacity>}
            </View>)}
          </Card>
        </View>}

        {tab === "notes" && <View style={styles.tabContent}>
          {editingNotes ? <>
            <TextInput style={[type.body, styles.input, styles.notesInput]} value={notesDraft} onChangeText={setNotesDraft} placeholder={t("detail.notes.placeholder")}
              placeholderTextColor={colors.placeholder} multiline numberOfLines={14} textAlignVertical="top" autoFocus accessibilityLabel={t("detail.tabs.notes")} />
            <View style={styles.actions}>
              <View style={styles.flex}><Button title={t("common.cancel")} variant="secondary" disabled={actionLoading}
                onPress={() => navigationGuard.discard(() => { setEditingNotes(false); setNotesDraft(campaign.notes ?? ""); })} /></View>
              <View style={styles.flex}><Button variant="primary" title={t("common.save")} loading={actionLoading} onPress={saveNotes} /></View>
            </View>
          </> : <>
            {campaign.notes ? <Card padded><Text style={type.body}>{campaign.notes}</Text></Card>
              : <EmptyState title={t("detail.notes.emptyTitle")} message={t("detail.notes.emptyMessage")} />}
            {isMember && <Button title={campaign.notes ? t("detail.notes.edit") : t("detail.notes.write")} variant="secondary"
              icon={<Glyph name="pencil-outline" size={18} color={colors.primary} />} onPress={() => setEditingNotes(true)} />}
          </>}
        </View>}

        {canManage && <Section title={t("detail.actions.manage")}>
          <List>
            {isManager && isActive && <Row first title={t("detail.actions.completeTitle")} tone="link" end="none" accessibilityLabel={t("detail.actions.completeTitle")}
              onPress={() => confirmStatus(t("detail.actions.completeTitle"), t("detail.actions.completeConfirm"), t("common.yes"), false, () => campaignService.complete(id!))} />}
            {isManager && isActive && <Row title={t("detail.actions.abandonTitle")} tone="danger" end="none" accessibilityLabel={t("detail.actions.abandonTitle")}
              onPress={() => confirmStatus(t("detail.actions.abandonTitle"), t("detail.actions.abandonConfirm"), t("detail.actions.abandon"), true, () => campaignService.abandon(id!))} />}
            {isMember && !isManager && <Row first title={t("detail.members.leave")} tone="danger" end="none" accessibilityLabel={t("detail.members.leave")} onPress={handleLeave} />}
          </List>
          <Note inset>{t("detail.actions.manageHint")}</Note>
        </Section>}
      </ScrollView>
    <Sheet visible={inviting} title={t("detail.members.invite")} onClose={() => setInviting(false)} closeLabel={t("common.cancel")}
        right={{ label: t("common.ok"), bold: true, onPress: () => setInviting(false) }}>
        {(() => {
          const present = new Set([campaign.creatorId, ...campaign.members.filter(m => m.status === "Accepted" || m.status === "Pending").map(m => m.userId)]);
          const candidates = (friends ?? []).filter(f => !present.has(f.id));
          return candidates.length ? <List>{candidates.map((f, i) => <Row key={f.id} first={i === 0} inset={60} lead={<Avatar name={f.userName} tint={tint(f.id)} />} title={f.userName}
            value={t("detail.members.inviteAction")} onPress={() => { void invite(f.id); }} accessibilityLabel={t("detail.members.inviteNamed", { name: f.userName })} />)}</List>
            : <Note>{t("detail.members.noOneToInvite")}</Note>;
        })()}
      </Sheet>
      <Sheet visible={!!titleEdit} title={t("detail.sessions.editTitle")} onClose={() => setTitleEdit(null)} closeLabel={t("common.cancel")}
        left={{ label: t("common.cancel"), onPress: () => setTitleEdit(null) }} right={{ label: t("common.save"), bold: true, disabled: actionLoading, onPress: saveTitle }}>
        <Field label={t("detail.sessions.titleLabel")} value={titleEdit?.title ?? ""} maxLength={200} onChangeText={title => setTitleEdit(e => e && { ...e, title })} />
      </Sheet>
    </ScreenLayout>
  );
}
const styles = themedStyles(() => ({
  pendingRow: { flexDirection: "row", marginTop: 4 },
  encounterActions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingHorizontal: space.lg },
  scroll: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.xl },
  flex: { flex: 1, minWidth: 0 },
  hero: { flexDirection: "row", alignItems: "center", gap: space.lg },
  heroStacked: { flexDirection: "column", alignItems: "flex-start" },
  heroMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, marginTop: space.xs },
  invite: { gap: space.sm, padding: space.lg, borderRadius: radius.card, backgroundColor: colors.pendingSoft },
  actions: { flexDirection: "row", gap: space.md },
  tabContent: { gap: space.lg },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hair },
  matchHeader: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 52, paddingHorizontal: space.lg, paddingVertical: space.md },
  matchMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, marginTop: 2 },
  journal: { gap: space.md, padding: space.lg, paddingTop: 0 },
  entry: { flexDirection: "row", gap: space.md },
  entryBody: { gap: space.xs },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.xs },
  form: { gap: space.sm, padding: space.lg, borderRadius: radius.control, backgroundColor: colors.tint },
  label: { color: colors.text, marginTop: space.xs },
  input: { minHeight: touch, borderWidth: 1, borderColor: colors.field, borderRadius: radius.control, backgroundColor: colors.card, paddingHorizontal: space.md, paddingVertical: space.sm, color: colors.text },
  multiline: { minHeight: 100 },
  notesInput: { minHeight: 280 },
  member: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.sm },
  iconButton: { width: touch, height: touch, alignItems: "center", justifyContent: "center" },
}));
