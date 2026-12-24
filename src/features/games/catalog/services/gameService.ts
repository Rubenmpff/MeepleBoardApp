// src/features/games/catalog/services/gameService.ts

import api from "@/src/services/api";
import type { AxiosRequestConfig } from "axios";

import { Game } from "../types/Game";
import { GameSuggestion } from "../types/GameSuggestion";

/** A friend who has the game («Tenho»), as the friends list shows them. */
export interface GameFriendOwner { userId: string; userName: string; profilePictureUrl: string | null }

export interface PagedResponse<T> {
  data: T[];
  totalCount: number;
  pageSize: number;
  pageIndex: number;
  totalPages: number;
}

export type SearchSortOption =
  | "relevance"
  | "most_known"
  | "bgg_rating"
  | "year_desc"
  | "name_asc";

export type SearchSuggestionOptions = {
  isExpansion?: boolean;
  playerCount?: number;
  minBggRating?: number;
  sort?: SearchSortOption;
};

function buildSuggestionParams(
  query: string,
  offset: number,
  limit: number,
  options: SearchSuggestionOptions = {}
) {
  return {
    query,
    offset,
    limit,
    ...(options.isExpansion != null
      ? { isExpansion: options.isExpansion }
      : {}),
    ...(options.playerCount != null
      ? { playerCount: options.playerCount }
      : {}),
    ...(options.minBggRating != null
      ? { minBggRating: options.minBggRating }
      : {}),
    sort: options.sort ?? "relevance",
  };
}

/*
 * Single-flight global para pesquisas.
 *
 * Mesmo que duas instâncias do ecrã/hook tentem pedir exatamente a mesma
 * página ao mesmo tempo (algo que pode acontecer em Development), só sai
 * um pedido HTTP real para a API. Os restantes reutilizam a Promise.
 */
const inFlightSuggestionRequests =
  new Map<string, Promise<GameSuggestion[]>>();

function buildInFlightKey(
  endpoint: string,
  query: string,
  offset: number,
  limit: number,
  options: SearchSuggestionOptions
): string {
  return JSON.stringify({
    endpoint,
    query: query.trim().toLowerCase(),
    offset,
    limit,
    isExpansion: options.isExpansion ?? null,
    playerCount: options.playerCount ?? null,
    minBggRating: options.minBggRating ?? null,
    sort: options.sort ?? "relevance",
  });
}

async function getSuggestionsSingleFlight(
  endpoint: string,
  query: string,
  offset: number,
  limit: number,
  config: AxiosRequestConfig,
  options: SearchSuggestionOptions
): Promise<GameSuggestion[]> {
  const key = buildInFlightKey(
    endpoint,
    query,
    offset,
    limit,
    options
  );

  const existing =
    inFlightSuggestionRequests.get(key);

  if (existing) {
    return existing;
  }

  const request = api
    .get(endpoint, {
      ...config,
      params: {
        ...(config.params ?? {}),
        ...buildSuggestionParams(
          query,
          offset,
          limit,
          options
        ),
      },
    })
    .then((res) =>
      Array.isArray(res.data)
        ? (res.data as GameSuggestion[])
        : []
    )
    .finally(() => {
      if (
        inFlightSuggestionRequests.get(key) ===
        request
      ) {
        inFlightSuggestionRequests.delete(key);
      }
    });

  inFlightSuggestionRequests.set(
    key,
    request
  );

  return request;
}

