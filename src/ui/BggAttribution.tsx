/**
 * «Dados dos jogos do BoardGameGeek» with the official «Powered by BGG» logo, linked to BoardGameGeek: shown under any
 * list of BGG data (search results, the match game picker, «Em destaque no BGG»). Same logo and link as the game page
 * and «Sobre e créditos»; discreet, never cropped or recoloured.
 */
import { Linking, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import PoweredByBgg from "@/src/ui/PoweredByBgg";
import { colors, space, themedStyles, type, useThemeScheme } from "@/src/ui/theme";

const BGG = "https://boardgamegeek.com";

export default function BggAttribution() {
  useThemeScheme();
  const { t } = useTranslation("common");
  return <TouchableOpacity style={styles.row} onPress={() => { void Linking.openURL(BGG).catch(() => undefined); }}
    accessibilityRole="link" accessibilityLabel={t("bgg.logo")} accessibilityHint={t("bgg.openHint")}>
    <View style={styles.flex}><Text style={[type.micro, { color: colors.muted }]}>{t("bgg.attribution")}</Text></View>
    <PoweredByBgg height={32} />
  </TouchableOpacity>;
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.sm, minHeight: 44 },
  flex: { flex: 1, minWidth: 0 },
}));
