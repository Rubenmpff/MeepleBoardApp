import { useEffect, useMemo, type ReactNode } from "react";
import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { BaseToast, type BaseToastProps, type ToastConfig } from "react-native-toast-message";
import { currentScheme, palettes, useThemeScheme } from "./theme";

// What the app does not draw itself follows the theme too: navigation containers, the status bar and the
// window behind every screen (seen during transitions, sheets and the keyboard).
export default function NativeTheme({ children }: { children: ReactNode }) {
  const scheme = useThemeScheme();
  const palette = palettes[scheme];

  const navigation = useMemo<Theme>(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: palette.primary, background: palette.background, card: palette.card,
        text: palette.text, border: palette.line, notification: palette.danger,
      },
    };
  }, [scheme, palette]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.background).catch(() => undefined);
  }, [palette]);

  return (
    <ThemeProvider value={navigation}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {children}
    </ThemeProvider>
  );
}

// Toasts on the theme's surface; the side mark keeps each kind recognisable.
const toast = (mark: "primary" | "info" | "danger") => (props: BaseToastProps) => {
  const palette = palettes[currentScheme()];
  return (
    <BaseToast {...props} text1NumberOfLines={2} text2NumberOfLines={3}
      style={{ backgroundColor: palette.card, borderLeftColor: palette[mark] }}
      text1Style={{ color: palette.text, fontSize: 15 }} text2Style={{ color: palette.muted, fontSize: 13 }} />
  );
};

export const toastConfig: ToastConfig = { success: toast("primary"), info: toast("info"), error: toast("danger") };
