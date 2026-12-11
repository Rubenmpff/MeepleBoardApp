// C12/D8: the legal documents in force, each opening its published text; nothing is shown before they are published.
import { Linking } from "react-native";
import { useTranslation } from "react-i18next";
import { List, Row } from "@/src/ui/components";
import { LegalDocument } from "@/src/features/legal/services/legalService";

export default function LegalLinks({ documents }: { documents: LegalDocument[] }) {
  const { t } = useTranslation("auth");
  if (!documents.length) return null;
  return <List>{documents.map((d, i) => <Row key={d.id} first={i === 0} title={d.title} subtitle={t("legal.version", { version: d.version })} tone="link"
    accessibilityHint={t("legal.openHint")} onPress={() => { void Linking.openURL(d.url); }} />)}</List>;
}
