import { themedStyles, colors, currentScheme, useThemeScheme } from "@/src/ui/theme";
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import { Glyph, Button } from "@/src/ui/components";
import { ROUTES } from "@/src/constants/routes";
/**
 * CreateSessionScreen.tsx
 *
 * Campos:
 *   - Jogo previsto (opcional; vem da página do jogo quando é aberta a partir dela, e pode ser alterado)
 *   - Nome (obrigatório, mín. 3 chars)
 *   - Local (opcional)
 *   - Data e hora da sessão (DatePicker nativo)
 *   - Data limite de resposta (opcional, tem de ser antes da sessão)
 *   - Convidar pelo menos um amigo (obrigatório; convite inicialmente pendente)
 */
import { useTranslation } from "react-i18next";
import ScreenLayout from "@/src/ui/ScreenLayout";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { View, TouchableOpacity, Alert, Keyboard, ScrollView, Platform, Switch } from "react-native";
import { Text, TextInput } from "@/src/ui/Text";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { UI_COLORS as COLORS } from "@/src/styles/appTheme";
import { UI_STYLES } from "@/src/styles/uiStyles";
import { useGameSessions } from "../hooks/useGameSessions";
import FriendSelector from "../components/FriendSelector";
import { useFriends } from "@/src/features/friends/hooks/useFriends";
import { suggestedDeadline } from "../utils/deadline";
import { askForNotificationsInContext } from "@/src/services/notificationPermission";
import { PlannedGame, PlannedGameField, PlannedGamePicker } from "../components/PlannedGame";
/* ── Helpers ── */
function formatDate(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, {
    weekday: "short", day: "numeric", month: "long", year: "numeric",
  });
}
function formatTime(date: Date, locale: string): string {
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}
type PickerTarget = "session_date" | "session_time" | "deadline_date" | "deadline_time";
/* ── Component ── */
export default function CreateSessionScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  const locale = i18n.resolvedLanguage === "pt" ? "pt-PT" : "en-GB";
  const router = useRouter();
  const { createSession, error: createError } = useGameSessions();
  const { friends, loading: friendsLoading, error: friendsError, refetch: refetchFriends } = useFriends();
  const firstFriendsFocus = useRef(true);
  useFocusEffect(useCallback(() => {
    if (firstFriendsFocus.current) firstFriendsFocus.current = false;
    else void refetchFriends(true);
  }, [refetchFriends]));
  // Form state
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  // From a game page (planned game) or a friend's profile (?inviteId=, already invited).
  const params = useLocalSearchParams<{ gameId?: string; gameName?: string; gameImageUrl?: string; inviteId?: string }>();
  const [selectedIds, setSelectedIds] = useState<string[]>(() => params.inviteId ? [params.inviteId] : []);
  const [saving, setSaving] = useState(false);
  // Default session date: daqui a 1 hora
  const defaultSessionDate = useMemo(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() >= 30 ? 30 : 0, 0, 0);
    return d;
  }, []);
  // S04: the suggested deadline follows the session (24 h before it, or halfway when it starts sooner).
  const defaultDeadline = useMemo(() => suggestedDeadline(defaultSessionDate), [defaultSessionDate]);
  const [sessionDate, setSessionDate] = useState<Date>(defaultSessionDate);
  const [deadlineDate, setDeadlineDate] = useState<Date>(defaultDeadline);
  const [useDeadline, setUseDeadline] = useState(false);
  const navigationGuard = useUnsavedChanges(!!name || !!location || selectedIds.join() !== (params.inviteId ?? "") || sessionDate.getTime() !== defaultSessionDate.getTime() || deadlineDate.getTime() !== defaultDeadline.getTime() || useDeadline, saving, "/games/sessions");
  // DatePicker state
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [inviteValidation, setInviteValidation] = useState(false);
  // Planned game: from the game page when opened there; optional and changeable.
  const fromPage: PlannedGame | null = params.gameId && params.gameName ? { id: params.gameId, name: params.gameName, imageUrl: params.gameImageUrl } : null;
  const [plannedGame, setPlannedGame] = useState<PlannedGame | null>(fromPage);
  const [pickingGame, setPickingGame] = useState(false);
  // Until the person picks a deadline themselves, it follows the session date.
  const [deadlineChosen, setDeadlineChosen] = useState(false);
  const showPicker = (target: PickerTarget) => { Keyboard.dismiss(); setPickerTarget(target); };
  const hidePicker = () => setPickerTarget(null);
  const onDateChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") hidePicker();
    if (!selected || !pickerTarget) return;
    navigationGuard.markUnsaved();
    if (pickerTarget === "session_date" || pickerTarget === "session_time") {
      const merged = new Date(sessionDate);
      if (pickerTarget === "session_date") {
        merged.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      } else {
        merged.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      }
      setSessionDate(merged);
      if (!deadlineChosen) setDeadlineDate(suggestedDeadline(merged));
    } else {
      setDeadlineChosen(true);
      const merged = new Date(deadlineDate);
      if (pickerTarget === "deadline_date") {
        merged.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      } else {
        merged.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      }
      setDeadlineDate(merged);
    }
  };
  /* ── Validation ── */
  const nameError = name.trim().length > 0 && name.trim().length < 3
    ? t("sessions.nameError") : null;
  const sessionInPast = sessionDate < new Date();
  const deadlineAfterSession = useDeadline && deadlineDate >= sessionDate;
  const deadlineInPast = useDeadline && deadlineDate < new Date();
  const canSave = name.trim().length >= 3
    && !sessionInPast
    && !deadlineAfterSession
    && !deadlineInPast
    && !saving;
  /* ── Submit ── */
  const handleSave = async () => {
    if (!canSave) return;
    if (selectedIds.length === 0) {
      setInviteValidation(true);
      Alert.alert(t("sessions.friendRequired"));
      return;
    }
    setSaving(true);
    try {
      const created = await createSession({
        name: name.trim(),
        location: location.trim() || undefined,
        scheduledStartDate: sessionDate.toISOString(),
        responseDeadline: useDeadline ? deadlineDate.toISOString() : undefined,
        playerIds: selectedIds,
        ...(plannedGame ? { plannedGameId: plannedGame.id } : {}),
      });
      if (created) {
        navigationGuard.allowExit();
        Alert.alert(
          t("sessions.created"),
          t("sessions.inviteCount", { count: selectedIds.length }),
          [{ text: "OK", onPress: () => { router.replace(`/(app)/games/sessions/${created.id}`); void askForNotificationsInContext("sessions"); } }]
        );
      }
    } finally {
      setSaving(false);
    }
  };
  const toggleDeadline = () => {
    navigationGuard.markUnsaved();
    if (!useDeadline && !deadlineChosen) setDeadlineDate(suggestedDeadline(sessionDate));
    setUseDeadline((v) => !v);
  };
  // A session starting within 30 minutes has no separate deadline: answers are taken until it starts.
  const deadlinePossible = sessionDate.getTime() - Date.now() >= 30 * 60 * 1000;
  const friendList = useMemo(() => friends ?? [], [friends]);
  const currentPickerMode = pickerTarget?.includes("time") ? "time" : "date";
  const currentPickerValue = pickerTarget?.startsWith("session") ? sessionDate : deadlineDate;
  /* ── Render ── */
  return (
    <ScreenLayout title={t("sessions.createTitle")} keyboard mode="cancel" onCancel={navigationGuard.cancel}>
      <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {createError && <Text accessibilityRole="alert" style={{ color: COLORS.error }}>{createError}</Text>}
        <Text style={styles.headerSub}>{t("sessions.createWarmIntro")}</Text>
        {/* ── Card: Detalhes ── */}
        <View style={styles.card}>
          <CardTitle icon="calendar-star" label={t("sessions.about")} />
          <Field label={t("sessions.plannedGameOptional")}>
            <PlannedGameField game={plannedGame} note={plannedGame && plannedGame.id === fromPage?.id ? t("sessions.plannedFromGame") : undefined} onChange={() => { Keyboard.dismiss(); setPickingGame(true); }} />
          </Field>
          <Field label={t("sessions.name")}>
            <TextInput
              style={[styles.input, nameError && styles.inputError]}
              value={name} onChangeText={value => { navigationGuard.markUnsaved(); setName(value); }}
              placeholder={t("sessions.nameHint")}
              placeholderTextColor={COLORS.textMuted} maxLength={60} accessibilityLabel={t("sessions.name")}
            />
            {nameError && <Text style={styles.fieldError}>{nameError}</Text>}
            <Text style={styles.fieldHint}>{name.trim().length}/60</Text>
          </Field>
          <Field label={t("sessions.location")}>
            <TextInput
              style={styles.input}
              value={location} onChangeText={value => { navigationGuard.markUnsaved(); setLocation(value); }}
              placeholder={t("sessions.locationHint")}
              placeholderTextColor={COLORS.textMuted} accessibilityLabel={t("sessions.location")}
            />
          </Field>
        </View>
        {/* ── Card: Data da sessão ── */}
        <View style={styles.card}>
          <CardTitle icon="clock-outline" label={t("sessions.when")} />
          <View style={styles.dateRow}>
            <DateButton
              icon="calendar-outline" label={t("sessions.date")}
              value={formatDate(sessionDate, locale)}
              onPress={() => showPicker("session_date")}
            />
            <DateButton
              icon="clock-outline" label={t("sessions.time")}
              value={formatTime(sessionDate, locale)}
              onPress={() => showPicker("session_time")}
              flex={0.55}
            />
          </View>
          {sessionInPast && (
            <Text style={styles.fieldError}>{t("sessions.pastSession")}</Text>
          )}
          {/* iOS inline picker */}
          {Platform.OS === "ios" && pickerTarget?.startsWith("session") && (
            <InlinePicker
              value={currentPickerValue}
              mode={currentPickerMode}
              onChange={onDateChange}
              onDone={hidePicker}
              minimumDate={new Date()}
            />
          )}
          {Platform.OS === "android" && pickerTarget?.startsWith("session") && (
            <DateTimePicker
              value={currentPickerValue}
              mode={currentPickerMode}
              display="default"
              onChange={onDateChange}
              minimumDate={new Date()}
              is24Hour
            />
          )}
        {/* Prazo integrado na secção Quando */}
        <View style={{ marginTop: 16, gap: 12 }}>
          {/* The whole row toggles, not only the switch. */}
          <TouchableOpacity style={[styles.deadlineHeader, !deadlinePossible && !useDeadline && { opacity: 0.5 }]} activeOpacity={0.7} disabled={!deadlinePossible && !useDeadline}
            onPress={toggleDeadline} accessibilityRole="switch" accessibilityLabel={t("sessions.deadline")} accessibilityState={{ checked: useDeadline, disabled: !deadlinePossible && !useDeadline }}>
            <Glyph name="timer-outline" size={18} color={COLORS.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.cardTitleText}>{t("sessions.deadline")}</Text>
              <Text style={styles.deadlineHint}>{useDeadline ? t("sessions.enabled") : t("sessions.disabled")}</Text>
            </View>
            {/* The native switch only shows the state: the whole row (≥ 44 pt) takes the tap, so there is one target. */}
            <View pointerEvents="none">
              <Switch value={useDeadline} disabled={!deadlinePossible && !useDeadline} accessible={false} trackColor={{ true: COLORS.primary, false: colors.track }} />
            </View>
          </TouchableOpacity>
          <Text style={styles.deadlineHint}>
            {t(deadlinePossible ? "sessions.deadlineHint" : "sessions.deadlineSoon")}
          </Text>
          {useDeadline && (
            <>
              <View style={[styles.dateRow, { marginTop: 12 }]}>
                <DateButton
                  icon="calendar-outline" label={t("sessions.deadlineDate")}
                  value={formatDate(deadlineDate, locale)}
                  onPress={() => showPicker("deadline_date")}
                />
                <DateButton
                  icon="clock-outline" label={t("sessions.time")}
                  value={formatTime(deadlineDate, locale)}
                  onPress={() => showPicker("deadline_time")}
                  flex={0.55}
                />
              </View>
              {deadlineInPast && (
                <Text style={styles.fieldError}>{t("sessions.pastDeadline")}</Text>
              )}
              {deadlineAfterSession && (
                <Text style={styles.fieldError}>{t("sessions.lateDeadline")}</Text>
              )}
              {/* iOS inline picker para deadline */}
              {Platform.OS === "ios" && pickerTarget?.startsWith("deadline") && (
                <InlinePicker
                  value={currentPickerValue}
                  mode={currentPickerMode}
                  onChange={onDateChange}
                  onDone={hidePicker}
                  minimumDate={new Date()}
                  maximumDate={sessionDate}
                />
              )}
              {Platform.OS === "android" && pickerTarget?.startsWith("deadline") && (
                <DateTimePicker
                  value={currentPickerValue}
                  mode={currentPickerMode}
                  display="default"
                  onChange={onDateChange}
                  minimumDate={new Date()}
                  maximumDate={sessionDate}
                  is24Hour
                />
              )}
            </>
          )}
        </View>
        </View>
        {/* ── Card: Quem vem ── */}
        <View style={styles.card}>
          <CardTitle
            icon="account-multiple-outline"
            label={t("sessions.who")}
          />
          {inviteValidation && selectedIds.length === 0 && (
            <Text accessibilityRole="alert" style={styles.fieldError}>{t("sessions.friendRequired")}</Text>
          )}
          <Text style={[UI_STYLES.body, { fontWeight: "700", marginBottom: 8 }]}>{t("sessions.organizerYou")}</Text>
          {!(inviteValidation && selectedIds.length === 0) && <Text style={[UI_STYLES.caption, { marginBottom: 12 }]}>{t("sessions.friendRequired")}</Text>}
          <FriendSelector friends={friendList} loading={friendsLoading} error={friendsError}
            selectedIds={selectedIds} onChange={ids => { navigationGuard.markUnsaved(); setSelectedIds(ids); }} onRetry={() => void refetchFriends(true)}
            emptyMessage={t("sessions.noFriends")}
            onFriends={() => navigationGuard.discard(() => { navigationGuard.allowExit(); router.push(ROUTES.FRIENDS); })} />
        </View>
        <View style={{ height: 16 }} />
      </ScrollView>
      {/* Sticky save */}
      <View style={styles.stickyBar}>
        <Text style={[UI_STYLES.caption, { marginBottom: 8 }]}>{t("sessions.invitesPreview", { count: selectedIds.length })}</Text>
        <Button variant="primary" title={t("sessions.createTitle")} onPress={handleSave} disabled={!canSave} loading={saving} />
      </View>
      <PlannedGamePicker visible={pickingGame} current={plannedGame} onClose={() => setPickingGame(false)}
        onPick={game => { if (game?.id !== plannedGame?.id) navigationGuard.markUnsaved(); setPlannedGame(game); }} />
    </ScreenLayout>
  );
}
/* ── Sub-components ── */
function CardTitle({ icon, label }: { icon: string; label: string }) {
  useThemeScheme();
  return (
    <View style={styles.cardTitleRow}>
      <Glyph name={icon as any} size={18} color={COLORS.primary} />
      <Text style={styles.cardTitleText}>{label}</Text>
    </View>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  useThemeScheme();
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}
function DateButton({ icon, label, value, onPress, flex = 1 }: {
  icon: string; label: string; value: string; onPress: () => void; flex?: number;
}) {
  useThemeScheme();
  return (
    <TouchableOpacity
      style={styles.dateBtn}
      onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={label + ": " + value}
    >
      <Glyph name={icon as any} size={18} color={COLORS.primary} />
      <View style={{ marginLeft: 8, flex: 1, minWidth: 0 }}>
        <Text style={styles.dateBtnLabel}>{label}</Text>
        <Text style={styles.dateBtnValue}>{value}</Text>
      </View>
    </TouchableOpacity>
  );
}
function InlinePicker({ value, mode, onChange, onDone, minimumDate, maximumDate }: {
  value: Date; mode: "date" | "time";
  onChange: (e: DateTimePickerEvent, d?: Date) => void;
  onDone: () => void;
  minimumDate?: Date; maximumDate?: Date;
}) {
  useThemeScheme();
  const { t, i18n } = useTranslation("matches");
  return (
    <View style={styles.iosPickerWrap}>
      <DateTimePicker
        value={value} mode={mode} display="spinner"
        themeVariant={currentScheme()} textColor={COLORS.onBackground}
        style={{ width: "100%", height: 216 }}
        onChange={onChange}
        minimumDate={minimumDate} maximumDate={maximumDate}
        locale={i18n.resolvedLanguage === "pt" ? "pt-PT" : "en-GB"}
      />
      <TouchableOpacity style={styles.iosPickerDone} onPress={onDone} accessibilityRole="button" accessibilityLabel={t("sessions.done")}>
        <Text style={styles.iosPickerDoneText}>{t("sessions.done")}</Text>
      </TouchableOpacity>
    </View>
  );
}
/* ── Styles ── */
const styles = themedStyles(() => ({
  scroll: { padding: 16, paddingBottom: 20 },
  headerSub: { ...UI_STYLES.body, color: COLORS.textMuted, marginBottom: 16 },
  card: { ...UI_STYLES.card, padding: 16, marginBottom: 16 },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  cardTitleText: { ...UI_STYLES.section, flexShrink: 1 },
  field: { marginBottom: 12 },
  fieldLabel: { ...UI_STYLES.body, color: COLORS.onBackground, fontWeight: "700", marginBottom: 8 },
  fieldError: { ...UI_STYLES.caption, color: COLORS.error, marginTop: 4 },
  fieldHint: { ...UI_STYLES.caption, color: COLORS.textMuted, marginTop: 4, textAlign: "right" },
  input: { ...UI_STYLES.field },
  inputError: { borderColor: COLORS.error },
  dateRow: { gap: 12 },
  dateBtn: { ...UI_STYLES.field, minHeight: 64, flexDirection: "row", alignItems: "center" },
  dateBtnLabel: { ...UI_STYLES.caption, color: COLORS.textMuted },
  dateBtnValue: { ...UI_STYLES.body, color: COLORS.onBackground, fontWeight: "700" },
  // Deadline toggle
  deadlineHeader: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  deadlineHint: { ...UI_STYLES.caption, color: COLORS.textMuted },
  iosPickerWrap: {
    marginTop: 12, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 8, backgroundColor: COLORS.card,
  },
  iosPickerDone: { ...UI_STYLES.button, backgroundColor: COLORS.primary, marginTop: 12 },
  iosPickerDoneText: { color: colors.onPrimary, fontWeight: "700", fontSize: 14 },
  stickyBar: { padding: 16, backgroundColor: COLORS.card, borderTopWidth: 1, borderTopColor: COLORS.border },
}));
