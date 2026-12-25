# Etapa 8 — Revisão funcional e visual

Data: 2026-12-24. Identificação na fase 1; correções no estado abaixo. Ambiente: DeviceTests (API 5099, Metro 8082). As contas do roteiro não foram alteradas (comparação com a fotografia de referência: 0 diferenças).

**Método**
- Capturas da app real (ferramenta `tools/visual-preview`, dados em direto da DeviceTests) de 48 ecrãs:
  - em modo claro e em modo escuro;
  - em ecrã pequeno (375 pt) com texto a 135 %.
- 15 ecrãs principais sem rede e com uma conta nova.
- Pedidos à API registados por ecrã e leitura dirigida do código.

**Para repetir as capturas:**

```
node tools/visual-preview/run.mjs <cenário>.json
```

O cenário aceita as opções `"width": 375`, `"fontScale": 1.35`, `"colorScheme": "dark"` e `"offline": true`.

**Gravidade**
- **Alta:** a pessoa fica com uma ideia errada ou perde trabalho.
- **Média:** é visível e incomoda num uso normal.
- **Baixa:** é polimento.
- **Opcional:** melhoria que não é defeito.

## 1. Problemas encontrados

**Estado:** os três lotes (E8-01 a E8-17) e a correção E8-18 estão corrigidos a 2026-12-24; o registo unificado e a correção do bloqueio ao sair a 2026-12-25 — falta a validação no iPhone (roteiro R1 a R23). Antes de publicar continuam obrigatórias as pendências da secção 4.

**Registo de partidas unificado (2026-12-25):** o registo rápido deixa de ser um percurso próprio. Todas as entradas (botão +, página do jogo, perfil de um amigo, sessão, campanha) abrem o mesmo registo em três passos: **Partida** (jogo, modo, expansões, jogadores), **Resultado** (vencedor, empate, vitória partilhada, pontuação opcional) e **Detalhes** (data e hora preenchidas e editáveis, duração obrigatória com «Não sei», avaliação obrigatória com «Avaliar depois»; local, comentários, notas, etiquetas e fotografias em «Detalhes opcionais», recolhido). No passo Partida, os jogos da biblioteca aparecem numa faixa (os jogados mais recentemente primeiro); «Procurar» abre a pesquisa no catálogo numa folha.

**Correção do bloqueio ao sair (2026-12-25):** depois de avançar um passo, voltar atrás pedia confirmação para sair e podia ficar preso. Causa: um trinco interno da confirmação podia ficar ativo quando o aviso não chegava a aparecer (gesto do iPhone); todos os caminhos de «voltar» tentavam sair do registo; e, durante o envio das fotografias, o aviso só tinha «OK». Agora: «‹ Partida» / «‹ Resultado» (cabeçalho), o gesto do iPhone e o botão de voltar do Android recuam um passo sem perguntar nada; o «✕» (Cancelar registo) e o «Cancelar» do primeiro passo saem do registo e só pedem confirmação se houver alterações; uma partida já guardada nunca volta a ser enviada (mesmo se as fotografias falharem). Os outros ecrãs que usam a mesma proteção (recurso, publicar experiência, convidar amigos para a sessão) mantêm o comportamento.

