import AsyncStorage from "@react-native-async-storage/async-storage";
import { applyThemePreference, type ThemePreference } from "./theme";

// The person's choice of theme (Automático, Claro, Escuro), kept on this device.
const KEY = "theme_preference";
const VALID: readonly ThemePreference[] = ["system", "light", "dark"];

export async function loadThemePreference(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(KEY);
    if (stored && (VALID as string[]).includes(stored)) applyThemePreference(stored as ThemePreference);
  } catch {
    // Unreadable storage: the system theme stays.
  }
}

export async function saveThemePreference(next: ThemePreference): Promise<void> {
  applyThemePreference(next);
  try {
    await AsyncStorage.setItem(KEY, next);
  } catch {
    // Applied for now; it is asked again next time.
  }
}
