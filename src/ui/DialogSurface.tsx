import { themedStyles, colors, radius, space, useThemeScheme } from "@/src/ui/theme";
import { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DialogSurface({ children }: { children: ReactNode }) {
  useThemeScheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, {
        paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg,
      }]}>
        <View style={styles.card}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  overlay: { flex: 1, backgroundColor: colors.scrim },
  content: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: space.lg },
  card: { width: "100%", maxWidth: 420, backgroundColor: colors.background, borderRadius: radius.sheet, borderCurve: "continuous", padding: space.xl, gap: space.md },
}));
