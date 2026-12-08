/**
 * What you can do about a person, from their relationship to you — the same in search results and on a profile:
 * add, accept or decline a request, cancel yours; friends and unavailable people only show their state.
 * `compact` (a list row) keeps one control; the profile shows every choice.
 */
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Badge, Button } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { RelationshipStatus } from "../services/friendshipService";

type Props = { status: RelationshipStatus; busy?: boolean; compact?: boolean; name: string;
  onAdd: () => void; onAccept: () => void; onDecline?: () => void; onCancel?: () => void };

export default function RelationshipAction({ status, busy, compact, name, onAdd, onAccept, onDecline, onCancel }: Props) {
  useThemeScheme();
  const { t } = useTranslation("friends");
  if (status === "friends") return compact ? <Badge label={t("text.friends")} tone="info" /> : null;
  if (status === "blocked") return <Badge label={t("text.unavailable")} />;
  if (status === "outgoingPending") return compact ? <Badge label={t("text.requestSent")} tone="pending" />
    : <View style={styles.row}><Badge label={t("text.requestSent")} tone="pending" />
      {onCancel && <Button size="sm" variant="plain" title={t("text.cancelRequest")} loading={busy} disabled={busy} onPress={onCancel} accessibilityLabel={t("people.cancelRequestTo", { name })} />}</View>;
  if (status === "incomingPending") return <View style={styles.row}>
    <Button size="sm" variant="primary" title={t("text.accept")} loading={busy} disabled={busy} onPress={onAccept} accessibilityLabel={t("people.acceptFrom", { name })} />
    {!compact && onDecline && <Button size="sm" title={t("text.decline")} disabled={busy} onPress={onDecline} accessibilityLabel={t("people.declineFrom", { name })} />}
  </View>;
  return <Button size="sm" variant="primary" icon={compact ? undefined : "account-plus-outline"} title={compact ? t("text.add") : t("text.addFriend")} loading={busy} disabled={busy} onPress={onAdd}
    accessibilityLabel={t("people.addNamed", { name })} />;
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
}));