**Lote 3 (2026-12-24):**
- **E8-09:** os pedidos de amizade carregam uma só vez (ao ganhar foco); o estado legal é pedido uma vez quando a verificação e o ecrã abrem juntos; as expansões do registo rápido já não são pedidas de novo quando a biblioteca chega.
- **E8-10:** «Procurar» na linha do título «Jogo». O `Section` do kit aceita uma ação.
- **E8-11:** no Diário há um só título «A tua avaliação» e um só aviso de bloqueio, junto a «Guardar».
- **E8-12:** «1 com 0 min»; sem o nome do jogo, o título é só «Duração».
- **E8-13:** a conta sem partidas vê «Ainda sem partidas» e «Registar partida» no Resumo e no Ano.
- **E8-14:** «Ver todos» no Início abre Jogar › Sessões no separador certo (Convites ou Agendadas).
- **E8-15:** com texto grande, os separadores das Estatísticas deslizam numa linha; os rótulos quebram dentro da coluna; a nota de uma secção passa para baixo do título quando não cabe.
- **E8-16:** com as notificações desligadas no iPhone, uma nota explica que nada chega e onde as ligar.
- **E8-17:** exemplos da Nova sessão sem nomes próprios.
- **Melhorias técnicas:** o registo rápido usa o rascunho atual quando a sessão responde tarde; os testes passam a indicar as referências (`useRef`) pelo nome.
- **E8-18 (novo, Alta):** no detalhe da campanha, todas as partidas mostravam «Avaliar» até serem abertas, incluindo as já avaliadas (por exemplo, avaliadas antes de entrar na campanha). A API passa a indicar `viewerRated` em cada partida (avaliação de quem vê, independentemente de quando foi feita) e a app usa-o.
- No Perfil, o email passa a caber numa linha (encurtado a meio com texto grande). No modo normal, o título do cabeçalho volta a poder ocupar duas linhas; só no modo compacto fica numa linha.

**Lote 2 (2026-12-24):** cabeçalho com zonas laterais iguais e título numa linha; com texto grande ou ecrã estreito, «Voltar» fica só com a seta (E8-05). Sessões: depois de carregar, um separador vazio dá lugar ao primeiro com sessões, pela ordem A decorrer › Convites › Agendadas (E8-06). Grelha da biblioteca com cartões de meia largura, também o último (E8-07). Carrossel «Em destaque no BGG»: título limitado ao mosaico (2 linhas e «…»), mosaicos mais largos com texto grande (E8-08).

**Revisão do lote 1 (2026-12-24):** terminar sessão limpa a conta no Redux, a biblioteca, a cache de amigos e a memória por conta (função única `forgetSessionMemory`); sessões anteriores obtêm o email do perfil guardado da mesma conta ou, se faltar, de `/users/me`; os 14 avisos novos do ESLint foram eliminados na origem (`useStatistics` mantém os números ao recarregar a mesma consulta), total 239 → 205; correções e remoções no ranking entre amigos também atualizam os ecrãs. Validado com escritas reais na DeviceTests (conta descartável `jogador`): criar, editar duração, avaliar, criar campanha, juntar/editar/retirar partida da campanha. Observação para a revisão do registo: uma partida avaliada antes de entrar na campanha aparece no detalhe da campanha como «Avaliar» (a lista de avaliações da partida vem vazia, embora o cabeçalho mostre a média).

