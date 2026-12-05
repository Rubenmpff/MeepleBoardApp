import { themedStyles, colors, useThemeScheme } from "@/src/ui/theme";
import { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { APP_THEME as theme } from "@/src/styles/appTheme";

export default function DialogSurface({ children }: { children: ReactNode }) {
  useThemeScheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, {
        paddingTop: insets.top + theme.space.lg, paddingBottom: insets.bottom + theme.space.lg,
      }]}>
        <View style={styles.card}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  overlay: { flex: 1, backgroundColor: colors.scrim },
  content: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: theme.space.lg },
  card: { width: "100%", maxWidth: 420, backgroundColor: theme.colors.card, borderRadius: theme.radius.card, padding: theme.space.xl },
}));
