// E8-13: an account with no match at all is told to register one, not to change filters or look at last year.
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button, EmptyState } from "@/src/ui/components";
import { ROUTES } from "@/src/constants/routes";
import { usePlayedGames } from "@/src/features/library/hooks/usePlayedGames";

/** True once the played games are known and there are none (while unknown, the period's empty state stays). */
export function useNeverPlayed() {
  const { playedGames, loaded, error } = usePlayedGames();
  return loaded && !error && playedGames.length === 0;
}

export default function NeverPlayed() {
  const { t } = useTranslation("statistics");
  const router = useRouter();
  return <EmptyState title={t("neverTitle")} message={t("neverHint")}
    action={<Button title={t("registerMatch")} icon="plus" onPress={() => router.push(ROUTES.REGISTER_MATCH as never)} />} />;
}