| ID | Gravidade | Ecrã | Evidência | Proposta de correção |
|---|---|---|---|---|
| E8-01 | Alta | Biblioteca, Início, Nova partida, Amigos, Jogar | **Sem rede ou com erro da API, a app mostra estados vazios falsos:** <br>• Biblioteca: «A tua coleção está vazia», com «Adicionar primeiro jogo» e «Todos 0». <br>• Início: «Tudo em dia. Sem convites nem avaliações por fazer», com 13 partidas por avaliar. <br>• Nova partida: «Ainda não tens jogos na biblioteca». <br>• Amigos: mostra o erro e, ao mesmo tempo, «Ainda não tens amigos». <br>• Jogar: as contagens aparecem a 0. <br>Capturas: `out/r8-offline`. | Nestes cinco sítios, separar «erro» de «vazio»: mostrar o estado de erro já existente, com «Tentar novamente», e esconder as contagens enquanto não houver dados. |
| E8-02 | Alta | Jogos (biblioteca), Perfil, página do jogo, detalhe da campanha | **Dados desatualizados ao regressar.** Depois de registar uma partida, ficam desatualizados até reabrir a app ou puxar para atualizar: <br>• na Biblioteca, as jogadas, «Já joguei» e «Nunca jogado»; <br>• no Perfil, «O teu ano à mesa»; <br>• na página do jogo, o histórico e «A tua média»; <br>• no detalhe da campanha, depois de registar um encontro. <br>No código, estes dados só são carregados quando o ecrã é montado: `usePlayedGames.ts:20`, `ProfileHomeScreen` (useStatistics), `GameDetailsScreen.tsx:146`, `CampaignDetailScreen.tsx:89`. Os separadores ficam montados, e o registo feito a partir da página do jogo usa `router.replace` e depois volta para ela. | Recarregar em silêncio ao voltar ao ecrã (`useFocusEffect`), como o Início e as Sessões já fazem, sem indicador de carregamento por cima de dados que já existem. |
| E8-03 | Média | Definições › Conta | **O email aparece sempre como «—».** O utilizador guardado no Redux vem só do token (`authSlice.decodeToken`), e o token não tem email (`TokenService.cs`). O utilizador completo fica apenas no SecureStore. | Ao arrancar e ao entrar, colocar no Redux o utilizador completo (o guardado em `current_user`, ou o de `/users/me`). |
| E8-04 | Média | Amigos, Perfil e outras contagens | **Aparece «0 amigo» em vez de «0 amigos».** A app usa a língua `pt`: `Intl.PluralRules('pt').select(0)` dá `one`, enquanto em pt-PT dá `other`. Das 122 chaves `_one`, só 25 têm `_zero`. | Usar as regras de plural de pt-PT na configuração do i18n (uma linha), com um teste para 0, 1 e 2. |
| E8-05 | Média | Cabeçalhos (Detalhes da partida, Diário, Avaliações pendentes, Detalhes da sessão, Amigos) | **Com texto grande ou em ecrã de 375 pt, o cabeçalho desfaz-se:** o título passa para 2 linhas e sai do centro, e o botão da direita desloca-se para o meio (Amigos). Capturas: `out/r8-pequeno` 09, 10, 12, 14 e 29. | No `ScreenHeader`: título numa linha com reticências, zonas laterais simétricas, e «Voltar» só com a seta quando não houver espaço. |
| E8-06 | Média | Jogar › Sessões | **Abre em «A decorrer 0», com a lista vazia, quando há 13 agendadas.** O separador predefinido é sempre «A decorrer» (`SessionsListScreen.tsx:43`); depois, a app lembra o último escolhido. | Na primeira visita, ou quando o separador lembrado está vazio, abrir o primeiro com conteúdo (A decorrer › Convites › Agendadas). |
| E8-07 | Média | Jogos › A minha biblioteca (grelha) | **Com um número ímpar de jogos, o último cartão ocupa a largura toda.** Na conta nova, com 1 jogo, o cartão fica gigante. Captura: `out/r8-nova` 01. | Fixar a largura dos cartões a meia coluna. |
| E8-08 | Média | Descobrir e Pesquisar jogos (carrossel «Em destaque no BGG») | **Os títulos são mais largos do que o mosaico:** a ferramenta deteta texto a transbordar em 3 títulos, e com texto grande aparece «Ningspan», cortado à esquerda. | Limitar a largura do título à do mosaico, com 2 linhas e reticências. |
| E8-09 | Baixa | Perfil, Definições, Documentos legais, Nova partida | **Pedidos repetidos à API ao abrir o ecrã:** <br>• `/friendships/requests/incoming` 2× (com `useEffect` e `useFocusEffect` ao mesmo tempo); <br>• `/legal/me` 2× (LegalGate e o próprio ecrã); <br>• `/game/{id}/expansions` 2×, porque o QuickRegister volta a pedir as expansões quando a biblioteca chega (`QuickRegister.tsx:101`). | Um único carregamento por ecrã (só ao ganhar foco). Filtrar as expansões localmente, sem as pedir de novo. |
| E8-10 | Baixa | Nova partida | **«Jogo» e «Procurar» estão em linhas diferentes**, com um espaço vazio entre eles. | Pôr o título e a ação na mesma linha, como nos outros cabeçalhos de secção. |
| E8-11 | Baixa | Diário da partida | **Texto repetido:** «A tua avaliação» aparece no título da secção e no título do cartão. O aviso de que a avaliação fica fechada aparece três vezes (no cartão, na nota e no rodapé). | Deixar um único título e um único aviso, junto ao botão «Guardar». |
| E8-12 | Baixa | Duração do jogo | **Texto pouco claro e título incompleto:** <br>• «Fora das médias: … 1 de 0 min» não se percebe; <br>• aberto por ligação direta, sem o nome do jogo, o título fica «Duração ·». | Mudar o texto para «1 com 0 min». Sem nome do jogo, mostrar só «Duração». |
| E8-13 | Baixa | Estatísticas (conta nova) | **Indicações erradas para quem ainda não tem partidas:** o Resumo sugere «Alterar filtros» e o Ano sugere «Ver 2025». | Quando não há nenhuma partida registada, mostrar «Registar partida» (ação já existente). |
| E8-14 | Baixa | Início › «Ver todos» (convites, próximas) | **Abre ecrãs paralelos de Sessões e Campanhas** (`/games/sessions`, `/games/campaigns`) com um aspeto diferente do separador Jogar: botão grande «+ Criar» / «+ Nova». | Fazer estas ligações abrir Jogar › Sessões, já no separador certo. |
| E8-15 | Baixa | Estatísticas e Perfil (texto grande) | **Arrumação com texto grande:** <br>• os separadores passam a uma grelha 2×2; <br>• «Jogos diferentes» encosta à margem; <br>• «Resultados pessoais» parte-se em duas linhas ao lado da contagem. | Separadores com deslocamento horizontal, e quebra de linha controlada nos rótulos. |
| E8-16 | Baixa | Notificações | **Mensagens contraditórias:** com as notificações «Desligadas nos Ajustes», os interruptores continuam ligados e nada indica que os avisos não chegam. | Acrescentar uma nota curta por baixo, com ligação aos Ajustes (já existe). Validar com o NOT-NAT01. |
| E8-17 | Opcional | Nova sessão | **O exemplo do local é cortado** («Ex: Casa do Ruben, LeiriaCon…») e usa um nome próprio. | Usar um exemplo mais curto. |

