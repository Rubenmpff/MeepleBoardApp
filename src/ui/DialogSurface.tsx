import { themedStyles, colors, radius, space, useThemeScheme } from "@/src/ui/theme";
import { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// A centred dialog for a short decision; onRequestClose is the Android back button (omit it to require a choice).
export default function DialogSurface({ visible, onRequestClose, children }: { visible: boolean; onRequestClose?: () => void; children: ReactNode }) {
  useThemeScheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onRequestClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, {
          paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg,
        }]}>
          <View style={styles.card}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  overlay: { flex: 1, backgroundColor: colors.scrim },
  content: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: space.lg },
  card: { width: "100%", maxWidth: 420, backgroundColor: colors.background, borderRadius: radius.sheet, borderCurve: "continuous", padding: space.xl, gap: space.md },
}));
