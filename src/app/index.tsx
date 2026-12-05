// /app/index.tsx
import { useThemeScheme } from "@/src/ui/theme";
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import StartupState from "@/src/ui/StartupState";
import { ROUTES } from "../constants/routes";
import { tokenService } from "../services/tokenService";

export default function IndexPage() {
  useThemeScheme();
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const bootstrap = async () => {
      if (__DEV__) console.log("🚀 Bootstrapping...");

      try {
        const validToken = await tokenService.getValidToken();
        if (__DEV__) console.log("🔐 Token valid?", !!validToken);

        if (validToken) {
          // ✅ entra no grupo (app) onde está o Drawer
          router.replace(ROUTES.HOME);
        } else if (await tokenService.hasPersistentSession()) {
          // Sem rede para renovar agora: a sessão continua e renova
          // no próximo pedido, em vez de obrigar a entrar outra vez.
          router.replace(ROUTES.HOME);
        } else {
          // ✅ sem token → limpa e volta ao welcome
          await tokenService.clearAll();
          router.replace("/welcome");
        }
      } catch (err) {
        console.warn("❌ Bootstrap failed:", err);
        await tokenService.clearAll();
        router.replace("/welcome");
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, [router]);

  if (loading) {
    return (
      <StartupState redirecting />
    );
  }

  return null;
}
