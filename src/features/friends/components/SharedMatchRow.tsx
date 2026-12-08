/**
 * A match you played with a friend, as recorded: the game (or, inside one game's history, the result as title), the
 * date, the result from your side (a shared victory or a team result says so; an older record is never read as a
 * result) and both scores when known.
 */
import { Text } from "@/src/ui/Text";
import i18n from "i18next";
import GameCover from "@/src/ui/GameCover";
import { LeadIcon, Row } from "@/src/ui/components";
import { colors, strong, type, useThemeScheme } from "@/src/ui/theme";
import { formatDate, formatDuration } from "@/src/ui/format";
import { SharedMatch, SharedMatchDetail } from "../services/friendshipService";

export function sharedResultText(result: string, name: string) {
  if (result === "currentUserWin") return i18n.t("friends:text.youWon");
  if (result === "otherUserWin") return name ? i18n.t("friends:card.friendWon", { name }) : i18n.t("friends:text.yourFriendWon");
  if (result === "draw") return i18n.t("friends:text.draw");
  const keys: Record<string, string> = { teamWin: "teamWin", teamLoss: "teamLoss", teamDraw: "teamDraw", sharedWin: "sharedWin", currentUserDraw: "currentUserDraw", otherUserDraw: "otherUserDraw", bothLost: "bothLost", undefined: "Undefined", legacyUnknown: "legacyUnknown" };
  return i18n.t(`matches:outcomes.${keys[result] ?? "legacyUnknown"}`);
}
const won = (result: string) => result === "currentUserWin" || result === "sharedWin" || result === "teamWin";

export default function SharedMatchRow({ match, friendName, first, inGame, onPress }: { match: SharedMatch | SharedMatchDetail; friendName: string; first?: boolean; inGame?: boolean; onPress: () => void }) {
  useThemeScheme();
  const language = i18n.language;
  const result = sharedResultText(match.result, friendName);
  const detail = match as SharedMatchDetail;
  const scores = detail.currentUserScore != null || detail.otherUserScore != null
    ? `${i18n.t("friends:text.you")} ${detail.currentUserScore ?? "–"} · ${friendName} ${detail.otherUserScore ?? "–"}` : null;
  const facts = [formatDate(match.matchDate, language), inGame && detail.durationInMinutes ? formatDuration(detail.durationInMinutes, language) : null, scores].filter(Boolean).join(" · ");
  const resultLine = <Text style={[type.caption, won(match.result) && [strong, { color: colors.primary }]]}>{result}</Text>;
  return inGame
    ? <Row first={first} inset={60} title={result} strongTitle={won(match.result)} subtitle={facts} lead={<LeadIcon name="calendar-blank-outline" />} onPress={onPress} accessibilityLabel={`${result}. ${facts}`} />
    : <Row first={first} inset={72} strongTitle title={match.gameName} subtitle={facts} detail={resultLine} lead={<GameCover uri={match.imageUrl ?? undefined} size={44} />}
      onPress={onPress} accessibilityLabel={`${match.gameName}. ${facts}. ${result}`} />;
}
