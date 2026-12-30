import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import libraryService from "../services/libraryService";
import { isOfflineError } from "@/src/services/networkError";
import { UserGameLibrary, PlayedGame } from "../types/UserGameLibrary";
import { GameLibraryStatus } from "../types/GameLibraryStatus";
import { v4 as uuidv4 } from "uuid";

// --- Tipos brutos devolvidos pela API ---
type RawLibraryEntry = {
  id: string;
  gameId: string;
  bggId: number;
  gameName: string;
  gameImageUrl?: string;
  averageRating?: number;
  minPlayers?: number;
  maxPlayers?: number;
  minPlayTime?: number | null;
  maxPlayTime?: number | null;
  isExpansion?: boolean;
  isCooperative?: boolean;
  supportsSoloMode?: boolean;
  averageWeight?: number | null;
  bestPlayers?: string[];
  recommendedPlayers?: string[];
  playerPollVotes?: number | null;
  categories?: string[];
  mechanics?: string[];
  status: number;
  addedAt: string;
  lastPlayedAt?: string;
  totalTimesPlayed?: number;
  totalHoursPlayed?: number;
  pricePaid?: number;
};

// --- Adaptador de dados ---
export function adapt(raw: RawLibraryEntry): UserGameLibrary {
  return {
    id: raw.id,
    gameId: String(raw.gameId),
    bggId: Number(raw.bggId),
    gameName: raw.gameName,
    gameImageUrl: raw.gameImageUrl,
    status: raw.status,
    addedAt: raw.addedAt,
    lastPlayedAt: raw.lastPlayedAt,
    totalTimesPlayed: raw.totalTimesPlayed,
    totalHoursPlayed: raw.totalHoursPlayed,
    pricePaid: raw.pricePaid ?? undefined,
    game: {
      id: String(raw.gameId),
      name: raw.gameName,
      imageUrl: raw.gameImageUrl,
      bggId: Number(raw.bggId),
      averageRating: raw.averageRating,
      minPlayers: raw.minPlayers,
      maxPlayers: raw.maxPlayers,
      minPlayTime: raw.minPlayTime ?? null,
      maxPlayTime: raw.maxPlayTime ?? null,
      isExpansion: raw.isExpansion,
      isCooperative: raw.isCooperative,
      supportsSoloMode: raw.supportsSoloMode,
      averageWeight: raw.averageWeight ?? null,
      bestPlayers: raw.bestPlayers ?? [],
      recommendedPlayers: raw.recommendedPlayers ?? [],
      playerPollVotes: raw.playerPollVotes ?? null,
      categories: raw.categories ?? [],
      mechanics: raw.mechanics ?? [],
    },
  };
}

// --- Thunks ---
export const fetchUserLibrary = createAsyncThunk<UserGameLibrary[], string>(
  "library/fetchUserLibrary",
  async (userId) => {
    const rawData = await libraryService.getUserLibrary(userId);

    // --- Tratamento robusto do retorno ---
    let list: RawLibraryEntry[] = [];

    if (!rawData) {
      console.warn("⚠️ API returned empty response (null/undefined)");
    } else if (Array.isArray(rawData)) {
      list = rawData;
    } else if (Array.isArray((rawData as any).games)) {
      // Caso backend devolva { games: [...] }
      list = (rawData as any).games;
    } else {
      console.error("⚠️ API returned unexpected format:", rawData);
    }

    return list.map(adapt);
  }
);

export const addGameToLibrary = createAsyncThunk<
  UserGameLibrary,
  { userId: string; gameId: string; bggId?: number; gameName: string; status: GameLibraryStatus; pricePaid?: number }
>(
  "library/addGameToLibrary",
  async ({ userId, gameId, bggId, gameName, status, pricePaid }) => {
    await libraryService.addGameToLibrary(userId, gameId, gameName, status, pricePaid);

    return {
      id: uuidv4(),
      gameId,
      bggId: bggId ?? 0,
      gameName,
      status,
      addedAt: new Date().toISOString(),
      pricePaid,
      game: { id: gameId, name: gameName, imageUrl: undefined, bggId: bggId ?? 0 },
    };
  }
);

export const removeGameFromLibrary = createAsyncThunk<
  string,
  { userId: string; gameId: string }
>("library/removeGameFromLibrary", async ({ userId, gameId }) => {
  await libraryService.removeGameFromLibrary(userId, gameId);
  return gameId;
});

export const updateGameInLibrary = createAsyncThunk<
  { gameId: string; status: GameLibraryStatus; pricePaid?: number | null },
  { userId: string; gameId: string; status: GameLibraryStatus; pricePaid?: number | null }
>("library/updateGameInLibrary", async ({ userId, gameId, status, pricePaid }) => {
  await libraryService.updateGameInLibrary(userId, gameId, status, pricePaid);
  return { gameId, status, pricePaid };
});

