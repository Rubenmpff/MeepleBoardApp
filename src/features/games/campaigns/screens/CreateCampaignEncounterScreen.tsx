/**
 * «Novo encontro» (P2): the match registration in the campaign's context. Route /(app)/games/campaigns/encounter/create
 * with only ?campaignId= — the campaign, its game and its members are read from the API (never passed in the route).
 * The game is the campaign's and cannot change; only accepted members play; «Título do encontro»; the match and the
 * encounter are saved together in one request, with the registration's duplicate protection.
 */
import { useCallback, useEffect, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenState from "@/src/ui/ScreenState";
import { colors, space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { RootState } from "@/src/store/store";
import RegisterMatchForm from "@/src/features/games/matches/components/RegisterMatchForm";
import gameService from "@/src/features/games/catalog/services/gameService";
import { Game } from "@/src/features/games/catalog/types/Game";
import campaignService from "../services/campaignService";
import { Campaign } from "../types/Campaign";

type Context = { campaign: Campaign; game: Game };

export default function CreateCampaignEncounterScreen() {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const { campaignId } = useLocalSearchParams<{ campaignId?: string }>();
  const [context, setContext] = useState<Context | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!campaignId) { setFailed(true); return; }
    setFailed(false);
    try {
      const campaign = await campaignService.getById(campaignId);
      // The game's catalogue modes matter for the registration; its name alone is enough if it cannot be read.
      const game = await gameService.getById(campaign.gameId).catch(() => null) ?? { id: campaign.gameId, name: campaign.gameName ?? "" } as Game;
      setContext({ campaign, game });
    } catch { setFailed(true); }
  }, [campaignId]);
  useEffect(() => { void load(); }, [load]);

  const me = user ? { id: user.id, userName: user.userName } : undefined;
  const members = context?.campaign.members.filter(m => m.status === "Accepted").map(m => ({ userId: m.userId, userName: m.userName })) ?? [];
  const isMember = !!me && !!context && (context.campaign.creatorId === me.id || members.some(m => m.userId === me.id));
  const blocked = failed || (!!context && !isMember);

  return <SafeAreaView style={styles.container}>
    {!context || blocked ? <>
      <ScreenHeader mode="cancel" title={t("campaignEncounter.title")} onLeftPress={() => router.back()} />
      <ScreenState loading={!blocked} error={blocked} message={t(!blocked ? "campaignEncounter.loading" : failed ? "campaignEncounter.loadError" : "campaignEncounter.notMember")}
        onRetry={failed ? load : undefined} retryLabel={t("campaignEncounter.retry")} />
    </> : <RegisterMatchForm currentUser={me} onRegistered={() => router.back()}
      campaign={{ id: context.campaign.id, name: context.campaign.name, game: context.game, members }} />}
  </SafeAreaView>;
}

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background, gap: space.md },
}));
