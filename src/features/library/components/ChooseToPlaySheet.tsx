/**
 * C2 — «Escolher o que jogar»: one game you have, from the collection as it is filtered now (players, duration, mode,
 * history). «Outra sugestão» never repeats the one shown when there is another; «Ver jogo» opens its page.
 */
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import Sheet from "@/src/ui/Sheet";
import GameCover from "@/src/ui/GameCover";
import { Button, Note } from "@/src/ui/components";
import { space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { CollectionEntry } from "../utils/collectionHelpers";
import { entryFacts, entryPlays } from "./CollectionListItem";

type Props = { entry: CollectionEntry | null; pool: number; reason: string | null; onAnother: () => void; onOpen: (entry: CollectionEntry) => void; onClose: () => void };

export function ChooseToPlaySheet({ entry, pool, reason, onAnother, onOpen, onClose }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  return <Sheet visible={!!entry} title={t("ui.chooseTitle")} onClose={onClose} closeLabel={t("ui.close")} left={{ label: t("ui.close"), onPress: onClose }}
    footer={entry && <View style={styles.actions}>
      {pool > 1 && <View style={styles.flex}><Button title={t("ui.chooseAnother")} icon="refresh" onPress={onAnother} /></View>}
      <View style={styles.flex}><Button variant="primary" title={t("ui.viewGame")} onPress={() => onOpen(entry)} /></View>
    </View>}>
    {entry && <View style={styles.body} accessibilityLiveRegion="polite">
      <GameCover uri={entry.gameImageUrl} size={128} />
      <Text style={[type.title, styles.center]}>{entry.gameName}</Text>
      {!!entryFacts(entry, t) && <Text style={[type.body, styles.center]}>{entryFacts(entry, t)}</Text>}
      <Text style={[type.caption, styles.center]}>{entryPlays(entry, t)}</Text>
      <Note>{[t("ui.chooseFrom", { count: pool }), reason].filter(Boolean).join(" · ")}</Note>
    </View>}
  </Sheet>;
}

const styles = themedStyles(() => ({
  body: { alignItems: "center", gap: space.sm, paddingVertical: space.md },
  center: { textAlign: "center" },
  actions: { flexDirection: "row", gap: space.md },
  flex: { flex: 1 },
}));
