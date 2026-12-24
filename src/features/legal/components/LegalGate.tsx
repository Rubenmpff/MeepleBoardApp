/**
 * C12/D8: at each entry (and when the app comes back), if a current version must be accepted, the app waits behind
 * this screen until it is accepted — or the person signs out. Nothing is accepted for them; a failed check never blocks.
 */
import { useCallback, useEffect, useState } from "react";
import { AppState, Modal, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/src/ui/Text";
import { Button } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { authService } from "@/src/features/auth/services/authService";
import { forgetSessionMemory } from "@/src/features/auth/services/forgetSession";
import legalService, { LegalStatus } from "../services/legalService";
import LegalAcceptance from "./LegalAcceptance";
import { onLegalRequired } from "../legalSignal";

export default function LegalGate() {
  useThemeScheme();
  const { t } = useTranslation("settings");
  const router = useRouter();
  const [status, setStatus] = useState<LegalStatus | null>(null);
  const check = useCallback(() => { legalService.mine().then(setStatus).catch(() => setStatus(null)); }, []);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener("change", s => { if (s === "active") check(); });
    const off = onLegalRequired(check);
    return () => { sub.remove(); off(); };
  }, [check]);
  const signOut = async () => { await authService.logout().catch(() => undefined); forgetSessionMemory(); setStatus(null); router.replace("/welcome"); };
  return <Modal visible={!!status?.pending} animationType="slide" onRequestClose={() => undefined}>
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={type.title} accessibilityRole="header">{t("legal.gateTitle")}</Text>
        <Text style={type.body}>{t("legal.gateMessage")}</Text>
        {status && <LegalAcceptance status={status} onAccepted={check} />}
        <Button variant="plain" title={t("logout.button")} onPress={signOut} />
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.lg },
}));
