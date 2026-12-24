import { themedStyles, colors, space, type, useThemeScheme } from "@/src/ui/theme";
import { useUnsavedChanges } from "@/src/shared/hooks/useUnsavedChanges";
import DialogSurface from "@/src/ui/DialogSurface";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";
import { Button, Field, Segmented } from "@/src/ui/components";

import { useSelector } from "react-redux";
import { RootState } from "@/src/store/store";
import { Game } from "@/src/features/games/catalog/types/Game";
import { GameSuggestion } from "@/src/features/games/catalog/types/GameSuggestion";
import { useLibraryActions } from "@/src/features/library/hooks/useLibraryActions";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";
import { UserGameLibrary } from "@/src/features/library/types/UserGameLibrary";
import { parsePurchasePrice } from "../utils/purchasePrice";

type Props = {
  visible: boolean;
  onClose: () => void;
  game: Game | GameSuggestion;
  /** Se já tiveres a entrada da biblioteca à mão (ex: vindo do MyLibraryScreen),
   * passa-a aqui — evita ter de andar à procura dela outra vez. */
  entry?: UserGameLibrary;
};

const STATUS_OPTIONS: { value: GameLibraryStatus; label: string }[] = [
  { value: GameLibraryStatus.Owned, label: "ownedOption" },
  { value: GameLibraryStatus.Wishlist, label: "wishlistOption" },
];

export default function ManageLibraryEntryModal({ visible, onClose, game, entry: entryProp }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const { removeGame, updateGame, loading } = useLibraryActions();
  const library = useSelector((state: RootState) => state.library.items);

  const isValidGame = Boolean(game?.id || game?.bggId);

  // Se não vier a entrada diretamente, tenta encontrá-la na biblioteca (fallback)
  const foundEntry = useMemo(() => {
    if (entryProp) return entryProp;
    return library.find((e) => {
      const entryGameId = e.gameId ?? e.game?.id ?? "";
      const entryBggId = e.bggId ?? e.game?.bggId;
      const gameId = "id" in game ? game.id ?? "" : "";
      const gameBggId = game.bggId;
      return (entryGameId && gameId && entryGameId === gameId) ||
        (entryBggId && gameBggId && entryBggId === gameBggId);
    });
  }, [library, game, entryProp]);

  const entry = entryProp ?? foundEntry;

  const [status, setStatus] = useState<GameLibraryStatus>(entry?.status ?? GameLibraryStatus.Owned);
  const [priceText, setPriceText] = useState(entry?.pricePaid != null ? String(entry.pricePaid) : "");
  const [saving, setSaving] = useState(false);

  const navigationGuard = useUnsavedChanges(visible && (status !== (entry?.status ?? GameLibraryStatus.Owned) || priceText !== (entry?.pricePaid != null ? String(entry.pricePaid) : "")), visible && saving);
  const requestClose = () => navigationGuard.discard(onClose);

  // Sincroniza os campos sempre que o modal abre com uma entrada diferente
  React.useEffect(() => {
    if (visible && entry) {
      setStatus(entry.status);
      setPriceText(entry.pricePaid != null ? String(entry.pricePaid) : "");
    }
  }, [visible, entry?.id, entry?.status, entry?.pricePaid]);

  const handleSave = useCallback(async () => {
    if (!entry) return;
    let parsedPrice: number | null;
    try { parsedPrice = parsePurchasePrice(priceText); } catch {
      Toast.show({ type: "error", text1: t("ui.invalidPrice") });
      return;
    }

    setSaving(true);
    try {
      await updateGame(entry.gameId, status, parsedPrice);
      Toast.show({ type: "success", text1: t("ui.updated") });
      onClose();
    } catch (error) {
      console.error("Erro ao atualizar jogo na biblioteca:", error);
      Toast.show({ type: "error", text1: t("ui.saveError") });
    } finally {
      setSaving(false);
    }
  }, [entry, status, priceText, updateGame, onClose, t]);

  const handleRemove = useCallback(() => {
    if (!isValidGame || !entry?.gameId) return;

    Alert.alert(
      t("manageModal.confirmTitle"),
      t("manageModal.confirmMessage", { name: game.name }),
      [
        { text: t("manageModal.cancel"), style: "cancel" },
        {
          text: t("manageModal.remove"),
          style: "destructive",
          onPress: async () => {
            try {
              await removeGame(entry.gameId);
              Toast.show({ type: "success", text1: t("manageModal.success", { name: game.name }) });
              onClose();
            } catch (error) {
              console.error("Erro ao remover jogo:", error);
              Toast.show({
                type: "error",
                text1: t("manageModal.errorTitle"),
                text2: t("manageModal.errorDescription"),
              });
            }
          },
        },
      ]
    );
  }, [game, entry?.gameId, isValidGame, onClose, removeGame, t]);

  return (
    <DialogSurface visible={visible} onRequestClose={requestClose}>
      <Text style={styles.title}>
        {isValidGame ? game.name : t("manageModal.invalid")}
      </Text>

      {isValidGame && entry && (
        <>
          <Text style={styles.sectionLabel}>{t("ui.status")}
          </Text>
          <View style={styles.statusRow}>
            <Segmented role="button" value={String(status)} onChange={value => { if (!saving) setStatus(Number(value) as GameLibraryStatus); }}
              items={STATUS_OPTIONS.map(opt => ({ key: String(opt.value), label: t(`ui.${opt.label}`) }))} />
          </View>

          {status === GameLibraryStatus.Owned && (
            <>
              <Text style={styles.sectionLabel}>{t("ui.price")}
              </Text>
              <View style={styles.priceField}>
                <Field accessibilityLabel={t("ui.price")} help={t("ui.priceHelp")}
                  value={priceText}
                  onChangeText={setPriceText}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  editable={!saving}
                />
              </View>
            </>
          )}

          <Button variant="primary" title={t("ui.save")} onPress={handleSave} loading={saving} />
        </>
      )}

      <View style={styles.actions}>
        {isValidGame && (
          <Button variant="danger" title={t("manageModal.remove")} onPress={handleRemove} disabled={loading || saving} style={styles.action} />
        )}

        <Button title={t("manageModal.close")} onPress={requestClose} style={styles.action} />
      </View>
    </DialogSurface>
  );
}

const styles = themedStyles(() => ({
  title: { ...type.head, textAlign: "center", marginBottom: 16 },

  sectionLabel: { ...type.body, fontWeight: "700", color: colors.muted, marginBottom: 8 },

  statusRow: { marginBottom: 16 },

  priceField: { marginBottom: space.lg },

  actions: { flexDirection: "row", justifyContent: "space-between", width: "100%", gap: 10, marginTop: 8 },
  action: { flexGrow: 1 },
}));
