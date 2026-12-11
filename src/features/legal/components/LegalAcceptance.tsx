/**
 * C12/D8: the versions this account must accept now — each opens its published text — and one explicit acceptance.
 * The server records the exact versions, the moment and where («prompt»); a version replaced meanwhile is reloaded.
 */
import { useState } from "react";
import { Linking, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Button, List, Note, Row, Section, SwitchRow } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import legalService, { LegalStatus } from "../services/legalService";

export default function LegalAcceptance({ status, onAccepted }: { status: LegalStatus; onAccepted: () => void }) {
  useThemeScheme();
  const { t } = useTranslation("settings");
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pending = status.documents.filter(i => i.document.requiresAcceptance && !i.accepted);

  async function accept() {
    if (!agreed || sending) return;
    setSending(true); setProblem(null);
    try { await legalService.accept(pending.map(i => i.document.id)); onAccepted(); }
    catch (err: any) { setProblem(t(err?.response?.status === 409 ? "legal.stale" : "legal.acceptError")); if (err?.response?.status === 409) onAccepted(); }
    finally { setSending(false); }
  }

  return <Section title={t("legal.toAcceptTitle")}>
    <Note>{t("legal.toAcceptNote")}</Note>
    <List>{pending.map((i, n) => <Row key={i.document.id} first={n === 0} title={i.document.title}
      subtitle={[t("legal.version", { version: i.document.version }), i.acceptedVersion ? t("legal.previouslyAccepted", { version: i.acceptedVersion }) : null].filter(Boolean).join(" · ")}
      accessibilityHint={t("legal.openHint")} onPress={() => { void Linking.openURL(i.document.url); }} />)}</List>
    <View style={styles.accept}>
      <List><SwitchRow first title={t("legal.agree")} value={agreed} onChange={setAgreed} /></List>
      {!!problem && <Note>{problem}</Note>}
      <Button variant="primary" title={t("legal.accept")} onPress={accept} loading={sending} disabled={!agreed || sending} />
    </View>
  </Section>;
}

const styles = themedStyles(() => ({ accept: { gap: space.sm } }));
