// A message on an authentication page (a refusal, or a request accepted), announced to screen readers.
import { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/src/ui/Text";
import { colors, radius, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";

export default function AuthMessage({ children, variant = "error" }: { children: ReactNode; variant?: "error" | "success" }) {
  useThemeScheme();
  const success = variant === "success";
  return <View style={[styles.box, success && styles.success]}>
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[type.body, strong, { color: success ? colors.primaryText : colors.danger }]}>{children}</Text>
  </View>;
}

const styles = themedStyles(() => ({
  box: { padding: space.md, borderRadius: radius.control, borderWidth: 1, borderColor: colors.dangerLine, backgroundColor: colors.dangerSoft },
  success: { borderColor: colors.primarySoft, backgroundColor: colors.primarySoft },
}));