const gameService = {
  /**
   * Amigos aceites com o jogo no estado «Tenho» cuja biblioteca o utilizador pode ver (regras aplicadas na API).
   */
  getFriendOwners: async (gameId: string): Promise<{ total: number; items: GameFriendOwner[] }> => {
    const res = await api.get(`/game/${gameId}/friend-owners`);
    return res.data;
  },

  /**
   * Retorna detalhes completos de um jogo por ID local.
   */
  getById: async (
    id: string,
    config: AxiosRequestConfig = {}
  ): Promise<Game> => {
    const res = await api.get(
      `/game/${id}`,
      config
    );

    return res.data;
  },

  /**
   * Devolve o jogo pelo BGG ID: a importação reutiliza o jogo local quando já existe (sem duplicar nem chamar o BGG)
   * e só importa quando falta.
   */
  searchOrImportByBggId: async (
    bggId: number
  ): Promise<Game> => {
    const imported =
      await api.post(
        `/game/import/${bggId}`
      );

    return imported.data;
  },

  searchOrImport: async (
    name: string
  ): Promise<Game> => {
    const res = await api.get(
      "/game/search",
      {
        params: { name },
      }
    );

    return res.data;
  },

  importByBggId: async (
    bggId: number,
    config: AxiosRequestConfig = {}
  ): Promise<Game> => {
    const res = await api.post(
      `/game/import/${bggId}`,
      null,
      config
    );

    return res.data;
  },

  /**
   * Jogos em destaque no BGG.
   */
  getHotGames: async (
    config: AxiosRequestConfig = {}
  ): Promise<Game[]> => {
    const res = await api.get(
      "/BGG/hot",
      config
    );

    return res.data ?? [];
  },

  /**
   * Pesquisa geral: jogos base + expansões.
   */
  getSuggestions: async (
    query: string,
    offset = 0,
    limit = 10,
    config: AxiosRequestConfig = {},
    options: SearchSuggestionOptions = {}
  ): Promise<GameSuggestion[]> =>
    getSuggestionsSingleFlight(
      "/game/suggestions",
      query,
      offset,
      limit,
      config,
      options
    ),

  /** FILT-TOTAL01: the real total of /game/suggestions for the same query and filters, counted by the API. */
  getSuggestionsTotal: async (
    query: string,
    options: SearchSuggestionOptions = {},
    config: AxiosRequestConfig = {}
  ): Promise<number> => {
    const params: Record<string, unknown> = { query: query.trim(), isExpansion: options.isExpansion, playerCount: options.playerCount, minBggRating: options.minBggRating, sort: options.sort ?? "relevance" };
    const res = await api.get("/game/suggestions/count", { ...config, params });
    return typeof res.data?.total === "number" ? res.data.total : 0;
  },

  /**
   * Pesquisa apenas jogos base.
   */
  getBaseGameSuggestions: async (
    query: string,
    offset = 0,
    limit = 10,
    config: AxiosRequestConfig = {},
    options: Omit<
      SearchSuggestionOptions,
      "isExpansion"
    > = {}
  ): Promise<GameSuggestion[]> =>
    getSuggestionsSingleFlight(
      "/game/base-search",
      query,
      offset,
      limit,
      config,
      {
        ...options,
        isExpansion: false,
      }
    ),

  /**
   * Pesquisa apenas expansões.
   */
  getExpansionSuggestions: async (
    query: string,
    offset = 0,
    limit = 10,
    config: AxiosRequestConfig = {},
    options: Omit<
      SearchSuggestionOptions,
      "isExpansion"
    > = {}
  ): Promise<GameSuggestion[]> =>
    getSuggestionsSingleFlight(
      "/game/expansion-suggestions",
      query,
      offset,
      limit,
      config,
      {
        ...options,
        isExpansion: true,
      }
    ),

  /** Expansions that can be indicated in a match of this game: only compatible ones, already in MeepleBoard (EXP01). */
  getMatchExpansions: async (baseGameId: string): Promise<GameSuggestion[]> => {
    const res = await api.get(`/game/${baseGameId}/expansions`);
    return Array.isArray(res.data) ? res.data : [];
  },

  getExpansionsOfBase: async (
    baseGameId: string,
    config: AxiosRequestConfig = {}
  ): Promise<GameSuggestion[]> => {
    const res = await api.get(
      `/game/${baseGameId}/expansion-suggestions`,
      config
    );

    return Array.isArray(res.data)
      ? res.data
      : [];
  },

  /**
   * Ranking de jogos ordenado pela fonte escolhida.
   */
  getRankings: async (
    pageIndex = 0,
    pageSize = 20,
    source:
      | "meepleboard"
      | "bgg" = "meepleboard",
    config: AxiosRequestConfig = {}
  ): Promise<PagedResponse<Game>> => {
    const res = await api.get(
      "/game/rankings",
      {
        ...config,
        params: {
          ...(config.params ?? {}),
          pageIndex,
          pageSize,
          source,
        },
      }
    );

    return res.data;
  },

  /**
   * Ranking pessoal.
   */
  getMyRankings: async (
    pageIndex = 0,
    pageSize = 20,
    config: AxiosRequestConfig = {}
  ): Promise<PagedResponse<Game>> => {
    const res = await api.get(
      "/game/rankings/mine",
      {
        ...config,
        params: {
          ...(config.params ?? {}),
          pageIndex,
          pageSize,
        },
      }
    );

    return res.data;
  },
};

export default gameService;
