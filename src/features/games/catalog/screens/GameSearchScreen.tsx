import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { View, FlatList, ActivityIndicator, Modal, Alert, TouchableOpacity, ScrollView, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import { Image } from "expo-image";
import {
  router,
  useFocusEffect,
} from "expo-router";
import { useTranslation } from "react-i18next";
import * as Haptics from "expo-haptics";
import Toast from "react-native-toast-message";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmbeddedScreen } from "@/src/ui/ScreenLayout";
import { Button, Card, Chip, FilterChips, Row, Glyph, SearchField, Section } from "@/src/ui/components";
import { colors as ui, themedStyles, media, type, useThemeScheme } from "@/src/ui/theme";
import { ROUTES as APP_ROUTES, ROUTES } from "@/src/constants/routes";
import ScreenHeader from "@/src/ui/ScreenHeader";
import ScreenState from "@/src/ui/ScreenState";
import { useGameSuggestions } from "../hooks/useGameSuggestions";
import { useSuggestionSummary } from "../hooks/useSuggestionTotal";
import type { SuggestionSummary } from "../services/gameService";
import BggAttribution from "@/src/ui/BggAttribution";
import { locale } from "@/src/ui/format";
import { useRecentSearches } from "../hooks/useRecentSearches";
import { useHotGames } from "../hooks/useHotGames";
import { useIsOnline } from "../hooks/useIsOnline";
import { useUserLibrary } from "@/src/features/library/hooks/useUserLibrary";
import { usePlayedGames } from "@/src/features/library/hooks/usePlayedGames";
import { useLibraryActions } from "@/src/features/library/hooks/useLibraryActions";
import searchResultsCache from "../services/searchResultsCache";

import { GameListItem } from "../components/GameListItem";
import {
  GameSearchFiltersSheet,
  SearchFilters,
  EMPTY_SEARCH_FILTERS,
  countActiveSearchFilters,
  applySearchFilters,
  searchFilterItems,
} from "../components/GameSearchFiltersSheet";
import { ActiveFilters, ListToolbar } from "@/src/ui/Filters";
import { recall, useAccountId, useAccountPreference, useRemember, useRememberedRef } from "@/src/shared/hooks/useAccountMemory";
import {
  GameSearchSortSheet,
  SearchSortOption,
  sortSearchResults,
} from "../components/GameSearchSortSheet";
import AddToLibraryModal from "@/src/features/library/components/AddToLibraryModal";
import { GameLibraryStatus } from "@/src/features/library/types/GameLibraryStatus";
import ManageLibraryEntryModal from "@/src/features/library/components/ManageLibraryEntryModal";

import { Game } from "../types/Game";
import { GameSuggestion } from "../types/GameSuggestion";
import { normalizeToGame } from "../utils/normalizeToGame";
import { UserGameLibrary } from "@/src/features/library/types/UserGameLibrary";
import gameService from "../services/gameService";

const logPrefix =
  "📚 [GameSearchScreen]";

const logInfo = (
  msg: string,
  data?: any
) =>
  __DEV__ &&
  console.log(
    `${logPrefix} ℹ️ ${msg}`,
    data ?? ""
  );

const logError = (
  msg: string,
  data?: any
) =>
  __DEV__ &&
  console.error(
    `${logPrefix} ❌ ${msg}`,
    data ?? ""
  );

type TypeFilter =
  | "all"
  | "base"
  | "expansion";

const MIN_NETWORK_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 450;
const COVER_REFRESH_DELAY_MS = 1600;
const ENABLE_SILENT_COVER_REFRESH = false;

const EMPTY_GUID =
  "00000000-0000-0000-0000-000000000000";

const isValidLocalId = (
  id?: string | null
): id is string =>
  !!id && id !== EMPTY_GUID;