**Decisão por confirmar (não é defeito):** uma conta nova começa com a coleção «Pública». Rever com o LEGAL01, por causa da privacidade por omissão.

**Falsos alarmes da ferramenta, que não são problemas:**
- a barra de estado escura no modo escuro (a app usa `expo-status-bar` corretamente);
- os 4 pedidos de `/users/me` na Biblioteca (no telemóvel a resposta vem da cache);
- o erro em `/statistics/matches` sem parâmetros (na app, o ecrã abre sempre com parâmetros).

O modo escuro não tem cores fixas fora do kit, exceto no cartão de partilha, que é intencional.

## 2. Revisão técnica (ESLint e testes)

**Dependências dos efeitos (`exhaustive-deps`, 24 avisos)**
- **Problemas reais (2):**
  - `QuickRegister.tsx:101`: pede a API de novo quando a biblioteca muda (ver E8-09).
  - `QuickRegister.tsx:122`: `onExpand(draft)` usa o rascunho do primeiro render. Se a resposta da sessão chegar depois de a pessoa mexer no rascunho, essas alterações perdem-se ao abrir o formulário completo (gravidade Baixa). Proposta: usar uma ref com o rascunho atual.
- **Intencionais (22):** usam chaves estáveis por id, funções estáveis (`router`, `t`, `refetch`) ou contadores de pedidos que são incrementados na limpeza do efeito. Estão em:
  - `DashboardScreen:63`, `RankingsScreen:84`, `friend-rankings/screens:58/69`;
  - `MatchJournalScreen:106`, `QuickRegister:82`;
  - `RegisterMatchForm:225/236/270/274`, `MatchShareScreen:35(×2)/50`;
  - `ResourceFormScreen:58`, `GameSessionDetailScreen:62`, `InviteSessionFriendsScreen:40`;
  - `ManageLibraryEntryModal:70`, `ExploreFilters:90`, `useReport:12`;
  - `CompanyScreen:43`, `StatisticsMatchesScreen:36`, `visual-preview/mocks:127`.

  Opcional: acrescentar as dependências inofensivas (`t`, `router`, `recent`) para baixar o ruído, sem desativar a regra.

**React Compiler (COMP01, 112 avisos)**
- Não encontrei nenhum defeito de execução. São sobretudo:
  - `setState` dentro de efeitos (57);
  - leitura e escrita de refs durante o render (29);
  - funções usadas antes de serem declaradas (12).
