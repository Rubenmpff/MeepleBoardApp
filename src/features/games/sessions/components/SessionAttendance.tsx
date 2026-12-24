import { colors, type, useThemeScheme } from "@/src/ui/theme";
import { View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useTranslation } from "react-i18next";
import { GameSessionPlayer, normalizeInviteStatus } from "../types/GameSessionPlayer";

export default function SessionAttendance({ players, compact = false }: { players: GameSessionPlayer[]; compact?: boolean }) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const count = (status: string) => players.filter(p => normalizeInviteStatus(p.status) === status).length;
  return <View style={{ gap: 4, flexShrink: 1 }}>
    <Text style={compact ? [type.caption, { color: colors.text }] : type.body}>{t("sessions.confirmedPeople", { count: count("Accepted") })}</Text>
    {!compact && <Text style={[type.caption, { color: colors.text }]}>{t("sessions.includesOrganizer")}</Text>}
    <Text style={[type.caption, { color: colors.text }]}>{t("sessions.pendingPeople", { count: count("Pending") })} · {t("sessions.declinedPeople", { count: count("Declined") })}</Text>
  </View>;
}
