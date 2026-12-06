/**
 * The result question of the registration, by mode, as chips (the same as the quick registration). Competitive:
 * winner(s), tie for 1st, or not set — the scores never decide. Cooperative: the team result, for everyone.
 * Solo: «Ganhei / Perdi / Empate / Não definido».
 */
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Chip, Note } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { MatchOutcome } from "../types/MatchForm";

type Props = { kind: "competitive" | "cooperative" | "solo"; value: MatchOutcome; onChange: (value: MatchOutcome) => void };

export default function ResultChoices({ kind, value, onChange }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const labels: [MatchOutcome, string][] = kind === "competitive"
    ? [["Win", t("result.winners")], ["Draw", t("quick.tieFirst")], ["Undefined", t("result.undefined")]]
    : kind === "solo"
    ? [["Win", t("result.iWon")], ["Loss", t("result.iLost")], ["Draw", t("result.draw")], ["Undefined", t("result.undefined")]]
    : [["Win", t("result.weWon")], ["Loss", t("result.weLost")], ["Draw", t("result.draw")], ["Undefined", t("result.undefined")]];
  return <View style={styles.wrap}>
    <View style={styles.chips} accessibilityRole="radiogroup">
      {labels.map(([key, label]) => <Chip key={key} label={label} selected={value === key} onPress={() => onChange(key)}
        accessibilityRole="radio" accessibilityState={{ selected: value === key }} />)}
    </View>
    {kind !== "competitive" && <Note>{t(kind === "solo" ? "result.soloNote" : "result.teamNote")}</Note>}
  </View>;
}

const styles = themedStyles(() => ({
  wrap: { gap: space.xs },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: space.sm },
}));