export const fetchPlayedGames = createAsyncThunk<PlayedGame[], string>(
  "library/fetchPlayedGames",
  async (userId) => {
    const raw = await libraryService.getPlayedGames(userId);
    return raw.map((r: any) => ({
      gameId: String(r.gameId),
      gameName: r.gameName,
      gameImageUrl: r.gameImageUrl,
      averageRating: r.averageRating,
      minPlayers: r.minPlayers,
      maxPlayers: r.maxPlayers,
      minPlayTime: r.minPlayTime ?? null,
      maxPlayTime: r.maxPlayTime ?? null,
      isExpansion: r.isExpansion,
      isCooperative: r.isCooperative,
      supportsSoloMode: r.supportsSoloMode,
      averageWeight: r.averageWeight ?? null,
      bestPlayers: r.bestPlayers ?? [],
      recommendedPlayers: r.recommendedPlayers ?? [],
      playerPollVotes: r.playerPollVotes ?? null,
      categories: r.categories ?? [],
      mechanics: r.mechanics ?? [],
      timesPlayed: r.timesPlayed,
      lastPlayedAt: r.lastPlayedAt,
      inLibrary: r.inLibrary,
      status: r.status,
      pricePaid: r.pricePaid,
    }));
  }
);

// --- Estado ---
// E8-01: each list remembers whose it is (`owner`) and which account was last asked for (`requested`), so another
// account's data is never shown or overwritten by a late answer; a failed refresh keeps the last list and says whether
// the network was missing (`…Offline`).
type LibraryState = {
  items: UserGameLibrary[];
  loading: boolean;
  error: string | null;
  errorOffline: boolean;
  owner: string | null;
  requested: string | null;
  playedGames: PlayedGame[];
  playedGamesLoading: boolean;
  playedGamesError: string | null;
  playedGamesOffline: boolean;
  playedOwner: string | null;
  playedRequested: string | null;
};

const initialState: LibraryState = {
  items: [],
  loading: false,
  error: null,
  errorOffline: false,
  owner: null,
  requested: null,
  playedGames: [],
  playedGamesLoading: false,
  playedGamesError: null,
  playedGamesOffline: false,
  playedOwner: null,
  playedRequested: null,
};

// --- Slice ---
const librarySlice = createSlice({
  name: "library",
  initialState,
  reducers: {
    clearLibrary: (state) => {
      state.items = [];
    },
    addLocalEntry: (state, action: PayloadAction<UserGameLibrary>) => {
      state.items.push(action.payload);
    },
    removeLocalEntry: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((g) => g.gameId !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUserLibrary.pending, (state, action) => {
        if (state.owner !== action.meta.arg) { state.items = []; state.owner = null; }
        state.requested = action.meta.arg;
        state.loading = true;
        state.error = null;
        state.errorOffline = false;
      })
      .addCase(fetchUserLibrary.fulfilled, (state, action) => {
        if (state.requested !== action.meta.arg) return;
        state.items = action.payload;
        state.owner = action.meta.arg;
        state.loading = false;
      })
      .addCase(fetchUserLibrary.rejected, (state, action) => {
        if (state.requested !== action.meta.arg) return;
        state.loading = false;
        state.error = action.error.message ?? "Failed to load library";
        state.errorOffline = isOfflineError(action.error);
      })
      .addCase(addGameToLibrary.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(removeGameFromLibrary.fulfilled, (state, action) => {
        state.items = state.items.filter((g) => g.gameId !== action.payload);
        const played = state.playedGames.find(g => g.gameId === action.payload);
        if (played) { played.inLibrary = false; played.status = undefined; played.pricePaid = undefined; }
      })
      .addCase(updateGameInLibrary.fulfilled, (state, action) => {
        const { gameId, status, pricePaid } = action.payload;
        const entry = state.items.find((g) => g.gameId === gameId);
        if (entry) {
          entry.status = status;
          entry.pricePaid = pricePaid ?? undefined;
        }
        const played = state.playedGames.find(g => g.gameId === gameId);
        if (played) { played.status = status; played.pricePaid = pricePaid ?? undefined; }
      })
      .addCase(fetchPlayedGames.pending, (state, action) => {
        if (state.playedOwner !== action.meta.arg) { state.playedGames = []; state.playedOwner = null; }
        state.playedRequested = action.meta.arg;
        state.playedGamesLoading = true;
        state.playedGamesError = null;
        state.playedGamesOffline = false;
      })
      .addCase(fetchPlayedGames.fulfilled, (state, action) => {
        if (state.playedRequested !== action.meta.arg) return;
        state.playedGames = action.payload;
        state.playedOwner = action.meta.arg;
        state.playedGamesLoading = false;
        state.playedGamesError = null;
      })
      .addCase(fetchPlayedGames.rejected, (state, action) => {
        if (state.playedRequested !== action.meta.arg) return;
        state.playedGamesLoading = false;
        state.playedGamesError = action.error.message ?? "Failed to load played games";
        state.playedGamesOffline = isOfflineError(action.error);
      })
      // Signing out forgets the whole library (the next person starts empty).
      .addMatcher(action => action.type === "auth/logout", () => initialState);
  },
});

export const { clearLibrary, addLocalEntry, removeLocalEntry } = librarySlice.actions;
export default librarySlice.reducer;
