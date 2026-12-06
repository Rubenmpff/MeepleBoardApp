/**
 * The players of the registration's result (direction C): one row per player with their colour, the result they get,
 * points (when scores are on) and the crown (winner) or scale (tied for 1st) to tap. Scores are recorded but never
 * decide who wins. With large text, or a name too long to sit beside points and selection, the name takes its own
 * line. On iOS the number pad gets a bar with «±» and «Concluir».
 */
import { useState } from "react";
import { InputAccessoryView, Keyboard, Platform, StyleSheet, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Text, TextInput } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import { Avatar, Glyph, icons, Segmented } from "@/src/ui/components";
import { colors, PersonTint, radius, space, strong, touch, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { PlayerState } from "../../../users/types/PlayerState";
import { MatchOutcome } from "../types/MatchForm";
import { scoreError, toggleScoreSign } from "../utils/registrationScores";

type Props = {
  players: PlayerState[];
  onChange: (players: PlayerState[]) => void;
  scoresEnabled: boolean;
  onScoresEnabled: (enabled: boolean) => void;
  /** Selection column: winners, players tied for 1st, or none (team, solo or undefined results). */
  selection: "winner" | "tied" | null;
  outcomeFor: (id: string) => MatchOutcome;
  showErrors: boolean;
  tint?: (id?: string | null) => PersonTint | undefined;
  /** How a player is named (e.g. «Tu»). */
  nameOf?: (player: PlayerState) => string;
};

const ACCESSORY = "match-score-sign";

export default function MatchResultFields({ players, onChange, scoresEnabled, onScoresEnabled, selection, outcomeFor, showErrors, tint, nameOf }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const { width, fontScale } = useWindowDimensions();
  const longest = Math.max(0, ...players.map(p => (p.username ?? "").length));
  const large = width < 360 || fontScale > 1.3 || (scoresEnabled && !!selection && longest * 8.5 > width - 230);
  const [focused, setFocused] = useState<string | null>(null);
  const updateScore = (id: string, score: string) => onChange(players.map(p => p.id === id ? { ...p, score } : p));
  const toggle = (id: string) => onChange(players.map(p => p.id === id ? { ...p, isWinner: !p.isWinner } : p));
  const outcomeText = (o: MatchOutcome) => o === "Win" ? t("result.win") : o === "Loss" ? t("result.loss") : o === "Draw" ? t("result.draw") : "—";

  const scoreCell = (p: PlayerState) => {
    const error = scoreError(p.score);
    const visibleError = !!error && (showErrors || !!p.score?.trim());
    return <TextInput style={[styles.score, large && styles.scoreLarge, visibleError && { borderColor: colors.danger }]}
      accessibilityLabel={t("form.scoreFor", { name: p.username })} value={p.score ?? ""} onChangeText={value => updateScore(p.id, value)}
      keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.placeholder} autoCorrect={false} selectTextOnFocus returnKeyType="done"
      inputAccessoryViewID={Platform.OS === "ios" ? ACCESSORY : undefined} onFocus={() => setFocused(p.id)} />;
  };
  const selectCell = (p: PlayerState) => selection && <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: p.isWinner }}
    accessibilityLabel={t(selection === "tied" ? "outcomes.drawFor" : "selector.winnerFor", { name: p.username })}
    onPress={() => toggle(p.id)} style={styles.selectTouch}>
    <View style={[styles.mark, p.isWinner && styles.markOn]}>
      <Glyph name={selection === "tied" ? icons.draws : icons.winner} size={20} color={p.isWinner ? colors.pendingIcon : colors.chevron} />
    </View>
  </TouchableOpacity>;
  const outcomeCell = (p: PlayerState) => { const o = outcomeFor(p.id);
    return <Text style={[styles.outcome, o === "Win" && styles.win, o === "Draw" && styles.draw]}>{outcomeText(o)}</Text>; };
  const name = (p: PlayerState) => nameOf?.(p) ?? (p.username || t("sessions.playerNameUnavailable"));
  const who = (p: PlayerState) => <View style={styles.who}>
    <Avatar name={p.username || "?"} tint={tint?.(p.id)} size={36} />
    <View style={styles.flex}><Text style={styles.name}>{name(p)}</Text>{outcomeCell(p)}</View>
  </View>;

  return <View style={styles.wrap}>
    <Segmented role="button" items={[{ key: "off", label: t("form.withoutScores") }, { key: "on", label: t("form.withScores") }]}
      value={scoresEnabled ? "on" : "off"} onChange={key => onScoresEnabled(key === "on")} />
    <View>
      {players.map((p, i) => {
        const error = scoresEnabled ? scoreError(p.score) : undefined;
        const visibleError = !!error && (showErrors || !!p.score?.trim());
        return <View key={p.id} style={styles.player}>
          {i > 0 && <View style={styles.divider} />}
          {large ? <>
            {who(p)}
            {(scoresEnabled || !!selection) && <View style={styles.row}>
              {scoresEnabled && <View style={styles.flex}>{scoreCell(p)}</View>}
              {selectCell(p)}
            </View>}
          </> : <View style={styles.row}>
            {who(p)}
            {scoresEnabled && <View style={styles.scoreCol}>{scoreCell(p)}</View>}
            {selectCell(p)}
          </View>}
          {visibleError && <Text accessibilityLiveRegion="polite" style={styles.error}>{t(error === "required" ? "form.scoreRequired" : "form.scoreInvalid")}</Text>}
        </View>;
      })}
    </View>
    {Platform.OS === "ios" && <InputAccessoryView nativeID={ACCESSORY}>
      <View style={styles.accessory}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("form.toggleSign", { name: players.find(p => p.id === focused)?.username ?? "" })}
          onPress={() => focused && updateScore(focused, toggleScoreSign(players.find(p => p.id === focused)?.score))} style={styles.accessoryButton}>
          <Text style={styles.accessoryText}>±</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={() => Keyboard.dismiss()} style={styles.accessoryButton}>
          <Text style={styles.accessoryText}>{t("form.done")}</Text>
        </TouchableOpacity>
      </View>
    </InputAccessoryView>}
  </View>;
}

const styles = themedStyles(() => ({
  wrap: { gap: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  who: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md },
  player: { paddingVertical: space.sm, gap: space.xs },
  divider: { position: "absolute", top: 0, right: 0, left: 36 + space.md, height: StyleSheet.hairlineWidth, backgroundColor: colors.hair },
  scoreCol: { width: 84 },
  name: { ...type.body, ...strong },
  flex: { flex: 1, minWidth: 0 },
  score: { minHeight: touch, borderWidth: 1, borderColor: colors.fieldStrong, borderRadius: radius.control, backgroundColor: colors.background, paddingHorizontal: space.sm,
    fontSize: 17, fontWeight: "700", color: colors.text, textAlign: "right", fontVariant: ["tabular-nums"] },
  scoreLarge: { minWidth: 92 },
  selectTouch: { minWidth: touch, minHeight: touch, alignItems: "center", justifyContent: "center" },
  mark: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.track },
  markOn: { backgroundColor: colors.pendingSoft, borderWidth: 2, borderColor: colors.starOutline },
  outcome: { ...type.caption },
  win: { ...strong, color: colors.primary },
  draw: { ...strong, color: colors.pendingText },
  error: { ...type.caption, color: colors.danger },
  accessory: { flexDirection: "row", justifyContent: "space-between", backgroundColor: colors.tint, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: space.sm },
  accessoryButton: { minHeight: touch, minWidth: 64, alignItems: "center", justifyContent: "center" },
  accessoryText: { ...type.body, ...strong, color: colors.primary },
}));
