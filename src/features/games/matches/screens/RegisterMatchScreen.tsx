import { themedStyles, useThemeScheme } from "@/src/ui/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import React, { useEffect, useState } from "react";

import { useLocalSearchParams } from "expo-router";
import { useSelector } from "react-redux";

import { UI_COLORS as COLORS } from "@/src/styles/appTheme";
import MatchRegistration from "@/src/features/games/matches/components/MatchRegistration";
import gameService from "@/src/features/games/catalog/services/gameService";
import { Game } from "@/src/features/games/catalog/types/Game";
import { RootState } from "@/src/store/store";

// Optional ?gameId= preselects the game (from a game page or the library) and ?friendId=&friendName= a friend (from their
// profile or «O que podemos jogar»); without them the form starts empty.
export default function RegisterMatchScreen() {
  useThemeScheme();
  const user = useSelector((state: RootState) => state.auth.user);
  const { gameId, friendId, friendName } = useLocalSearchParams<{ gameId?: string; friendId?: string; friendName?: string }>();
  const [initialPlayers] = useState(() => friendId && friendName ? [{ id: friendId, userName: friendName }] : []);
  const [initialGame, setInitialGame] = useState<Game | null>(null);
  useEffect(() => {
    if (!gameId) return;
    let active = true;
    gameService.getById(gameId).then(game => { if (active) setInitialGame(game); }).catch(() => { /* the form stays usable without the preselection */ });
    return () => { active = false; };
  }, [gameId]);

  return (
    <SafeAreaView style={styles.container}>
      <MatchRegistration initialGame={initialGame} initialPlayers={initialPlayers} currentUser={user ? { id: user.id, userName: user.userName } : undefined} />
    </SafeAreaView>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: COLORS.background },
}));
