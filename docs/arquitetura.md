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
| `src/styles` | `statusColors.ts`: tons de estado sobre as cores do kit (`src/ui/theme`). Os nomes antigos do tema (`appTheme`, `clubTheme`, `uiStyles`, `constants/colors`) foram retirados na KIT06. |

**Regra dos componentes:** um componente usado por uma só área fica nessa área; passa para `src/ui` quando várias áreas o usam. A unificação dos componentes paralelos (`PrimaryButton`/`Button`, `ScreenState`/`EmptyState`, `ScreenLayout`/`Screen`, `GameSelector`/`GamePicker`) fica para a etapa de design, porque muda a apresentação.

## Navegação

Barra inferior com cinco lugares: Início, Jogos, Novo (＋), Jogar e Perfil.

- **＋** é uma ação: abre uma folha com Registar partida, Nova sessão, Adicionar jogo e Nova campanha.
- **Jogos:** «A minha biblioteca» e «Descobrir jogos» (pesquisa no catálogo e jogos mais bem avaliados).
- **Jogar:** Sessões, Campanhas e Partidas (histórico completo).
- **Perfil:** o teu ano, amigos (a lista completa é uma subpágina, `/people`), avaliações pendentes, Definições.
- O separador inicial é definido por `unstable_settings.anchor` em `src/app/(app)/(tabs)/_layout.tsx`.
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

A paleta única está em `src/ui/theme.ts`, com os tokens da direção C em claro e escuro (tijolo para ações e para «tu», azul para outras pessoas e sessões, dourado suave para o que está à tua espera, vermelho só em erros e ações de risco, derrotas neutras), as seis cores por pessoa e os valores fixos sobre fotografias (`media`). Ícones MaterialCommunityIcons através de `Glyph`.

- **Tema ativo:** Automático (o do sistema), Claro ou Escuro. A preferência fica no dispositivo (`src/ui/themePreference.ts`, AsyncStorage) e é aplicada no arranque; `Appearance.setColorScheme` faz os componentes nativos (alertas, teclado, calendários) seguirem-na.
- **Componentes:** leem `colors` e as folhas `themedStyles(() => ({ … }))`, que resolvem para o esquema ativo e guardam uma folha por esquema; cada componente chama `useThemeScheme()` para voltar a desenhar quando o tema muda, sem reiniciar nem perder o que está escrito. Nenhum componente define cores próprias. Exceção: o cartão de partilha (`MatchShareCard`) usa sempre a paleta clara, para a imagem exportada ser igual em qualquer tema.
- **Fora da app desenhada:** `src/ui/NativeTheme.tsx` aplica o tema à navegação, à barra de estado, ao fundo da janela (`expo-system-ui`) e às notificações em toast.
- **Cores por pessoa:** `assignPersonColors(ids)` aplica a regra de colisão C3; `personColorIndex(id)` dá a cor de uma pessoa sozinha.
- **Tipografia:** Bricolage Grotesque (títulos e números, ExtraBold) e Figtree (texto, 400–800 e itálico), em `assets/fonts` com as licenças OFL 1.1, sem serviço externo. Os estilos indicam a família (`fonts.display`, ou nenhuma para texto) e o peso (`fontWeight`); `Text` e `TextInput` de `src/ui/Text.tsx` (nunca os do React Native) escolhem a face carregada para esse peso, e o texto encaixado herda a do texto à volta (`src/ui/fonts.ts`). As fontes carregam no arranque com o ecrã inicial à espera; nas builds ficam também embutidas pelo plugin `expo-font` em `app.json`. Se o carregamento falhar, usa-se a fonte do sistema. A escala do kit (`type`) segue o protótipo: 32, 25 e 18 pt para títulos, 16, 14 e 12 pt para texto, a crescer com o tamanho de texto do sistema.
- **Kit (direção C):** `src/ui/components.tsx`, `Sheet`, `DialogSurface`, `Filters`, `ScreenState`. Listas de linhas sobre a página (`List` + `Row`, separadores finos); `Card` só para blocos com finalidade própria (resumos, gráficos, tabelas, formulários, destaques), sem contorno nem sombra. Um só `Button` (principal, secundário, discreto, perigo; 52 pt, ou 44 pt em `sm`), `IconButton`, `Field` (base do `AuthField` e do `SearchField`), `Chip`, `Badge`, `Segmented`, `LeadIcon`, `Avatar`. Estados de carregamento, erro e vazio sem ilustração. Áreas de toque de pelo menos 44 pt.
- **Ícones:** uma só família (MaterialCommunityIcons) desenhada pelo `Glyph`, que esconde o ícone dos leitores de ecrã. `src/ui/icons.ts` dá um ícone por função (contorno; preenchido só no estado ativo) e lista os retirados; um jogo é uma caixa, nunca um dado (o dado é uma partida). Tamanhos 16, 20 e 22–24 pt; ícones com 3:1 em todas as superfícies (`tests/icons.test.cjs`, `tests/theme.test.cjs`).
- **Marca:** `assets/brand/meepleboard` (SVG mestres, ícones de 1024 px, splash, favicon, ícone de notificação), gerada por `tools/brand/generate.py` com a Bricolage variável (licença OFL em `tools/brand/fonts`). Na app, `BrandLogo` (símbolo, horizontal, vertical; versão clara ou escura pelo tema) desenha os SVG com o `expo-image`. Ícones e splash configurados em `app.json`.
- **Registo de partidas:** começa no registo rápido (`QuickRegister`: jogo, quem jogou, resultado; avaliação adiada e duração «por indicar»); «Pontos, duração e avaliação» ou «Outro modo» continua no registo completo (`RegisterMatchForm`) com o mesmo rascunho (`MatchRegistration`). Rascunho, regras do resultado, validação e pedido são os de `utils/matchDraft.ts` nos dois. Verificação com a API real: `tools/device-tests/verify-quick-registration.cjs`.
- **Catálogo do kit:** `src/dev/KitCatalog.tsx`, rota `/dev-kit` e entrada «Desenvolvimento» nas Definições, só em desenvolvimento (`__DEV__`); a compilação de produção não o inclui (`tests/kit.test.cjs`).
- **Contraste:** `tests/theme.test.cjs` verifica AA (4,5:1) para texto, ações e estados em todas as superfícies dos dois temas, e 3:1 para contornos de controlos e marcas de pessoa.

`assets/ghost.json` é um marcador provisório, não a mascote; não existe mascote confirmada.
