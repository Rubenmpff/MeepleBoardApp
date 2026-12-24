import { ActivityIndicator, View } from "react-native";
import { Text } from "./Text";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { useTranslation } from "react-i18next";
import { Button, LeadIcon, List, Row } from "./components";
import { icons } from "./icons";

type Props = { message: string; loading?: boolean; error?: boolean; onRetry?: () => void; retryLabel?: string };

// Loading, error and empty in one calm layout: a short sentence, and a retry when there is one. No illustration.
export default function ScreenState({ message, loading, error, onRetry, retryLabel }: Props) {
  useThemeScheme();
  return (
    <View style={styles.container} accessibilityState={{ busy: !!loading }}>
      {loading && <ActivityIndicator color={colors.muted} />}
      <Text style={[styles.message, error && styles.error]} accessibilityRole={error ? "alert" : undefined}>{message}</Text>
      {onRetry && retryLabel && <Button title={retryLabel} onPress={onRetry} size="sm" icon="refresh" />}
    </View>
  );
}

const styles = themedStyles(() => ({
  container: { paddingVertical: space.xl, paddingHorizontal: space.lg, gap: space.md, width: "100%", alignItems: "center" },
  message: { ...type.body, color: colors.muted, textAlign: "center" },
  error: { color: colors.text },
}));

/** E8-01: one compact row for a load that failed where a list would be: what happened, and «Tentar novamente». */
export function LoadFailedRow({ message, offline, onRetry }: { message: string; offline: boolean; onRetry: () => void }) {
  useThemeScheme();
  const { t } = useTranslation("common");
  return <List><Row first title={message} subtitle={t("retry")} end="none"
    lead={<LeadIcon name={offline ? icons.offline : icons.warning} tone="neutral" />} onPress={onRetry} /></List>;
}

/**
 * E8-01: a refresh failed while the last data loaded is still on screen — says so (no connection, or another failure)
 * and offers to try again. The data itself stays as it was.
 */
export function StaleNotice({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const { t } = useTranslation("common");
  return <LoadFailedRow message={t(offline ? "stale.offline" : "stale.failed")} offline={offline} onRetry={onRetry} />;
}
