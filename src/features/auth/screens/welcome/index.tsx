// Entrada: what MeepleBoard is, Entrar and Criar conta, and the legal documents in force (from the server, by version;
// nothing before they are published).
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import { Button, Note } from "@/src/ui/components";
import { colors, space, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import legalService, { LegalDocument } from "@/src/features/legal/services/legalService";
import AuthLayout from "../../components/AuthLayout";
import LegalLinks from "../../components/LegalLinks";

export default function Welcome() {
  useThemeScheme();
  const router = useRouter();
  const { t } = useTranslation("auth");
  const [legal, setLegal] = useState<LegalDocument[]>([]);
  useEffect(() => { legalService.current().then(d => setLegal(Array.isArray(d) ? d : [])).catch(() => setLegal([])); }, []);
  return <AuthLayout title={t("welcome.title")}>
    <Text style={[type.body, { color: colors.muted }]}>{t("welcome.subtitle")}</Text>
    <Button variant="primary" title={t("welcome.login")} onPress={() => router.push("/signin")} />
    <Button title={t("welcome.signUp")} onPress={() => router.push("/signup")} />
    {legal.length > 0 && <View style={styles.legal}>
      <Note>{t("welcome.termsIntro")}</Note>
      <LegalLinks documents={legal} />
    </View>}
  </AuthLayout>;
}

const styles = themedStyles(() => ({ legal: { gap: space.xs, paddingTop: space.sm } }));