export default function GameSearchScreen() {
  // E8-08: with larger text the tiles widen with it, so a title fits in two lines instead of breaking a word.
  const { fontScale } = useWindowDimensions();
  const tileWidth = Math.round(76 * Math.min(Math.max(fontScale, 1), 1.6));
  useThemeScheme();
  // Inside Jogos the hub owns the header; standalone (/games/search) keeps its own.
  const embedded = React.useContext(EmbeddedScreen);
  const { t, i18n } =
    useTranslation("games");
  // Search, type, filters and position are kept per account while the app is open; sort is saved on the device.
  const account = useAccountId();

  const [query, setQuery] =
    useState(() => recall(account, "discover:query", ""));

  const [
    typeFilter,
    setTypeFilter,
  ] =
    useState<TypeFilter>(() => recall<TypeFilter>(account, "discover:type", "all"));

  const [filters, setFilters] =
    useState<SearchFilters>(() =>
      recall(account, "discover:filters", EMPTY_SEARCH_FILTERS)
    );

  const [
    filtersVisible,
    setFiltersVisible,
  ] = useState(false);

  const [sort, setSort] =
    useState<SearchSortOption>(() =>
      recall<SearchSortOption>(account, "discover:sort", "relevance")
    );
  useRemember("discover:query", query);
  useRemember("discover:type", typeFilter);
  useRemember("discover:filters", filters);
  useRemember("discover:sort", sort);
  const sortPreference = useAccountPreference<SearchSortOption>("discover-sort", "relevance",
    v => ["relevance", "most_known", "bgg_rating", "year_desc", "name_asc"].includes(v));
  const sortRestored = useRef(false);
  useEffect(() => {
    if (!sortPreference.loaded) return;
    if (!sortRestored.current) { sortRestored.current = true; if (sortPreference.value !== sort) setSort(sortPreference.value); return; }
    if (sortPreference.value !== sort) sortPreference.setValue(sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortPreference.loaded, sort]);
  const listScroll = useRememberedRef("discover:scroll", 0);

  const [
    sortVisible,
    setSortVisible,
  ] = useState(false);

  const [
    usedCacheWhileOffline,
    setUsedCacheWhileOffline,
  ] = useState(false);

  const [
    selectedGame,
    setSelected,
  ] = useState<
    Game | GameSuggestion | null
  >(null);

  const [
    addVisible,
    setAddVisible,
  ] = useState(false);

  const [
    manageVisible,
    setManageVisible,
  ] = useState(false);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    silentCoverRefreshInFlight,
    setSilentCoverRefreshInFlight,
  ] = useState(false);

  const [
    localPool,
    setLocalPool,
  ] = useState<Game[]>([]);

  /*
   * Paginação por botão («Carregar mais jogos»): só o utilizador pede a página seguinte, 10 de cada vez.
   *
   * loadMoreInFlightRef:
   * - impede dois pedidos de paginação em simultâneo (toques repetidos);
   * - complementa a proteção já existente dentro de useGameSuggestions.
   */
  const loadMoreInFlightRef =
    useRef(false);

  /*
   * Refresh silencioso das capas:
   * - no máximo uma tentativa por configuração de pesquisa;
   * - generation invalida timers/pedidos quando a pesquisa muda.
   */
  const coverRefreshAttemptedRef =
    useRef(false);

  const coverRefreshGenerationRef =
    useRef(0);

  const isExpansion =
    typeFilter === "all"
      ? undefined
      : typeFilter ===
      "expansion";

  const {
    suggestions,
    error: suggestionsError,
    loading:
    loadingSuggestions,
    fetchSuggestions,
    hasMore,
    resetSuggestions,
  } = useGameSuggestions(
    "all",
    {
      isExpansion,
      playerCount:
        filters.playerCount,
      minBggRating:
        filters.minBggRating,
      sort,
    }
  );

  const { library } =
    useUserLibrary();

  const { playedGames } =
    usePlayedGames();

  /*
   * Mantém extraData estável entre renders.
   * Um array inline em extraData mudava de referência em todos os renders
   * e podia obrigar a FlatList a atualizar itens sem necessidade.
   */
  const listExtraData =
    useMemo(
      () => ({
        library,
        playedGames,
      }),
      [
        library,
        playedGames,
      ]
    );

  const {
    addGame,
    loading:
    updatingLibrary,
  } = useLibraryActions();

  const {
    recentSearches,
    addSearch,
    removeSearch,
    clearSearches,
  } = useRecentSearches();

  const { hotGames } =
    useHotGames();

  const isOnline =
    useIsOnline();

  const normalizedQuery =
    query
      .trim()
      .toLowerCase();

  const summary =
    useSuggestionSummary(
      normalizedQuery,
      { isExpansion, playerCount: filters.playerCount, minBggRating: filters.minBggRating, sort },
      isOnline && normalizedQuery.length >= MIN_NETWORK_SEARCH_LENGTH,
      SEARCH_DEBOUNCE_MS
    );
  const total = summary?.total ?? null;
  // The list shows the API's pages (not the offline/local fallback): «Carregar mais jogos» and the notes apply.
  const networkResults = isOnline && normalizedQuery.length >= MIN_NETWORK_SEARCH_LENGTH;

  const searchConfigurationKey =
    useMemo(
      () =>
        JSON.stringify({
          query:
            normalizedQuery,
          typeFilter,
          playerCount:
            filters.playerCount ??
            null,
          minBggRating:
            filters.minBggRating ??
            null,
          sort,
        }),
      [
        normalizedQuery,
        typeFilter,
        filters.playerCount,
        filters.minBggRating,
        sort,
      ]
    );

  /*
   * Cada nova configuração pode fazer uma única tentativa de refresh
   * silencioso das capas.
   */
  useEffect(() => {
    coverRefreshAttemptedRef.current =
      false;

    coverRefreshGenerationRef.current +=
      1;

    setSilentCoverRefreshInFlight(
      false
    );
  }, [searchConfigurationKey]);

  /*
   * Uma nova pesquisa/configuração começa sempre sem paginação pendente.
   */
  useEffect(() => {
    loadMoreInFlightRef.current =
      false;
  }, [
    normalizedQuery,
    typeFilter,
    filters.playerCount,
    filters.minBggRating,
    sort,
  ]);

  /*
   * Pool exclusivamente local/cache.
   *
   * É utilizado para:
   * - pesquisa instantânea com 1 carácter;
   * - fallback offline.
   *
   * Com 2+ caracteres e internet disponível, a lista apresentada vem
   * diretamente do backend, porque é lá que filtros, sort e paginação
   * são aplicados globalmente.
   */
  useEffect(() => {
    let active = true;

    searchResultsCache
      .getAllCachedGames()
      .then((cached) => {
        if (!active) {
          return;
        }

        const fromLibrary: Game[] =
          library
            .map(
              (entry) =>
                entry.game
            )
            .filter(
              (
                game
              ): game is Game =>
                !!game
            );

        const merged =
          new Map<
            string,
            Game
          >();

        [
          ...fromLibrary,
          ...cached,
          ...hotGames,
        ].forEach((game) => {
          const key =
            game.bggId
              ? `bgg-${game.bggId}`
              : game.id
                ? `id-${game.id}`
                : null;

          if (
            key &&
            !merged.has(key)
          ) {
            merged.set(
              key,
              game
            );
          }
        });

        setLocalPool(
          Array.from(
            merged.values()
          ).filter(
            (game) =>
              isValidLocalId(
                game.id
              ) ||
              !game.id
          )
        );
      });

    return () => {
      active = false;
    };
  }, [
    library,
    hotGames,
  ]);

  /*
   * Debounce da pesquisa real.
   *
   * A chamada é refeita automaticamente quando muda:
   * - query;
   * - tipo base/expansão;
   * - jogadores;
   * - rating mínimo;
   * - ordenação.
   *
   * useGameSuggestions inclui estes parâmetros na sua própria chave de
   * request/cache, portanto cada configuração tem paginação independente.
   */
  useEffect(() => {
    if (
      normalizedQuery.length <
      MIN_NETWORK_SEARCH_LENGTH
    ) {
      resetSuggestions();
      return;
    }

    if (!isOnline) {
      setUsedCacheWhileOffline(
        true
      );
      return;
    }

    setUsedCacheWhileOffline(
      false
    );

    const timer =
      setTimeout(() => {
        logInfo(
          `A pesquisar catálogo: "${normalizedQuery}"`,
          {
            typeFilter,
            playerCount:
              filters.playerCount,
            minBggRating:
              filters.minBggRating,
            sort,
          }
        );

        void fetchSuggestions(
          normalizedQuery,
          true
        );
      }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [
    normalizedQuery,
    typeFilter,
    filters.playerCount,
    filters.minBggRating,
    sort,
    isOnline,
    fetchSuggestions,
    resetSuggestions,
  ]);

  const isSameGame =
    useCallback(
      (
        entry: UserGameLibrary,
        game:
          | Game
          | GameSuggestion
      ) => {
        const entryGameId =
          entry.gameId ??
          entry.game?.id ??
          "";

        const entryBggId =
          entry.bggId ??
          entry.game?.bggId ??
          "";

        const gameId =
          "id" in game
            ? game.id ?? ""
            : "";

        const gameBggId =
          game.bggId ?? "";

        return (
          (entryGameId &&
            gameId &&
            entryGameId ===
            gameId) ||
          (entryBggId &&
            gameBggId &&
            entryBggId ===
            gameBggId)
        );
      },
      []
    );

  const findLibraryEntry =
    useCallback(
      (
        game:
          | Game
          | GameSuggestion
      ) =>
        library.find(
          (entry) =>
            isSameGame(
              entry,
              game
            )
        ),
      [
        library,
        isSameGame,
      ]
    );

  const isInLibrary =
    useCallback(
      (
        game:
          | Game
          | GameSuggestion
      ) =>
        !!findLibraryEntry(
          game
        ),
      [findLibraryEntry]
    );

  const findTimesPlayed =
    useCallback(
      (
        game:
          | Game
          | GameSuggestion
      ) => {
        const gameId =
          "id" in game
            ? game.id
            : undefined;

        const played =
          playedGames.find(
            (item) =>
              (gameId &&
                item.gameId ===
                gameId) ||
              (game.bggId &&
                item.gameId ===
                String(
                  game.bggId
                ))
          );

        return (
          played?.timesPlayed ??
          0
        );
      },
      [playedGames]
    );

  useFocusEffect(
    useCallback(() => {
      return () => {
        logInfo(
          "Saindo da tela, limpando estado"
        );

        setQuery("");
        resetSuggestions();
        setSelected(null);
        setAddVisible(false);
        setManageVisible(false);
      };
    }, [resetSuggestions])
  );

  const localMatches =
    useMemo(() => {
      if (
        !normalizedQuery
      ) {
        return [];
      }

      return localPool.filter(
        (game) =>
          game.name
            ?.toLowerCase()
            .startsWith(
              normalizedQuery
            )
      );
    }, [
      localPool,
      normalizedQuery,
    ]);

  /*
   * Filtros locais existem apenas para o modo:
   * - 1 carácter;
   * - offline.
   *
   * Não são utilizados para a pesquisa normal 2+ online.
   */
  const localFallbackList =
    useMemo(() => {
      let result:
        | Game[]
        | (
          | Game
          | GameSuggestion
        )[] =
        localMatches;

      if (
        typeFilter !== "all"
      ) {
        result =
          result.filter(
            (game) =>
              typeFilter ===
                "expansion"
                ? !!game.isExpansion
                : !game.isExpansion
          );
      }

      result =
        applySearchFilters(
          result,
          filters
        );

      return sortSearchResults(
        result,
        sort
      );
    }, [
      localMatches,
      typeFilter,
      filters,
      sort,
    ]);

  /*
   * Índice rápido dos jogos que o frontend já conhece.
   *
   * Não altera a ordem do backend. Serve apenas para enriquecer visualmente
   * os resultados do catálogo (sobretudo a capa) quando já temos esses dados
   * na biblioteca, cache de pesquisas ou jogos em destaque.
   */
  const localByBggId =
    useMemo(() => {
      const map =
        new Map<number, Game>();

      localPool.forEach(
        (game) => {
          if (
            game.bggId != null &&
            !map.has(game.bggId)
          ) {
            map.set(
              game.bggId,
              game
            );
          }
        }
      );

      return map;
    }, [localPool]);

  /*
   * Mantém exatamente a ordem/paginação recebida do backend.
   *
   * Apenas preenche campos em falta com informação que já existe localmente.
   * Isto é especialmente importante para imageUrl, porque muitos registos do
   * GameSearchCatalog ainda não foram enriquecidos pelo /thing do BGG.
   */
  const enrichedSuggestions =
    useMemo(
      () =>
        suggestions.map(
          (suggestion) => {
            if (
              suggestion.bggId ==
              null
            ) {
              return suggestion;
            }

            const local =
              localByBggId.get(
                suggestion.bggId
              );

            if (!local) {
              return suggestion;
            }

            return {
              ...suggestion,
              id:
                isValidLocalId(
                  suggestion.id
                )
                  ? suggestion.id
                  : local.id,
              imageUrl:
                suggestion.imageUrl ||
                local.imageUrl,
              minPlayers:
                suggestion.minPlayers ??
                local.minPlayers,
              maxPlayers:
                suggestion.maxPlayers ??
                local.maxPlayers,
              averageRating:
                suggestion.averageRating ??
                local.averageRating,
              meepleBoardScore:
                suggestion.meepleBoardScore ??
                local.meepleBoardScore,
            };
          }
        ),
      [
        suggestions,
        localByBggId,
      ]
    );

  const activeFilterCount =
    useMemo(
      () =>
        countActiveSearchFilters(
          filters
        ),
      [filters]
    );

  const displayedList =
    useMemo(() => {
      if (
        normalizedQuery.length ===
        0
      ) {
        return [];
      }

      if (
        normalizedQuery.length <
        MIN_NETWORK_SEARCH_LENGTH ||
        !isOnline
      ) {
        return localFallbackList;
      }

      return enrichedSuggestions;
    }, [
      normalizedQuery,
      isOnline,
      localFallbackList,
      enrichedSuggestions,
    ]);

  /*
   * Mantém acesso aos resultados mais recentes dentro do timer sem
   * depender de valores antigos capturados pelo closure.
   */
  const enrichedSuggestionsRef =
    useRef(enrichedSuggestions);

  enrichedSuggestionsRef.current =
    enrichedSuggestions;

  /*
   * O backend enfileira o enriquecimento BGG em background quando uma
   * pesquisa devolve resultados sem capa.
   *
   * A primeira resposta deve continuar imediata. Se houver capas em falta,
   * fazemos UMA nova leitura silenciosa cerca de 1,6 s depois para apanhar
   * os dados já persistidos pelo job.
   *
   * Não existe polling:
   * - uma tentativa por pesquisa/filtros/sort;
   * - sem spinner global;
   * - o timer é cancelado se a pesquisa mudar;
   * - um pedido antigo não altera o estado da pesquisa nova.
   */
  useEffect(() => {
    if (
      !ENABLE_SILENT_COVER_REFRESH ||
      !isOnline ||
      normalizedQuery.length <
      MIN_NETWORK_SEARCH_LENGTH ||
      loadingSuggestions ||
      refreshing ||
      enrichedSuggestions.length ===
      0 ||
      coverRefreshAttemptedRef.current
    ) {
      return;
    }

    const hasMissingCovers =
      enrichedSuggestions.some(
        (game) =>
          !game.imageUrl
      );

    if (!hasMissingCovers) {
      return;
    }

    coverRefreshAttemptedRef.current =
      true;

    const generation =
      coverRefreshGenerationRef.current;

    const timer =
      setTimeout(() => {
        if (
          generation !==
          coverRefreshGenerationRef.current
        ) {
          return;
        }

        const currentSuggestions =
          enrichedSuggestionsRef.current;

        const stillHasMissingCovers =
          currentSuggestions.some(
            (game) =>
              !game.imageUrl
          );

        /*
         * O refresh silencioso serve apenas para atualizar a primeira página.
         * Se o utilizador já carregou páginas adicionais, não fazemos forceReload
         * porque isso voltaria ao offset 0 e podia substituir a lista paginada.
         */
        if (
          !stillHasMissingCovers ||
          currentSuggestions.length > 10 ||
          loadMoreInFlightRef.current
        ) {
          return;
        }

        logInfo(
          "Refresh silencioso para atualizar capas enriquecidas pelo BGG",
          {
            query:
              normalizedQuery,
          }
        );

        setSilentCoverRefreshInFlight(
          true
        );

        void fetchSuggestions(
          normalizedQuery,
          true
        ).finally(() => {
          if (
            generation ===
            coverRefreshGenerationRef.current
          ) {
            setSilentCoverRefreshInFlight(
              false
            );
          }
        });
      }, COVER_REFRESH_DELAY_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [
    isOnline,
    normalizedQuery,
    loadingSuggestions,
    refreshing,
    enrichedSuggestions,
    fetchSuggestions,
  ]);

  useEffect(() => {
    if (
      displayedList.length ===
      0 ||
      normalizedQuery.length <
      1
    ) {
      return;
    }

    void addSearch(
      query.trim(),
      displayedList[0]
        ?.imageUrl
    );
  }, [
    displayedList,
    normalizedQuery,
    addSearch,
    query,
  ]);

  const handleTextChange =
    useCallback(
      (value: string) => {
        const formattedValue =
          value.length > 0
            ? value.charAt(0).toUpperCase() +
            value.slice(1)
            : "";

        setQuery(formattedValue);
        setUsedCacheWhileOffline(
          false
        );
      },
      []
    );

  const handleTapRecent =
    useCallback(
      (term: string) => {
        setQuery(term);
        setUsedCacheWhileOffline(
          false
        );
      },
      []
    );

  const handleRefresh =
    useCallback(
      async () => {
        if (
          normalizedQuery.length <
          MIN_NETWORK_SEARCH_LENGTH ||
          !isOnline
        ) {
          return;
        }

        setRefreshing(true);

        try {
          logInfo(
            "Refresh lista de resultados"
          );

          await fetchSuggestions(
            normalizedQuery,
            true
          );
        } finally {
          setRefreshing(false);
        }
      },
      [
        normalizedQuery,
        isOnline,
        fetchSuggestions,
      ]
    );

  const handleLoadMore =
    useCallback(async () => {
      if (
        loadMoreInFlightRef.current ||
        !isOnline ||
        normalizedQuery.length <
        MIN_NETWORK_SEARCH_LENGTH ||
        loadingSuggestions ||
        !hasMore ||
        refreshing
      ) {
        return;
      }

      loadMoreInFlightRef.current =
        true;

      try {
        logInfo(
          "Carregar próxima página do catálogo"
        );

        await fetchSuggestions(
          normalizedQuery
        );
      } finally {
        loadMoreInFlightRef.current =
          false;
      }
    }, [
      isOnline,
      normalizedQuery,
      loadingSuggestions,
      hasMore,
      refreshing,
      fetchSuggestions,
    ]);

  

  const handleAddToLibrary =
    async (
      pricePaid?: number,
      status?: GameLibraryStatus
    ) => {
      if (!selectedGame) {
        return;
      }

      const normalized =
        normalizeToGame(
          selectedGame
        );

      logInfo(
        "Adicionando jogo à biblioteca",
        {
          ...normalized,
          pricePaid,
        }
      );

      try {
        await addGame(normalized, status, pricePaid);

        Haptics
          .notificationAsync(
            Haptics
              .NotificationFeedbackType
              .Success
          )
          .catch(() => { });

        Toast.show({
          type: "success",
          text1:
            t(status === GameLibraryStatus.Wishlist ? "library:ui.addedWanted" : "library:ui.added", { name: normalized.name }),
        });
      } catch (error) {
        logError(
          "Erro ao adicionar jogo",
          error
        );

        throw error;
      }
    };

  const closeAll = () => {
    setAddVisible(false);
    setManageVisible(false);
    setSelected(null);
  };

  const ensureImportedId =
    async (
      game:
        | Game
        | GameSuggestion
    ) => {
      if (
        "id" in game &&
        isValidLocalId(
          game.id
        )
      ) {
        return game.id;
      }

      if (game.bggId) {
        const imported =
          await gameService
            .importByBggId(
              game.bggId
            );

        return (
          imported?.id ?? ""
        );
      }

      return "";
    };

  const showInitialContent =
    normalizedQuery.length ===
    0;

  const showFirstPageLoader =
    loadingSuggestions &&
    suggestions.length === 0 &&
    normalizedQuery.length >=
    MIN_NETWORK_SEARCH_LENGTH &&
    isOnline;

  const listHeader = (<View>
    {!embedded && <ScreenHeader mode="back" leftAccessibilityLabel={t("ui.back")} title={t("ui.searchTitle")} />}

    <SearchField value={query} onChangeText={handleTextChange} placeholder={t("search.placeholder")} />

    {!isOnline && (
      <View
        style={
          styles.offlineBanner
        }
      >
        <Glyph
          name="cloud-off-outline"
          size={14}
          color={ui.pendingText}
        />

        <Text
          style={
            styles.offlineBannerText
          }
        >
          {usedCacheWhileOffline ||
            localMatches.length >
            0
            ? t("ui.offlineCached")
            : t("ui.offline")}
        </Text>
      </View>
    )}

    {!showInitialContent && (
      <>
        <FilterChips items={([{ key: "all", label: t("ui.all") }, { key: "base", label: t("ui.baseGames") }, { key: "expansion", label: t("ui.expansions") }] as { key: TypeFilter; label: string }[])}
          value={typeFilter} onChange={setTypeFilter} />

        <ListToolbar count={normalizedQuery ? (total === null ? t("ui.resultsFor", { query: normalizedQuery }) : t("ui.resultsTotal", { count: total, total: total.toLocaleString(locale(i18n.language)), query: normalizedQuery })) : undefined} filterCount={activeFilterCount} onFilters={() => setFiltersVisible(true)}

          sortLabel={t(`ui.sort.${sort}`)} onSort={() => setSortVisible(true)} />

        <ActiveFilters items={searchFilterItems(filters, setFilters, t)} onClearAll={() => setFilters(EMPTY_SEARCH_FILTERS)} />
      </>
    )}
    {showInitialContent && (
      <Card style={styles.rankings}>
        <Row first strongTitle title={t("ui.rankingsTitle")} subtitle={t("ui.rankingsHint")}
          lead={<View style={styles.rankIcon}><Glyph name="podium" size={22} color={ui.primary} /></View>} inset={72}
          onPress={() => router.push(APP_ROUTES.RANKINGS as never)} />
      </Card>
    )}


    {showInitialContent &&
      recentSearches.length >
      0 && (
        <Section title={t("ui.recentSearches")}>
          <View style={styles.recentRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentChips}>
              {recentSearches.map((entry, index) => <Chip key={`recent-${index}-${entry.term}`} icon="clock-outline" label={entry.term}
                onPress={() => handleTapRecent(entry.term)} onLongPress={() => removeSearch(entry.term)} accessibilityHint={t("ui.recentRemoveHint")} />)}
            </ScrollView>
          </View>
          <View style={styles.recentClearRow}><Button size="sm" variant="plain" title={t("ui.clear")} onPress={clearSearches} /></View>
        </Section>
      )}

    {showInitialContent &&
      hotGames.length >
      0 && (
        <View
          style={
            styles.recentBox
          }
        >
          <Text
            style={
              styles.recentHeader
            }
          >
            {t("ui.hotGames")}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={
              false
            }
            style={
              styles.recentChipsRow
            }
          >
            {hotGames
              .slice(0, 15)
              .map(
                (
                  game,
                  index
                ) => (
                  <TouchableOpacity accessibilityRole="button"
                    key={`hot-${index}-${game.bggId ?? game.id ?? "x"}`}
                    style={[
                      styles.recentCard, { width: tileWidth },
                    ]}
                    onPress={() =>
                      handleTapRecent(
                        game.name
                      )
                    }
                    activeOpacity={
                      0.75
                    }
                  >
                    {game.imageUrl ? (
                      <Image
                        source={{
                          uri:
                            game.imageUrl,
                        }}
                        style={
                          styles.recentCardImg
                        }
                        transition={
                          200
                        }
                      />
                    ) : (
                      <View
                        style={[
                          styles.recentCardImg,
                          styles.recentCardImgPlaceholder,
                        ]}
                      >
                        <Glyph
                          name="package-variant-closed" size={26} color={ui.icon}
                        />
                      </View>
                    )}

                    <Text
                      style={
                        styles.recentCardText
                      }
                      numberOfLines={2}
                      ellipsizeMode="tail"
                    >
                      {
                        game.name
                      }
                    </Text>
                  </TouchableOpacity>
                )
              )}
          </ScrollView>
          <BggAttribution />
        </View>
      )}

    {suggestionsError && isOnline && (
      <ScreenState error message={t("search.communicationError")} retryLabel={t("ui.retry")} onRetry={() => { void handleRefresh(); }} />
    )}
  </View>);

  return (
    <SafeAreaView
      style={
        styles.container
      }
      edges={embedded ? [] : ["top", "left", "right", "bottom"]}
    >
      <FlatList
        contentOffset={{ x: 0, y: listScroll.current }}
        onScroll={event => { listScroll.current = event.nativeEvent.contentOffset.y; }}
        ListHeaderComponent={listHeader}
        keyboardShouldPersistTaps="handled"
        data={showFirstPageLoader ? [] : displayedList}
        extraData={
          listExtraData
        }
        keyExtractor={(
          item,
          index
        ) =>
          item.bggId !=
            null
            ? `bgg-${item.bggId}`
            : item.id !=
              null
              ? `id-${item.id}`
              : `temp-${index}-${item.name}`
        }
        renderItem={({
          item,
        }) => {
          const libEntry =
            findLibraryEntry(
              item
            );

          return (
            <GameListItem
              game={item}
              inLibrary={
                !!libEntry
              }
              libraryStatus={
                libEntry?.status
              }
              timesPlayed={
                findTimesPlayed(
                  item
                )
              }
              onPress={async () => {
                try {
                  setRefreshing(
                    true
                  );

                  const localId =
                    await ensureImportedId(
                      item
                    );

                  if (
                    !localId
                  ) {
                    Alert.alert(
                      t(
                        "search.openDetailsErrorTitle"
                      ),
                      t(
                        "search.openDetailsErrorDescription"
                      )
                    );

                    return;
                  }

                  router.push({
                    pathname:
                      ROUTES.GAME_DETAILS,
                    params: {
                      id:
                        localId,
                    },
                  });
                } finally {
                  setRefreshing(
                    false
                  );
                }
              }}
              onAdd={async () => {
                try {
                  setRefreshing(
                    true
                  );

                  const localId =
                    await ensureImportedId(
                      item
                    );

                  if (
                    !localId
                  ) {
                    Alert.alert(
                      t(
                        "search.importErrorTitle"
                      ),
                      t(
                        "search.importErrorDescription"
                      )
                    );

                    return;
                  }

                  setSelected({
                    ...item,
                    id:
                      localId,
                  });

                  setAddVisible(
                    true
                  );
                } catch (error) {
                  logError(
                    "Erro ao preparar adição",
                    error
                  );
                } finally {
                  setRefreshing(
                    false
                  );
                }
              }}
              onManageLibrary={() => {
                setSelected(
                  item
                );

                setManageVisible(
                  true
                );
              }}
            />
          );
        }}
        refreshing={
          refreshing
        }
        onRefresh={
          handleRefresh
        }
        
        contentContainerStyle={{
          paddingBottom: 32, paddingHorizontal: 16, paddingTop: 12,
          flexGrow: 1,
        }}
        scrollEventThrottle={
          16
        }
        initialNumToRender={
          10
        }
        removeClippedSubviews={
          false
        }
        ListFooterComponent={
          <SearchFooter
            loading={loadingSuggestions && !silentCoverRefreshInFlight && displayedList.length > 0}
            canLoadMore={networkResults && hasMore && !suggestionsError}
            onLoadMore={() => { void handleLoadMore(); }}
            shown={displayedList.length}
            summary={networkResults ? summary : null}
            showAttribution={networkResults && displayedList.length > 0}
          />
        }
        ListEmptyComponent={showFirstPageLoader ? (
          <ScreenState loading message={t("search.searching")} />
        ) : suggestionsError && isOnline ? undefined :
          normalizedQuery.length >=
            1 &&
            !loadingSuggestions ? (
            <View
              style={
                styles.emptyBox
              }
            >
              <Text
                style={
                  styles.emptyText
                }
              >
                {!isOnline
                  ? t("ui.offlineEmpty")
                  : normalizedQuery.length <
                    MIN_NETWORK_SEARCH_LENGTH
                    ? t("ui.shortQuery")
                    : t(
                      "search.empty"
                    )}
              </Text>
            </View>
          ) : undefined
        }
      />

      {selectedGame &&
        !isInLibrary(
          selectedGame
        ) &&
        addVisible && (
          <AddToLibraryModal
            visible
            onClose={
              closeAll
            }
            game={
              selectedGame
            }
            onAddToLibrary={
              handleAddToLibrary
            }
          />
        )}

      {selectedGame &&
        isInLibrary(
          selectedGame
        ) &&
        manageVisible && (
          <ManageLibraryEntryModal
            visible
            onClose={
              closeAll
            }
            game={
              selectedGame
            }
          />
        )}

      <GameSearchFiltersSheet
        visible={
          filtersVisible
        }
        filters={
          filters
        }
        onApply={
          setFilters
        }
        onClose={() =>
          setFiltersVisible(
            false
          )
        }
      />

      <GameSearchSortSheet
        visible={
          sortVisible
        }
        active={sort}
        onSelect={
          setSort
        }
        onClose={() =>
          setSortVisible(
            false
          )
        }
      />

      {(refreshing ||
        updatingLibrary) && (
          <Modal
            transparent
            animationType="fade"
          >
            <View
              style={
                styles.overlay
              }
            >
              <ActivityIndicator
                size="large"
                color={
                  ui.primary
                }
              />
            </View>
          </Modal>
        )}
    </SafeAreaView>
  );
}

const styles =
  themedStyles(() => ({
    container: {
      flex: 1,
      backgroundColor:
        ui.background,

    },

    recentRow: { marginHorizontal: -4 },
    recentChips: { columnGap: 8, paddingRight: 16 },
    recentClearRow: { flexDirection: "row", marginTop: -8 },
 input: { flex: 1, minHeight: 44, paddingVertical: 10, fontSize: 15, color: ui.text },
 rankings: { marginBottom: 20 },
 rankIcon: { width: 44, height: 44, borderRadius: 10, backgroundColor: ui.primarySoft, alignItems: "center", justifyContent: "center" },

    offlineBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: ui.pendingSoft,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: ui.pendingLine,
      paddingHorizontal: 10,
      paddingVertical: 7,
      marginBottom: 12,
    },

    offlineBannerText: { ...type.caption, color: ui.pendingText, fontWeight: "600", flex: 1 },

    emptyBox: {
      alignItems: "center",
      marginTop: 40,
      paddingHorizontal: 24,
    },

    emptyText: { ...type.body, color: ui.muted, textAlign: "center" },

    recentBox: {
      marginBottom: 16,
    },

    recentHeader: { fontSize: 17, lineHeight: 22, fontWeight: "600", color: ui.text, marginBottom: 8 },

    recentChipsRow: {
      flexGrow: 0,
    },

    recentCard: {
      alignItems: "center",
      width: 76,
      marginRight: 12,
    },

    recentCardImg: {
      width: 68,
      height: 68,
      borderRadius: 14,
      backgroundColor: ui.track,
      marginBottom: 6,
    },

    recentCardImgPlaceholder:
    {
      alignItems: "center",
      justifyContent:
        "center",
    },

    // E8-08: the title never goes wider than the tile (2 lines, then «…»).
    recentCardText: {
      ...type.caption, color:
        ui.text, fontWeight: "600", textAlign: "center", width: "100%"
    },


    overlay: {
      flex: 1,
      backgroundColor: media.soft,
      justifyContent: "center",
      alignItems: "center",
    },
  }));

type SearchFooterProps = {
  loading: boolean;
  canLoadMore: boolean;
  onLoadMore: () => void;
  shown: number;
  summary: SuggestionSummary | null;
  showAttribution: boolean;
};

/**
 * Under the results: «Carregar mais jogos» (10 at a time, only when asked), what the search could not do — said, never
 * hidden (BoardGameGeek not reached, games a filter or an order cannot use, too many results) — and the BGG credit.
 */
function SearchFooter({ loading, canLoadMore, onLoadMore, shown, summary, showAttribution }: SearchFooterProps) {
  useThemeScheme();
  const { t, i18n } = useTranslation("games");
  const notes = [
    summary?.external === "unavailable" ? t("searchMore.external_unavailable") : null,
    summary?.excludedByFilters ? t("searchMore.excluded", { count: summary.excludedByFilters }) : null,
    summary?.withoutSortData ? t("searchMore.unsorted", { count: summary.withoutSortData }) : null,
    summary?.truncated ? t("searchMore.truncated") : null,
  ].filter((note): note is string => !!note);
  const fmt = (n: number) => n.toLocaleString(locale(i18n.language));
  return <View style={footerStyles.wrap}>
    {loading ? <ActivityIndicator style={footerStyles.spinner} color={ui.primary} />
      : canLoadMore ? <View style={footerStyles.more}>
        <Button title={t("searchMore.button")} onPress={onLoadMore} icon="chevron-down" />
        {summary && summary.total > shown && <Text style={[type.caption, footerStyles.center]}>{t("searchMore.progress", { shown: fmt(shown), total: fmt(summary.total) })}</Text>}
      </View> : null}
    {notes.map(note => <View key={note} style={footerStyles.note} accessible accessibilityRole="text">
      <Glyph name="information-outline" size={16} color={ui.muted} />
      <Text style={[type.caption, footerStyles.flex]}>{note}</Text>
    </View>)}
    {showAttribution && <BggAttribution />}
  </View>;
}

const footerStyles = themedStyles(() => ({
  wrap: { gap: 12, paddingTop: 12 },
  spinner: { marginVertical: 16 },
  more: { gap: 6, alignItems: "stretch" },
  center: { textAlign: "center" },
  note: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  flex: { flex: 1, minWidth: 0 },
}));
