import { useThemeScheme } from "@/src/ui/theme";
import { Stack } from "expo-router";

export default function LibraryTabLayout() {
  useThemeScheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}