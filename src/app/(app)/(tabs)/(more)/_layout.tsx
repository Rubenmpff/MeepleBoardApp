import { useThemeScheme } from "@/src/ui/theme";
import { Stack } from "expo-router";
export default function MoreLayout() { useThemeScheme(); return <Stack screenOptions={{ headerShown: false }} />; }
