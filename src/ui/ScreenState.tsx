import { ActivityIndicator, View } from "react-native";
import { Text } from "./Text";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { Button } from "./components";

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
