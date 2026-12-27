import { themedStyles, useThemeScheme } from "@/src/ui/theme";
import { initializeLanguage } from "@/src/i18n";

import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Slot, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import Toast from "react-native-toast-message";
import {
  Provider,
  useDispatch,
} from "react-redux";

import NativeTheme, { toastConfig } from "@/src/ui/NativeTheme";
import { fontFiles } from "@/src/ui/fontFiles";
import { setFontsState } from "@/src/ui/fonts";
import StartupState from "@/src/ui/StartupState";
import ServerStatus from "@/src/ui/ServerStatus";
import { serverAvailability, startServerAvailability } from "@/src/services/server";
import { loadThemePreference } from "@/src/ui/themePreference";
import { authService } from "@/src/features/auth/services/authService";
import { parseLinkParams } from "@/src/features/auth/utils/linkParams";
import { rememberEmail, setToken } from "@/src/features/auth/store/authSlice";
import { getCurrentUser } from "@/src/features/users/services/userService";
import { store } from "@/src/store/store";

// The launch screen stays until the bundled fonts are ready, so no text is ever drawn in another font first.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

function AppBootstrapper({
  onReady,
}: {
  onReady: () => void;
}) {
  const dispatch = useDispatch();

  useEffect(() => {
    let isMounted = true;

    async function bootstrap() {
      try {
        const [token] = await Promise.all([
          SecureStore.getItemAsync("secure_token"),
          initializeLanguage(),
          loadThemePreference(),
        ]);

        dispatch(setToken(token ?? null));
        // E8-03: the email is not in the token; it comes from the stored profile (without one, from /users/me once).
        if (token) void rememberStoredEmail(email => dispatch(rememberEmail(email)));

        // Revogações de sessões terminadas sem Internet; não atrasa o arranque.
        void authService.sendPendingLogouts().catch(() => undefined);
      } catch (error) {
        console.error(
          "Erro ao inicializar a aplicação:",
          error
        );

        dispatch(setToken(null));
      } finally {
        if (isMounted) {
          onReady();
        }
      }
    }

    bootstrap();

    return () => {
      isMounted = false;
    };
  }, [dispatch, onReady]);

  return null;
}

function AppContent() {
  useThemeScheme();
  const router = useRouter();

  useEffect(() => {
    function handleDeepLink({
      url,
    }: {
      url: string;
    }) {
      if (!url) {
        return;
      }

      try {
        // A ligação não é descodificada antes: cada parâmetro é lido uma só vez (A05).
        const parsed = Linking.parse(url);

        let fallbackPath = "";

        try {
          fallbackPath = new URL(url).pathname.replace(
            /^\/+/,
            ""
          );
        } catch {
          fallbackPath = "";
        }

        const path = parsed.path ?? fallbackPath;

        if (!path) {
          return;
        }

        const params = parseLinkParams(url);

        if (path.includes("confirm-email")) {
          router.push({
            pathname: "/(auth)/confirm-email",
            params,
          });

          return;
        }

        if (path.includes("reset-password")) {
          router.push({
            pathname: "/(auth)/reset-password",
            params,
          });
        }
      } catch (error) {
        console.error(
          "Erro ao processar deep link:",
          error
        );
      }
    }

    const subscription = Linking.addEventListener(
      "url",
      handleDeepLink
    );

    Linking.getInitialURL()
      .then((url) => {
        if (url) {
          handleDeepLink({ url });
        }
      })
      .catch((error) => {
        console.error(
          "Erro ao obter o deep link inicial:",
          error
        );
      });

    return () => {
      subscription.remove();
    };
  }, [router]);

  return (
    <View style={styles.container}>
      <Slot />
      <Toast config={toastConfig} />
    </View>
  );
}

export default function RootLayout() {
  useThemeScheme();
  const [isAppReady, setIsAppReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const fontsSettled = fontsLoaded || !!fontError;

  useEffect(() => {
    if (fontsSettled) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsSettled]);

  // Asks whether the server is up as soon as the app opens (one shared check; see services/server.ts).
  useEffect(() => startServerAvailability(), []);
  const handleAppReady = useCallback(() => {
    setIsAppReady(true);
  }, []);

  if (!fontsSettled) return null;
  // Set before any text renders. Local files rarely fail; if they do, the system font is used instead of blocking.
  setFontsState(fontsLoaded ? "ready" : "failed");

  return (
    <Provider store={store}>
      <NativeTheme>
        <AppBootstrapper onReady={handleAppReady} />

        <ServerStatus availability={serverAvailability}>
          {isAppReady ? (
            <AppContent />
          ) : (
            <StartupState />
          )}
        </ServerStatus>
      </NativeTheme>
    </Provider>
  );
}

const styles = themedStyles(() => ({
  container: {
    flex: 1,
  },
}));

async function rememberStoredEmail(remember: (user: { id: string; email?: string }) => void) {
  try {
    // Sessions from before E8-03 may hold no stored profile, an older one without the email, or another account's.
    const me = store.getState().auth.user?.id;
    const stored = await SecureStore.getItemAsync("current_user");
    let user = stored ? JSON.parse(stored) : null;
    if (!user?.email || String(user.id) !== me) {
      user = await getCurrentUser();
      if (user) await SecureStore.setItemAsync("current_user", JSON.stringify(user));
    }
    if (user?.id) remember({ id: String(user.id), email: user.email });
  } catch {
    // Without it the account screen shows «—» until the next start; nothing else depends on the email.
  }
}
