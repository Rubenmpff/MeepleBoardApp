/**
 * «Quem ganha» (C8) on the game page: computed by the API over your own matches of this game. A bar of wins in each
 * person's colour («tu» in the action colour) with each one's wins and the competitive matches with a result they played
 * («Tu 17 de 29»); explicit results only. Ties for first
 * give nobody a win, every winner of a shared victory gets one, and older records and «não definido» are said apart,
 * never turned into wins. With fewer than three competitive matches with a result it says so instead of comparing.
 * Cooperative and solo results are one line each.
 */
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/src/ui/Text";
import { Avatar, Note, ProportionBar, Section } from "@/src/ui/components";
import { personTints, space, strong, type, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { WhoWins as Data } from "../../matches/services/matchService";

export const MIN_TO_COMPARE = 3;

export default function WhoWins({ data, me }: { data: Data | null; me?: string }) {
  useThemeScheme();
  const { t } = useTranslation("games");
  if (!data || data.matches === 0) return null;
  const withResult = data.decided + data.draws;
  const tint = personTints(data.players.map(p => p.userId), me);
  const name = (p: Data["players"][number]) => p.userId === me ? t("whoWins.you") : p.userName;
  const winners = data.players.filter(p => p.wins > 0);
  const apart = [
    data.shared ? t("whoWins.shared", { count: data.shared }) : null,
    data.draws ? t("whoWins.draws", { count: data.draws }) : null,
    data.undefined ? t("whoWins.undefined", { count: data.undefined }) : null,
    data.legacy ? t("whoWins.legacy", { count: data.legacy }) : null,
  ].filter(Boolean).join(" · ");
  const other = [
    data.cooperative ? t("whoWins.cooperative", { wins: data.cooperativeWins, count: data.cooperative }) : null,
    data.solo ? t("whoWins.solo", { wins: data.soloWins, count: data.solo }) : null,
  ].filter(Boolean) as string[];
  if (!withResult && !other.length) return <Section title={t("whoWins.title")}><Note>{apart || t("whoWins.none")}</Note></Section>;
  return <Section title={t("whoWins.title")} note={withResult ? t("whoWins.over", { count: withResult }) : undefined}>
    {withResult > 0 && withResult < MIN_TO_COMPARE && <Note>{t("whoWins.few", { count: withResult, min: MIN_TO_COMPARE })}</Note>}
    {withResult >= MIN_TO_COMPARE && <View style={styles.block} accessible accessibilityLabel={`${t("whoWins.title")}: ${data.players.map(p => `${name(p)} ${t("whoWins.winsCount", { count: p.wins })} ${t("whoWins.ofMatches", { count: p.matches })}`).join(", ")}`}>
      {winners.length ? <ProportionBar height={12} parts={winners.map(p => ({ value: p.wins, color: tint(p.userId)?.[0] ?? "" }))} />
        : <Note>{t("whoWins.noWinner")}</Note>}
      <View style={styles.legend}>
        {data.players.map(p => <View key={p.userId} style={styles.person}>
          <Avatar name={p.userName} tint={tint(p.userId)} size={26} />
          <Text style={[type.body, p.userId === me && strong, styles.name]} numberOfLines={1}>{name(p)}</Text>
          <Text style={[type.body, strong, styles.num]}>{p.wins}</Text>
          <Text style={[type.caption, styles.num]}>{t("whoWins.ofMatches", { count: p.matches })}</Text>
        </View>)}
      </View>
    </View>}
    {other.map(line => <Text key={line} style={type.body}>{line}</Text>)}
    {!!apart && <Note>{apart}</Note>}
  </Section>;
}

const styles = themedStyles(() => ({
  block: { gap: space.sm },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.lg, rowGap: space.sm },
  person: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%" },
  name: { flexShrink: 1 }, // a long name is cut, never pushing the count off the screen
  num: { fontVariant: ["tabular-nums"] },
}));