- Há 3 chamadas a `Date.now()` durante o render (`CreateSessionScreen:61/153`, `SessionEndTime:45`). Só afetam um ecrã que fique aberto durante muitos minutos.
- Mantêm-se como avisos até haver uma decisão sobre o compilador.

**Imports (89 avisos)** `import/no-named-as-default(-member)` é uma preferência de estilo: corresponde ao uso documentado de `i18n.t` e `api`.

**Testes que ainda dependem da ordem interna (Baixa)** Em `match-share-card` e `experience-organisation`, as refs são indicadas por posição. Proposta: dar nome também a `useRef`, com o mesmo mecanismo que já é usado nos estados.

## 3. Roteiro de validação no iPhone

Usa o Expo Go ligado ao Metro da DeviceTests: `exp://192.168.1.116:8082`.

| Conta | Para quê | Escrever dados? |
|---|---|---|
| `autor@meepleboard.test` (Teste-autor) | Conta com muitos dados | **Não.** Só consultar. |
| `desc-etapa8-nova-5a663b@meepleboard.test` (Teste-nova-5a663b) | Conta nova, sem amigos nem jogos | Sim |
| `desc-etapa8-jogador-5a663b@meepleboard.test` (Teste-jogador-5a663b) | Partidas, sessões e campanhas. Já é amigo de Teste-amigo-5a663b. | Sim |

As palavras-passe estão em `MeepleBoardApi/.device-tests/accounts.json` (autor) e em `.device-tests/etapa8-people.json` (as outras três). Para remover as contas descartáveis no fim, usa `remove` do `disposable.cjs`, com os ids desse ficheiro.

