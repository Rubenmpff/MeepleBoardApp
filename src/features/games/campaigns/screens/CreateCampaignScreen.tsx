import { themedStyles, colors, radius, touch, type, useThemeScheme } from "@/src/ui/theme";
import { friendlyErrorMessage } from "@/src/services/api";
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import { Glyph, Button, Field } from "@/src/ui/components";
/**
 * CreateCampaignScreen.tsx
 *
 * Rota:
 * /(app)/games/campaigns/create?gameId=...&gameName=...
 */
import ScreenLayout from "@/src/ui/ScreenLayout";
import { useCallback, useState } from "react";
import { Alert, ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { GameSelector } from "@/src/features/games/catalog/components/GameSelector";
import { Game } from "@/src/features/games/catalog/types/Game";
import campaignService from "@/src/features/games/campaigns/services/campaignService";
export default function CreateCampaignScreen() {
  useThemeScheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { t } = useTranslation("campaigns");
  const paramGameId =
    typeof params.gameId === "string"
      ? params.gameId
      : "";
  const paramGameName =
    typeof params.gameName === "string"
      ? decodeURIComponent(params.gameName)
      : "";
  // C09: the game page passes whether the game supports campaigns; unknown is never said to be unsupported.
  const paramSupports =
    params.supportsCampaign === "1" ? true : params.supportsCampaign === "0" ? false : undefined;
  const paramGame: Game | null = paramGameId
    ? ({ id: paramGameId, name: paramGameName, supportsCampaign: paramSupports } as Game)
    : null;
  const [selectedGame, setSelectedGame] = useState<Game | null>(paramGame);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const navigationGuard = useUnsavedChanges(!!name || !!notes || (selectedGame?.id ?? "") !== paramGameId, saving, "/(app)/games/campaigns");
  const gameId = selectedGame?.id ?? "";
  const gameName = selectedGame?.name ?? "";
  useFocusEffect(
    useCallback(() => {
      // C09: leaving the screen resets the form but keeps the game it was opened for.
      return () => {
        setSelectedGame(paramGame);
        setName("");
        setNotes("");
        setSaving(false);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paramGameId, paramGameName, paramSupports])
  );
  const trimmedName = name.trim();
  const trimmedNotes = notes.trim();
  const nameError =
    trimmedName.length > 0 && trimmedName.length < 2
      ? t("create.nameMinimum")
      : null;
  const canSave =
    trimmedName.length >= 2 &&
    Boolean(gameId) &&
    !saving;
  const handleSelectGame = (game: Game) => {
    setSelectedGame(game);
  };
  const handleRemoveSelectedGame = () => {
    if (paramGameId) {
      return;
    }
    setSelectedGame(null);
  };
  const handleSave = async () => {
    if (!gameId) {
      Alert.alert(
        t("create.missingGameTitle"),
        t("create.missingGameMessage")
      );
      return;
    }
    if (!canSave) {
      return;
    }
    setSaving(true);
    try {
      const created = await campaignService.create({
        name: trimmedName,
        gameId,
        notes: trimmedNotes || undefined,
      });
      navigationGuard.allowExit();
      Alert.alert(
        t("create.successTitle"),
        t("create.successMessage"),
        [
          {
            text: t("common.ok"),
            onPress: () => {
              router.replace({
                pathname:
                  "/(app)/games/campaigns/[id]" as any,
                params: {
                  id: created.id,
                },
              });
            },
          },
        ]
      );
    } catch (error: any) {
      console.error(
        "❌ Failed to create campaign:",
        error
      );
      const message = friendlyErrorMessage(error, t("create.errorFallback"));
      Alert.alert(
        t("common.error"),
        message
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <ScreenLayout title={t("create.title")} keyboard mode="cancel" onCancel={navigationGuard.cancel}>
      <ScrollView
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          {selectedGame ? (
            <TouchableOpacity
              style={styles.gameChip}
              onPress={handleRemoveSelectedGame}
              disabled={Boolean(paramGameId)}
              activeOpacity={
                paramGameId ? 1 : 0.75
              } accessibilityRole="button" accessibilityLabel={t("ui.changeGame")}
            >
              <Glyph
                name="package-variant-closed"
                size={14}
                color={colors.primary}
              />
              <Text
                style={styles.gameChipText}
              >
                {gameName}
              </Text>
              {!paramGameId && (
                <Glyph
                  name="close"
                  size={14}
                  color={colors.primary}
                />
              )}
            </TouchableOpacity>
          ) : null}
        </View>
        {!selectedGame && (
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Glyph
                name="package-variant-closed"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.cardTitleText}>
                {t("create.selectGame")}
              </Text>
            </View>
            <GameSelector appearance="refresh"
              onSelect={handleSelectGame}
            />
          </View>
        )}
        {selectedGame?.supportsCampaign === false && (
          <View style={styles.warningBanner}>
            <Glyph name="information-outline" size={16} color={colors.info} />
            <Text style={styles.warningBannerText}>
              {t("create.notCampaignGameWarning")}
            </Text>
          </View>
        )}
        {selectedGame && (
          <>
            <View style={styles.card}>
              <View style={styles.cardTitleRow}>
                <Glyph
                  name="hexagon-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text
                  style={styles.cardTitleText}
                >
                  {t("create.details")}
                </Text>
              </View>
              <View style={styles.field}>
                <Field
                  label={t("create.name")}
                  error={nameError || undefined}
                  value={name}
                  onChangeText={setName}
                  placeholder={t(
                    "create.namePlaceholder"
                  )}
                  maxLength={100}
                  autoCapitalize="sentences"
                  returnKeyType="next"
                />
                <Text style={styles.fieldHint}>
                  {name.length}/100
                </Text>
              </View>
              <View style={styles.field}>
                <Field
                  label={t("create.notes")}
                  style={styles.inputMultiline}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder={t(
                    "create.notesPlaceholder"
                  )}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  maxLength={1000}
                  autoCapitalize="sentences"
                />
                <Text style={styles.fieldHint}>
                  {notes.length}/1000
                </Text>
              </View>
            </View>
            <View style={styles.infoBox}>
              <Glyph
                name="information-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={styles.infoText}>
                {t("create.information")}
              </Text>
            </View>
          </>
        )}
        <View style={styles.bottomSpacer} />
      </ScrollView>
      {selectedGame && (
        <View style={styles.stickyBar}>
          <Button variant="primary" title={t("create.button")} onPress={handleSave} disabled={!canSave} loading={saving} />
        </View>
      )}
    </ScreenLayout>
  );
}
const styles = themedStyles(() => ({
  warningBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: colors.pendingSoft, borderRadius: 12, padding: 12, marginBottom: 12,
    borderWidth: 1, borderColor: colors.pendingLine,
  },
  warningBannerText: { ...type.body, color: colors.pendingText, flex: 1 },
  scroll: {
    padding: 16,
    paddingBottom: 20,
  },
  header: {
    marginBottom: 20,
  },
  gameChip: { minHeight: touch, borderRadius: radius.control, justifyContent: "center", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, backgroundColor: colors.primarySoft },
  gameChipText: { ...type.body, color: colors.primary, flexShrink: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, marginBottom: 16 },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  cardTitleText: { ...type.head, flexShrink: 1 },
  field: {
    marginBottom: 12,
  },
  fieldHint: { ...type.caption, marginTop: 4, textAlign: "right" },
  inputMultiline: { minHeight: 120, textAlignVertical: "top" },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: colors.primary + "0A",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.primary + "25",
  },
  infoText: { ...type.body, color: colors.muted, flex: 1 },
  bottomSpacer: { height: 16 },
  stickyBar: { padding: 16, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
}));