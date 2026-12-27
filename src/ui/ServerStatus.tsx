import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors, space, themedStyles, type, useThemeScheme } from "@/src/ui/theme";
import { Text } from "./Text";
import type { ServerAvailability, ServerPhase } from "@/src/services/serverAvailability";

/** How long a check may run before anything is shown: a server that is up answers well within it. */
export const SERVER_STATUS_GRACE_MS = 1500;

const waiting = (phase: ServerPhase) => phase === "checking" || phase === "starting";

// While the server is waking up (only after the grace period), a slim line sits above the screen, under the status
// bar, and the screen moves down by its height: it never covers the logo, a greeting or a control. The screen below
// gets no top inset while the line is there (the line already clears the status bar). Gone as soon as it answers;
// people can keep reading and typing meanwhile, and actions wait for the server.
export default function ServerStatus({ availability, graceMs = SERVER_STATUS_GRACE_MS, children }: { availability: ServerAvailability; graceMs?: number; children?: ReactNode }) {
  useThemeScheme();
  const { t } = useTranslation("common");
  const insets = useSafeAreaInsets();
  const phase = useSyncExternalStore(availability.subscribe, availability.getPhase, availability.getPhase);
  const isWaiting = waiting(phase);
  const [visible, setVisible] = useState(false);

  // Shown only once the wait has lasted the grace period; hidden again (and the timer reset) as soon as it ends.
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setVisible(true), graceMs);
    return () => { clearTimeout(timer); setVisible(false); };
  }, [isWaiting, graceMs]);

  const shown = visible && isWaiting;
  return (
    <View style={styles.frame}>
      {shown ? (
        <View style={[styles.band, { paddingTop: insets.top + space.xs }]} accessible accessibilityRole="progressbar" accessibilityLiveRegion="polite" accessibilityLabel={t("server.preparing")} testID="server-status">
          <ActivityIndicator size="small" color={colors.muted} style={styles.spinner} />
          <Text style={type.micro} maxFontSizeMultiplier={1.6}>{t("server.preparing")}</Text>
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={shown ? { ...insets, top: 0 } : insets}>
        <View style={styles.frame}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

const styles = themedStyles(() => ({
  frame: { flex: 1 },
  spinner: { margin: 0 },
  band: {
    flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: space.sm,
    paddingBottom: space.xs + 2, paddingHorizontal: space.lg,
    backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.hair,
  },
}));
