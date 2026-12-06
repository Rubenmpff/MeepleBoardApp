import { themedStyles, useThemeScheme } from "@/src/ui/theme";
import { ScrollView } from "react-native";
import BrandLogo from "./BrandLogo";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { APP_THEME } from "@/src/styles/appTheme";
import ScreenState from "./ScreenState";

export default function StartupState({ redirecting = false }: { redirecting?: boolean }) {
  useThemeScheme();
  const { t } = useTranslation("navigation");
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandLogo variant="stacked" height={96} />
        <ScreenState loading message={t(redirecting ? "startup.redirecting" : "startup.loading")} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: APP_THEME.colors.background },
  content: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: APP_THEME.space.lg, gap: APP_THEME.space.lg },
}));
