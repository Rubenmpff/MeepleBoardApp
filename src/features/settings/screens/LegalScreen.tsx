/**
 * C12/D8: the legal documents in force — each with its version and, for the ones accepted, the version accepted and
 * when (from the server). Opening one shows its published text. Privacy is informative. Nothing published yet is said.
 */
import { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenState from "@/src/ui/ScreenState";
import { Badge, List, Note, Row, Section } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { formatDate } from "@/src/ui/format";
import legalService, { LegalStatus } from "@/src/features/legal/services/legalService";
import LegalAcceptance from "@/src/features/legal/components/LegalAcceptance";

export default function LegalScreen() {
  useThemeScheme();
  const { t, i18n } = useTranslation("settings");
  const [status, setStatus] = useState<LegalStatus | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => { setError(false); legalService.mine().then(setStatus).catch(() => setError(true)); }, []);
  useEffect(load, [load]);
  const title = t("legal.title");
  if (error) return <ScreenLayout title={title}><ScreenState error message={t("legal.loadError")} onRetry={load} retryLabel={t("legal.retry")} /></ScreenLayout>;
  if (!status) return <ScreenLayout title={title}><ScreenState loading message={t("legal.loading")} /></ScreenLayout>;
  return <ScreenLayout title={title}>
    <ScrollView contentContainerStyle={styles.content}>
      {status.pending && <LegalAcceptance status={status} onAccepted={load} />}
      <Section title={t("legal.inForce")}>
        {status.documents.length ? <List>{status.documents.map((item, i) => {
          const d = item.document;
          const state = !d.requiresAcceptance ? t("legal.informative") : item.accepted ? t("legal.acceptedOn", { version: item.acceptedVersion, date: formatDate(item.acceptedAt!, i18n.language) }) : t("legal.toAccept");
          return <Row key={d.id} first={i === 0} title={d.title} subtitle={`${t("legal.version", { version: d.version })} · ${state}`}
            detail={d.requiresAcceptance && !item.accepted ? <Badge label={t("legal.pendingShort")} tone="pending" /> : undefined}
            accessibilityHint={t("legal.openHint")} onPress={() => { void Linking.openURL(d.url); }} />;
        })}</List> : <Note>{t("legal.nonePublished")}</Note>}
        <Note>{t("legal.serverNote")}</Note>
      </Section>
    </ScrollView>
  </ScreenLayout>;
}

const styles = themedStyles(() => ({ content: { padding: space.lg, paddingTop: space.xs, paddingBottom: 40, gap: space.lg } }));