| # | Conta | Passos | Resultado esperado (o que hoje falha está indicado) |
|---|---|---|---|
| R1 | autor | Percorre Início, Jogos, Jogar, Perfil e Estatísticas em modo claro e depois escuro (Definições › Aparência). | Texto legível, nada cortado, barra de estado visível nos dois modos. |
| R2 | autor | Ativa o Modo de avião e abre Jogos, Início, o botão + (Nova partida), Perfil › Amigos e Jogar. | Cada ecrã mostra um erro com «Tentar novamente». Nenhum diz «vazia», «Tudo em dia» ou «0». *(E8-01)* |
| R3 | autor | Desativa o Modo de avião e toca em «Tentar novamente» em cada um dos ecrãs do R2. | Os dados voltam sem sair do ecrã. |
| R4 | autor | Ajustes › Acessibilidade › Tamanho do texto no máximo (sem «Tamanhos maiores»). Abre Detalhes de uma partida, Diário, Sessão e Amigos. | Título do cabeçalho numa linha, centrado, com os botões nos cantos. *(E8-05)* |
| R5 | autor | Com o texto ainda no máximo, abre Jogos › Descobrir e as Estatísticas. | Títulos do carrossel dentro do mosaico; separadores e números sem encostar à margem. *(E8-08, E8-15)* |
| R6 | autor | Definições › Conta. | Aparece o email da conta. *(E8-03)* |
| R7 | autor | Jogar › Sessões numa instalação nova (ou depois de terminar a sessão e voltar a entrar). Depois, no Início, «Ver todos» dos convites e das próximas. | Abre num separador com sessões; «Ver todos» abre Jogar › Sessões em Convites ou Agendadas. *(E8-06, E8-14)* |
| R8 | nova | Entrar. Ver Início, Jogos, Perfil › Amigos e Estatísticas. | «Começa aqui» com 3 ações; «0 amigos» (plural); as Estatísticas sugerem registar uma partida. *(E8-04, E8-13)* |
| R9 | nova | Adicionar 1 jogo (Descobrir › Wingspan › Tenho) e voltar a Jogos. | O jogo aparece logo, num cartão de meia largura. *(E8-07)* |
| R10 | nova | Definições › Privacidade. | Anotar o valor inicial da coleção (decisão LEGAL01). |
| R11 | jogador | Adicionar o Wingspan (Tenho). Na página do jogo, Registar partida com Teste-amigo; vencedor Tu; Guardar. Depois Voltar. | A página do jogo mostra a partida no histórico. *(E8-02)* |
| R12 | jogador | Ir a Jogos (biblioteca) e a Perfil, sem puxar para atualizar. | O Wingspan aparece como jogado («1×»); «O teu ano à mesa» conta 1 partida. *(E8-02)* |
| R13 | jogador | Nova partida: escolher um jogo e um jogador, Continuar até Detalhes. Recuar com «‹ Resultado», depois com o gesto de voltar do iPhone. Avançar de novo. | Recua um passo de cada vez, sem perguntar nada; tudo o que escolheste continua lá. |
| R22 | jogador | No passo Detalhes, tocar em «✕». Escolher «Continuar a editar»; depois «✕» outra vez e «Descartar e sair». | Pede confirmação uma só vez; «Continuar a editar» mantém tudo; «Descartar e sair» sai do registo. No passo Partida sem nada escolhido, «Cancelar» sai sem perguntar. |
| R23 | jogador | Registar uma partida até ao fim: duração «Não sei», «Avaliar depois», abrir «Detalhes opcionais» e escrever um local com o teclado aberto. Guardar e tocar duas vezes rápido. | Guardar só fica ativo com a duração e a avaliação respondidas; o teclado não tapa o campo nem «Guardar partida»; fica uma só partida, que aparece em «Avaliações pendentes». |
| R14 | jogador | Combinar sessão com Teste-amigo para amanhã. Voltar ao Início e a Jogar › Sessões. | A sessão aparece nos dois sítios sem atualizar à mão. «Ver todos» no Início leva à mesma lista de Jogar. *(E8-14)* |
| R15 | jogador | Criar uma campanha do Wingspan, Novo encontro, registar a partida, Voltar. | O detalhe da campanha mostra a partida nova sem atualizar à mão. *(E8-02)* |
| R16 | jogador | Abrir a partida do R11 › Diário. Avaliar com 7,5, escrever uma nota e Guardar. | Um só título «A tua avaliação», um só aviso de bloqueio; a partida sai de «Avaliações pendentes». *(E8-11)* |
| R17 | jogador | Jogos › filtros: escolher «Já joguei» e «Solo», depois limpar. | Os chips cabem e as contagens batem certo com a lista. |
| R18 | jogador | Nova partida: tocar em «Procurar», pesquisar um jogo que não tens e «Escolher». | «Jogo» e «Procurar» alinhados; a pesquisa abre numa folha e funciona com o teclado aberto; o jogo escolhido aparece primeiro na faixa. *(E8-10)* |
| R19 | jogador | Definições › Notificações com as notificações desligadas nos Ajustes do iPhone. | O ecrã explica que os avisos não chegam e leva aos Ajustes. *(E8-16)* |
| R21 | jogador | Abrir a campanha «Validação lote 1» (já existe) sem abrir as partidas. Depois avaliar «Por avaliar» no Diário e voltar. | «Primeira sessão» (avaliada antes de entrar na campanha) sem «Avaliar»; «Por avaliar» com «Avaliar», que desaparece depois de avaliada. *(E8-18)* |
| R20 | qualquer | VoiceOver ligado: Início, Nova partida e Diário. | Cada controlo é anunciado com nome e função; a ordem de leitura segue o ecrã. |

**Problemas do registo de partidas para a revisão final:** os que forem encontrados no iPhone no registo (agora único, em três passos) ficam registados aqui, para uma revisão funcional e visual completa no fim. Até agora: E8-18 e o bloqueio ao sair depois de avançar (ambos corrigidos).

Regista cada resultado como OK ou como falha com uma captura, indicando o ID. Os resultados das tarefas 7.1 a 7.6 que estão em `pendencias-funcionais.md` §2 continuam também por validar.

## 4. Pendências obrigatórias antes de publicar (sem alteração)

Mantêm-se tal como estão em `pendencias-funcionais.md` §1:
- LEGAL01;
- NOT-NAT01;
- BRAND01;
- MIG-QA01;
- QA01;
- PR02;
- avaliação do AutoMapper.
