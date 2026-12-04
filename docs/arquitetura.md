# Arquitetura da app

Expo com React Native e TypeScript, Expo Router (rotas por ficheiros em `src/app`), Redux Toolkit para a sessão e axios para a API. Textos em português e inglês (i18next). A arquitetura da API está em `MeepleBoardApi/docs/arquitetura.md`.

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `src/app` | Rotas. Só ligam a rota ao ecrã da funcionalidade. Os caminhos antigos (`/games/library`, `/friends`, `/more`, `/profile`…) são aliases com `Redirect`, que passam os parâmetros. |
| `src/features/<área>` | Tudo o que é de uma área: `screens/`, `components/`, `hooks/`, `services/`, `types/`, `utils/` e, quando existem, `store/` e `styles/`. Em `games` há uma subpasta por área (`catalog`, `matches`, `journal`, `sessions`, `campaigns`, `experiences`, `durations`, `resources`, `friend-rankings`). Nada solto na raiz da área. |
| `src/ui` | Kit partilhado: `theme.ts` (paleta única), `components.tsx` (Section, Card, Row, Segmented, FilterChips, Avatar, EmptyState…), `Sheet`, `Filters`, `Screen`, `ScreenLayout`, `ScreenHeader`, `ScreenState`, `PrimaryButton`, `GameCover`, `PoweredByBgg`, `format.ts` (datas, horas, durações, avaliações). |
| `src/shared/hooks` | Hooks que não são de interface: `useAccountMemory`, `useUnsavedChanges`. |
| `src/services` | Cliente HTTP (`api.ts`) e tokens (`tokenService.ts`). |
| `src/store`, `src/constants`, `src/i18n` | Store Redux, constantes (incluindo `env.ts`) e traduções. |
| `src/styles`, `src/constants/colors` | Nomes antigos do tema (`appTheme`, `clubTheme`, `uiStyles`), derivados de `src/ui/theme`. Serão absorvidos na etapa 4. |

**Regra dos componentes:** um componente usado por uma só área fica nessa área; passa para `src/ui` quando várias áreas o usam. A unificação dos componentes paralelos (`PrimaryButton`/`Button`, `ScreenState`/`EmptyState`, `ScreenLayout`/`Screen`, `GameSelector`/`GamePicker`) fica para a etapa de design, porque muda a apresentação.

## Navegação

Barra inferior com cinco lugares: Início, Jogos, Novo (＋), Jogar e Perfil.

- **＋** é uma ação: abre uma folha com Registar partida, Nova sessão, Adicionar jogo e Nova campanha.
- **Jogos:** «A minha biblioteca» e «Descobrir jogos» (pesquisa no catálogo e jogos mais bem avaliados).
- **Jogar:** Sessões, Campanhas e Partidas (histórico completo).
- **Perfil:** o teu ano, amigos (a lista completa é uma subpágina, `/people`), avaliações pendentes, Definições.
- O separador inicial é definido por `unstable_settings.anchor` (SDK 58) ou `initialRouteName` (SDK 57) em `src/app/(app)/(tabs)/_layout.tsx`.
- Ecrãs de topo sem seta de regresso; subpáginas regressam ao contexto anterior e, sem histórico, ao Início. Formulários mostram Cancelar.
- O separador Jogar fica montado por baixo do detalhe, por isso filtros, páginas carregadas e posição mantêm-se ao regressar.

## Estado e memória

- **Sessão:** Redux (`authSlice`) e `tokenService`. Com «Manter sessão iniciada» desligado, o token fica só em memória; mas `setToken` escreve-o sempre no SecureStore (A02, por corrigir). Terminar sessão passa por `authService.logout`, que limpa tudo localmente.
- **Memória por conta** (`useAccountMemory`): separador, pesquisa, filtros e posição de cada área, por conta, enquanto a app está aberta; esquecidos ao terminar sessão. Ordenação, vista e idioma dos recursos ficam no dispositivo, por conta.
- **Alterações por guardar** (`useUnsavedChanges`, sobre `usePreventRemove`): confirma antes de sair de um rascunho e bloqueia a saída durante gravações e envios de fotografias. Não há rascunhos persistentes depois de fechar a app.
- Os pedidos de listas e estatísticas são cancelados ao mudar de filtros, de conta ou de ecrã; uma resposta atrasada nunca substitui a atual (há exceções antigas registadas: F01, N01).

## Ligação à API

`src/constants/env.ts` resolve o endereço pelo modo (`local`, `tunnel`, `qa`, `production`). Em `local`, o anfitrião vem do próprio Metro (`Constants.expoConfig.hostUri`), por isso a API tem de estar no mesmo computador que o Metro. Ver [ambientes.md](ambientes.md).

As fotografias do diário vêm da API com o token no cabeçalho, nunca de URLs externos. As mensagens de erro vêm das traduções da app; os erros da API devem usar códigos estáveis (falta fazê-lo no registo e no aviso de email por confirmar, que ainda comparam frases em inglês).

## Testes

`npm test` corre `node --test tests/*.test.cjs` (41 ficheiros). O harness `tests/helpers/renderNative.cjs` desenha os componentes com serviços simulados; os testes verificam comportamento, pedidos, navegação e textos, não a geometria nativa. Alguns testes antigos fixam estados por índice de `useState` (pendência). Não há ESLint configurado (`npx expo lint` instala-o e altera o `package.json`; não correr sem decidir).

`tools/visual-preview` renderiza os ecrãs TSX reais em WebKit, com dados GET do DeviceTests, a 402 × 874 pt e com texto ampliado. Serve para comparar antes e depois; não substitui a validação no iPhone.

## Identidade visual atual

A paleta única está em `src/ui/theme.ts` (verde para ações e para «tu», lavanda para destaques, dourado suave para o que está à tua espera, violeta para amigos, vermelho só em ações de risco), com ícones MaterialCommunityIcons através de `Glyph`. Só existe modo claro, embora `app.json` declare `userInterfaceStyle: automatic`. A direção visual aprovada para a versão final (direção C) está em [decisoes.md](decisoes.md) e é implementada a partir da etapa 4.

`assets/ghost.json` é um marcador provisório, não a mascote; não existe mascote confirmada.
