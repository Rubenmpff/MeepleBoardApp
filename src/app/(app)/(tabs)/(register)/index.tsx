import { useThemeScheme } from "@/src/ui/theme";
import { Redirect, useLocalSearchParams } from "expo-router";
import { ROUTES } from "@/src/constants/routes";
export default function LegacyRoute() {
  useThemeScheme();
  const params = useLocalSearchParams();
  return <Redirect href={{ pathname: ROUTES.REGISTER_MATCH, params }} />;
}
