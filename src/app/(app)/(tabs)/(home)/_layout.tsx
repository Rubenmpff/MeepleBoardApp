import { useThemeScheme } from "@/src/ui/theme";
import { Stack } from "expo-router";

export default function HomeTabLayout() {
  useThemeScheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}