# Pendências

Inventário único do que falta. Os identificadores antigos mantêm-se. Estados revistos a 2026-12-04; onde o código foi reverificado nesse dia, está indicado. A etapa refere-se ao plano em [ordem-de-trabalho.md](ordem-de-trabalho.md). O que já existe está em [funcionalidades.md](funcionalidades.md).

## 1. Obrigatórias antes de publicar

**Antes de qualquer publicação no QA:**

| ID | Pendência | Etapa |
| --- | --- | --- |
| MIG-QA01 | Regenerar o script SQL idempotente: o atual não inclui `20261019161601_AddFriendRankings`, `20261019181810_AddPublicRankingConsent` nem `20261206091710_AddMatchExpansionsAndDeferredRating` nem `20261206194708_AddMatchClientRequest` nem `20261208104341_AddNotificationPreferences` nem `20261211091805_AddLegalDocuments` nem `20261224083945_AddPersonalTags` (ver `MeepleBoardApi/docs/publicacao.md`) | Antes do QA |
| QA01 | Definir as contas de teste do QA e onde ficam as credenciais, fora do Git | Antes do QA |
| BRAND01 | Validar num build nativo (iOS e Android) o ícone da app (claro, escuro, tingido; adaptativo e temático), o splash claro e escuro e o ícone de notificação. O Expo Go não mostra estes recursos | Antes da publicação |
| NOT-NAT01 | Validar num build nativo (iOS e Android) as notificações remotas: permissão em contexto, receção por tipo (convites, pedidos de amizade, partidas e diário), respeito das preferências e abertura do ecrã certo. O Expo Go não recebe notificações remotas; depende de APNs e FCM (V9, F13 em `lancamento-lojas.md`) | Antes da publicação (obrigatório) |
| LEGAL01 | Aprovar os textos definitivos dos Termos de utilização, das Regras da comunidade e da Política de privacidade (análise jurídica) e publicá-los como primeira versão através do administrador; nenhum texto definitivo foi criado pela app. Publicados os textos definitivos, a aceitação dos documentos obrigatórios passa a ser exigida antes de criar a conta (decisão de 2026-12-11) | Antes da publicação (obrigatório) |
| TXT01 | Feito a 2026-12-11 (6.9): sem «DeviceTests» nem mensagens técnicas nos textos para quem usa a app | 6 |

**Segurança (etapa 3):**

| ID | Pendência |
| --- | --- |
| SEG01 | S1, recuperação e reenvio com respostas neutras: integrado e verificado no DeviceTests com pedidos reais (`verify-auth-recovery.cjs`) a 2026-12-04; falta ver os ecrãs no iPhone |
| SEG02 | Terminar sessão revoga o refresh token e limpa o token de push; o token de push passa a pertencer a uma só conta. Feito e verificado no DeviceTests (`verify-logout-push.cjs`) a 2026-12-04; falta confirmar no iPhone |
| SEG03 | Rotas do rate limiting corrigidas, tentativas de entrada falhadas limitadas por endereço e cliente sem permitir bloquear a dona da conta, `X-Forwarded-For` só do proxy de confiança: feito e verificado a 2026-12-04 (`LoginProtection.Tests`, `verify-login-protection.cjs`). Falta confirmar no QA com `ReverseProxy__TrustForwardedHeaders` (ver publicação) |
| SEG13 | Feito a 2026-12-04: `logout-all` revoga todos os refresh tokens, recusa logo os access tokens e retira o token de push da conta (`verify-logout-all.cjs`) |
| SEG14 | Feito a 2026-12-04: sem Internet, a sessão local termina logo e a revogação é enviada no arranque seguinte com rede, só com o hash do refresh token (`verify-offline-logout.cjs`, testes da app). Limite aceite: se a app não voltar a abrir com rede, o token só expira ao fim de 7 dias |
| SEG04 | Feito a 2026-12-04: `GET /game` e `GET /game/rankings` com páginas de 1 a 50 e total contado em SQL (`verify-game-paging.cjs`) |
| SEG05 | Feito a 2026-12-04: `TokenAutoRefreshMiddleware` removido (não servia a app e escondia erros); exceções não tratadas respondem 500 em JSON genérico (`ErrorHandling.Tests`) |
| SEG06 | Feito a 2026-12-04: as respostas só levam mensagens escritas pelo código do MeepleBoard; as internas passam a texto genérico e ficam no registo (`ErrorHandling.Tests`) |
| SEG07 | Feito a 2026-12-04: a capa em falta é pedida por um job do Hangfire (`GameImageRefreshJob`), pelo ID do jogo, uma vez a cada 6 horas por jogo (`MatchShare.Tests`) |
| SEG08 | Feito a 2026-12-04: access token de 30 minutos; renovação com rotação atómica (pedidos simultâneos: só um renova) (`verify-token-lifetime.cjs`) |
| SEG09 | Feito a 2026-12-04: `UserService.cs` e `IGameService.cs` convertidos para UTF-8, com o mesmo texto; todos os ficheiros de texto dos dois repositórios estão em UTF-8 |
| SEG10 | Feito a 2026-12-04: presença online só entre amigos aceites (`verify-online-visibility.cjs`) |
| SEG11 | Feito a 2026-12-04: a CI corre os testes isolados e o deploy para o QA depende deles; confirmar no primeiro run do GitHub |
| SEG12 | Feito a 2026-12-05. App: `shell-quote`, `cross-spawn`, `follow-redirects`, `ws`, `terser` e `brace-expansion` atualizados dentro dos intervalos (npm audit de 9 para 3 avisos); restam 3 do `minimatch` no `@expo/fingerprint`, só de build, cuja correção seria descer ao Expo 52; o hash do SEG14 usa o `expo-crypto`. API: pacotes ASP.NET Core 2.x e TourmalineCore retirados, fornecedor Apple 9.4.1; resta o AutoMapper 14 (mitigado; a correção exige licença comercial ou RPL, decisão tua) |
| PR02 | Fotografias antigas do tipo `upload` podem continuar públicas no Cloudinary: inventário, conversão, invalidação da CDN |
| A07 | Login social retirado do ecrã; documentos legais não abriam a partir do registo | Resolvido a 2026-12-11 (6.9): os documentos em vigor abrem a partir da entrada e do registo; não há início de sessão com redes sociais (sem rota na API nem ecrã) |

**Lojas (etapa 8; requisitos e fontes em [lancamento-lojas.md](lancamento-lojas.md)):** página web de eliminação de conta (F2); páginas e textos legais (F4, F5); contacto de apoio (F6, também usado na suspensão); textos das permissões iOS e retirar câmara, microfone e Face ID (F10); modo de API por omissão (F11); permissões Android (F12); FCM (F13); nome «MeepleBoard» (F14); contas de revisão e fichas (F15); idade mínima (F16); requisitos por verificar V1–V20; prazos dos fornecedores na política (Azure, Cloudinary, Brevo); ligação de uso único da eliminação em `https` atrás do App Service.

## 2. Por validar no iPhone

Implementado e verificado com testes, verificadores e capturas WebKit, mas sem validação no aparelho. Testes automáticos não substituem esta validação. Recomendação: validar cada área quando for redesenhada (etapas 4–7); as validações funcionais mantêm-se mesmo que o aspeto mude.

| Área | O que confirmar | Dados |
| --- | --- | --- |
| SDK 58 (etapa 2) | Gestos (gesture-handler 3), cartão e cartão do ano (view-shot 6), seletor de datas, folhas | Contas do roteiro |
| Resultados | Solo com empate e não definido; cooperativo com vitória, derrota, empate e não definido. Já confirmados: empate parcial, vitória partilhada, solo vitória e derrota, pontuação zero e negativa, avaliação zero e 7,5 | Contas do roteiro |
| Registo (REG-DUR01) | Cinco passos, entrada direta, «Desfazer», duração obrigatória, «Corrigir duração», médias de duração | Contas do roteiro |
| Campanhas e encontros | Criação, participantes, registo, resultados, releitura | Contas do roteiro |
| Avaliações e experiências | Avaliação fechada, nota pessoal, publicar e retirar, fotografias publicadas, moderação | Contas do roteiro |
| Página do jogo e sessões | Topo, ficha e «Powered by BGG» (BGG-ATTR01), recursos, amigos com o jogo, jogo previsto, fim automático, prolongar | Contas do roteiro |
| Filtros e listas | Rascunho com «Ver N resultados», chips ativos, regresso com filtros e posição, troca de conta sem memória da anterior | Contas do roteiro |
| Estatísticas | Resumo, Companhia (contextos), Explorar, Ano, imagem PNG partilhada | Contas do roteiro |
| Comunidade | Bloquear, convite indisponível, desbloquear, denunciar fotografia e pessoa, moderar, suspensão e levantar | `community-validation.cjs` (preparado) |
| Cartão de partilha | Folha do sistema, PNG real exportado (dimensões, recorte, metadados) com e sem fotografia, verificado com `verify-match-card-export.cjs` | `share-card-validation.cjs` (preparado) |
| Rankings de jogadores | Visibilidade e Público, listas, empates, declarações em lote, contestação, bloqueios no Mundial | `rankings-validation.cjs` (por preparar) |
| Navegação e redesenho | Barra e folha ＋, Início com e sem sessão, Jogar › Partidas, regressos | Contas do roteiro |
| Autenticação | Registo, confirmação, recuperação, ligações com a app aberta e fechada, «Manter sessão iniciada», teclado e preenchimento automático | Contas novas de teste |
| Geral | Texto ampliado, VoiceOver, áreas seguras, seletores nativos, toques de 51 × 31 nos interruptores | — |
| Fundações do design (4.1–4.3) | Tema claro e escuro (automático e mudança sem reiniciar), cores por pessoa, Bricolage e Figtree com texto a 135 %, kit no catálogo de desenvolvimento (Definições › Desenvolvimento) | Contas do roteiro |

Os conjuntos de validação e as contas estão em `MeepleBoardApi/docs/devicetests.md`. Usar só as pessoas de cada conjunto; o roteiro das quatro contas principais não pode ser alterado sem autorização.

## 3. Aprovadas, por implementar

**Dados BGG nos filtros e no «Escolher um jogo» (fases 3–4, aprovadas 2026-12-29; implementadas localmente a 2026-12-29 com a amostra XML real e validadas a 2026-12-30 com dados reais numa conta descartável (`verify-bgg-recommendations.cjs`), por publicar; a filtragem no servidor da pesquisa do catálogo fica para a PESQ-AV01):**
- Guardar os votos brutos de `suggested_numplayers` (e idade e língua) e os termos `boardgamecategory`, `boardgamemechanic`, designers e editoras, com os nomes originais em inglês, nos pedidos `/thing` que já existem (sem sincronizações em massa).
- Regras de outubro: «Melhor com N» quando Best tem mais votos do que cada uma das outras opções; «Recomendado com N» quando Best + Recommended > Not recommended; empate = sem conclusão; mínimo de 10 votos (critério MeepleBoard). Valores derivados guardados à parte para filtrar no servidor.
- **Biblioteca:** no filtro «Vamos ser N», a escolha «Cabe na caixa / Recomendado / Melhor» (sem votos suficientes conta a caixa, e isso é dito); filtros de categorias e mecânicas, só com os termos já guardados; o selo «Melhor com N» ou «Recomendado com N» no cartão quando há um número de jogadores escolhido.
- **Escolher um jogo:** o mesmo nível em «Tem de ser» (por omissão «Cabe na caixa»), o voto no motivo de cada sugestão («Melhor com 4 · 286 votos BGG») e, com votos, a recomendação a desempatar antes da nota BGG; categorias e mecânicas como preferências (só ordenam). Os ajustes propostos passam a incluir «Aceitar recomendado» e «Aceitar cabe na caixa».
- **Página do jogo:** jogadores, «Melhor com» e «Recomendado» com a folha dos votos, idade, complexidade, categorias, mecânicas, designers e editoras.

| ID | O quê | Etapa |
| --- | --- | --- |
| C1 | Feito a 2026-12-07 (6.1) na coleção e em Descobrir: pesquisa do kit, estados/tipo em chips com contagem, filtros rápidos, barra comum (contagem, Filtros, Ordenar, vista), chips ativos removíveis, aviso de dados desconhecidos. Falta confirmar no iPhone | 6 |
| C2 | Feito a 2026-12-07 (6.1) e substituído a 2026-12-29 (fase 6) por «Escolher um jogo»: requisitos à parte das preferências, três sugestões ordenadas com motivo, «Outras 3» e ajustes propostos quando nada serve (ver `docs/funcionalidades.md`). Falta confirmar no iPhone | 6 |
| C3 | Cor por pessoa, determinística pelo ID, 6 cores, regra de colisão; a cor nunca é o único sinal | 4 |
| C5 | Avaliação e duração adiáveis (estados «por avaliar» e «por indicar»); a duração adiada preenche-se no detalhe, sem tarefa em «Por fazer». API (5.1) e registo rápido na app (5.2) feitos: «Avaliar depois» e duração «por indicar»; o registo completo no novo design é a 5.3 | 5 |
| C6, C7 | Feito a 2026-12-07 (6.1): filtros rápidos e escalões de duração com intervalo personalizado, pelo tempo de jogo do catálogo (novo na API da biblioteca); sem tempo conhecido fica de fora e é contado. Falta confirmar no iPhone | 6 |
| C8 | Feito a 2026-12-07 (6.2): `GET /matches/who-wins/game/{id}` só com as tuas partidas e resultados explícitos (partilhadas contam para cada vencedor, empates para ninguém, antigos e não definidos à parte); menos de 3 partidas com resultado não compara (`verify-who-wins.cjs`). Falta confirmar no iPhone | 6 |
| C9 | Tipografia Bricolage Grotesque e Figtree, sujeita a validação com texto grande | 4 |
| C10 | Modo claro e escuro completos | 4 |
| C11 | Feito a 2026-12-08 (6.6): «O que podemos jogar» no perfil do amigo — «Ambos têm», «Tens tu», «Tem <amigo>», filtros da coleção («Vamos ser» a começar em 2, duração, modo), «Já jogaram juntos», e cada jogo leva a registar uma partida ou combinar uma sessão com o amigo já escolhido; endpoints existentes (`verify-community-friends.cjs`). Falta confirmar no iPhone | 6 |
| C12 e D8 | Feito a 2026-12-11 (6.7): documentos por versão publicados pelo administrador (Termos, Regras da comunidade; Privacidade só informativa), aceitação registada no servidor com versão, data e origem; o registo de conta envia as versões aceites; as contas existentes são chamadas a aceitar na próxima entrada, sem aceitação atribuída; uma versão nova que exija aceitação volta a pedir (`verify-profile-legal.cjs`). Os textos definitivos dependem de LEGAL01. Falta confirmar no iPhone | 6 |
| EXP01 | Feito a 2026-12-06 (5.1 API, 5.4 app): só expansões compatíveis (`GET /game/{id}/expansions`), escolhidas por chips (no registo rápido só as tuas), guardadas por id, no detalhe (correção só por quem criou), no diário e no cartão de partilha (`verify-match-expansions.cjs`). Falta confirmar no iPhone | 5 |
| D1–D3 | Feito a 2026-12-11 (6.9): erros no campo e todos de uma vez (Entrar, Criar conta, Recuperar); ecrã «Confirma o teu email» depois do registo, com reenvio; sucesso da recuperação no próprio ecrã; sair de Entrar e da recuperação sem pedido de confirmação. Falta confirmar no iPhone | 6 |
| D4 | Feito a 2026-12-07 (6.2): «A tua experiência», «Últimas partidas» e «Neste jogo» em linhas com destinos; «Ver as N» e a linha das partidas abrem o histórico filtrado pelo jogo. Falta confirmar no iPhone | 6 |
| D5 | Feito a 2026-12-07 (6.1): cartões sem registo; «Adicionar à coleção» em Quero, menu ⋯ nos restantes. Falta confirmar no iPhone | 6 |
| D6 | Feito a 2026-12-06 (5.6): o cartão lê `ResultSource` e os vencedores do detalhe (contrato igual); registo antigo sem resultado no cartão, «Não definido» só quando escolhido, vitória partilhada nomeada. Falta confirmar no iPhone | 5 |
| D9 | Feito a 2026-12-08 (6.4): A decorrer › Convites › Agendadas › Terminadas (com as canceladas); linhas do kit com jogo previsto, estado, presenças e contagem; um convite por responder aparece só em Convites. Falta confirmar no iPhone | 6 |
| RK01 | Feito a 2026-12-11 (7.1): rankings de jogadores e cartão de partilha na API normal, com o mesmo código do DeviceTests (`MeepleBoardApi/Rankings`); a app deixa de exigir a porta 5099. Amigos parte das amizades de quem consulta (130–340 ms com 300 amigos entre 50 000 contas, antes 360–620 ms); Mundial 115–330 ms com 2 000 pessoas e 200 000 partidas (`--benchmark-world`, dados sintéticos anulados). Falta validar no iPhone e o PNG nativo do cartão | 7 |
| FILT-CLASS01 | Feito localmente a 2026-12-29 com a amostra XML (fases 3–4): votos de jogadores, idade e idioma, categorias, mecânicas, designers e editoras guardados no jogo; filtros e «Escolher um jogo» na app. Falta publicar em QA e ver no iPhone; a tradução dos termos BGG fica suspensa até haver esclarecimento | 7 |
| PESQ-AV01 | Pesquisa avançada do catálogo (Descobrir): filtrar no servidor por «Melhor com N» / «Recomendado com N», categorias e mecânicas, com os valores já guardados (`BggBestPlayers`, `BggRecommendedPlayers`, `BggLinksJson`). Só cobre jogos já lidos do BGG; os resultados vindos do BGG em direto não têm estes dados e teriam de ser contados à parte, como hoje com os jogadores. Por desenhar e aprovar; fora da publicação das fases 1–7 | Futura |
| FILT-TOTAL01 | Feito a 2026-12-24 (7.2), verificado na DeviceTests com 130 jogos de catálogo descartáveis (o total coincide com todas as páginas em 8 combinações de filtros; a ordenação não o muda): `GET /game/suggestions/count` conta na API, com os mesmos candidatos e filtros (tipo, jogadores, rating mínimo) que as páginas; a ordenação e a página não mudam o total. Descobrir mostra «N resultados para «…»» e, enquanto o total não é conhecido (a carregar, sem rede, erro), só «Para «…»», sem estimativas (`verify-discover-total.cjs`). Falta ver no iPhone | 7 |
| FILT-MATCH01 | Feito a 2026-12-24 (7.2), verificado na DeviceTests: filtro «Sessões e campanhas» (todas, em sessões, em campanhas, fora de ambas) nas Estatísticas, no mesmo painel de filtros e com chip removível; calculado em SQL em Resumo, Partidas, Explorar, Companhia e Ano; uma partida de campanha jogada numa sessão contaria nas duas (hoje a API recusa juntar um encontro de campanha a uma partida de sessão, por isso não acontece); origem inválida dá 400 (`verify-statistics-origin.cjs`). Falta validar no iPhone | 7 |
| RK-ESC01 | Antes de escalar a API para várias instâncias: o cursor da paginação do ranking Mundial e o limite de pedidos (`world-ranking-read`) vivem na memória de cada instância. Com várias instâncias, uma página seguinte pode cair noutra instância (cursor desconhecido) e o limite multiplica-se pelo número de instâncias. Avaliar cursor sem estado ou partilhado e limite distribuído antes de escalar | Antes de escalar |
| PERF01 | Feito a 2026-12-11 (6.7): mudar o nome de utilizador (regras do registo) e a palavra-passe (com a atual; terminam as outras sessões e este telemóvel volta a entrar). Falta confirmar no iPhone | 6 |
| NOT01 | Feito a 2026-12-08 (6.6): preferências por tipo no servidor (convites, pedidos de amizade, partidas e diário), notificações novas de pedido de amizade e de convite de sessão, permissão pedida em contexto (pedido de amizade, sessão criada) ou nas Definições, nunca ao abrir a app; migração `20261208104341_AddNotificationPreferences`. Falta confirmar num build nativo (o Expo Go não recebe notificações remotas) | 6 |
| C01 | Feito a 2026-12-08 (6.4): «Convidar membro» abre os amigos que ainda não estão na campanha; a API mantém as regras (só amigos, sem duplicados, só membros convidam); só em campanhas ativas (`verify-sessions-campaigns.cjs`). Falta confirmar no iPhone | 6 |
| DEV01 | Script para a primeira preparação do SQL de testes no Mac | 1 ou 2 |
| QUAL01 | Feito a 2026-12-24 (7.6): o harness (`tests/helpers/renderNative.cjs`) dá a cada estado o nome da sua variável (`const [busy, setBusy] = useState` → `busy`; repetido no mesmo ecrã → `busy#2`). Os testes definem e verificam estados por nome, nunca pela ordem dos hooks; um índice num estado com nome ou uma chave que não corresponde a nenhum estado faz o teste falhar. 533 testes migrados sem perder asserções. Ficam por índice só os `refs` de dois ficheiros (`match-share-card`, `experience-organisation`) | 7 |
| COMP01 | React Compiler: a app não o ativa. Antes de o ativar, resolver os 112 avisos `react-hooks` do compilador (estado definido em efeitos, `ref.current` lido na renderização, `Animated.Value` em `useRef`, `Date.now` na renderização) | Futura |
| KIT05 | Feito a 2026-12-06 (5.3): selos com `Badge`, diálogo de data/hora do iOS em `Sheet`, «Não sei» e chips de amigos com `Chip`, estado da biblioteca com `Segmented`; `PlayerSelector` substituído por `PlayerTokens` (partilhado com o registo rápido) e removido. Falta confirmar no iPhone | 5 |
| KIT06 | Feito a 2026-12-24 (7.5): os 16 ficheiros restantes (Jogos, Partidas, Jogar/sessões, Campanhas e Coleção) usam só o kit (`colors`, `space`, `radius`, `type`; `Field` e `Button`). Retirados `src/styles/uiStyles.ts`, `appTheme.ts`, `clubTheme.ts` e `src/constants/colors.ts` (sem referências); fica `statusColors.ts`. Diferenças aceites, como na 6.9: escala de texto do kit (+1 pt no corpo e nas legendas) e campos de texto do kit; no diálogo «Editar dados da coleção» só «Guardar alterações» é primário, «Remover» passa a ação de risco sem preenchimento e «Fechar» a secundário. Capturas antes/depois em claro e escuro (`tools/visual-preview/scenarios/kit06.json`) sem regressões. Por ver no iPhone; `MatchSummary` (depois de guardar) e os resultados do convite só em escrita, não capturados | 7 |

## 4. Propostas e ideias por aprovar

- **Início mais leve** (destaque único: sessão a decorrer, convite com prazo, avaliações pendentes, tudo em dia): composição enviada a 2026-10-17, não aprovada; a direção C substitui-a.
- **Biblioteca e página do jogo mais leves:** ideias de 2026-10-17, não aprovadas.
- **Glossário da revisão de clareza** («Sair da conta», «Jogos mais bem avaliados», «Rankings de jogadores», «Guardar avaliação», títulos da autenticação, masculino «o MeepleBoard»): proposto; decidir na etapa de cada área.
- **Sessão agendada que passou da hora sem confirmações:** mostrar «Sem confirmações · será cancelada».
- **Cartão com todas as pontuações** («Jogador A, B…», folhas de continuação): fase futura.
- **Duas confirmações nos rankings:** alternativa futura, não implementada.
- **Etiquetas pessoais (7.4):** feito a 2026-12-24: etiquetas privadas da coleção (até 30 por pessoa, 10 por jogo), filtro com «qualquer uma» (por omissão) ou «todas» quando há mais de uma, gerir na mesma folha; migração aditiva `20261224083945_AddPersonalTags`; nunca chegam a amigos, coleções partilhadas, estatísticas ou rankings; apagadas com a conta (`verify-personal-tags.cjs`). Falta ver no iPhone.
- **«O que podemos jogar» para uma sessão em grupo:** ideia futura.
- **AutoMapper (prioridade antes da disponibilização pública):** decisão de 2026-12-26: substituir o AutoMapper 14 por mapeamentos manuais (11 mapas em `MeepleBoard.Services`) antes de qualquer disponibilização pública. A 14.x tem três avisos altos sem correção (GHSA-rvv3-g6hj-g44x, GHSA-gpwp-5797-mjff, GHSA-6vhm-j9h7-f9gh); as versões corrigidas (15.1.4, 16.3.0) exigem licença. Até lá mantém-se a versão 14 com `MaxDepth(3)` em `Game → GameDto`, risco aceite só para QA com dados de teste.

## 5. Decisões por tomar

| ID | Decisão |
| --- | --- |
| P2 | Unificar os encontros de campanha com o registo (um só pedido atómico, componentes do registo, campo «Título do encontro»); resolve C03–C06 e C05. Feito a 2026-12-06 (5.5); falta confirmar no iPhone |
| P3 | Retenção dos registos de aceitação depois da eliminação (análise jurídica) |
| SESS-CANCEL | Decidido e feito a 2026-12-08 (6.4): cancelar (manual ou automático) guarda a sessão com os convites como «Cancelada», em Terminadas, sem respostas nem partidas. Falta confirmar no iPhone |
| SESS-ESQ01 | Decidido e feito a 2026-12-08 (6.4): quem aceitou regista uma partida esquecida até 48 horas depois do fim, com data dentro da sessão; aparece «registada depois do fim». Falta confirmar no iPhone |
| S04 | Decidido e feito a 2026-12-08 (6.4): o prazo sugerido é 24 horas antes ou a meio do tempo até à sessão; acompanha a data até ser escolhido; a menos de 30 minutos não há prazo separado. Falta confirmar no iPhone |
| C07 | Decidido e feito a 2026-12-08 (6.4): os encontros agrupam-se pelo dia local de quem vê. Falta confirmar no iPhone |
| L-PLAYED01 | Significado do estado `Played` da biblioteca |
| BL01 | Decidido e feito a 2026-12-07: «Valor registado da coleção» conta só «Tenho»; distingue preços de 0 € de preços desconhecidos; em «Tenho» sem filtros |
| BGG01 | Licença BGG: cobre monetização? cobre a importação do catálogo pelo ficheiro de rankings? onde fica a cópia do email (fora do repositório)? `Bgg__Token` definido em produção? |
| F16 | Idade mínima |
| V18 | iPad: validar ou `supportsTablet: false` |
| BUILD01 | Builds nativos: Xcode ou EAS |
| QUAR01 | Fotografias em quarentena do DeviceTests: mantidas por agora (2026-12-04); decidir antes da etapa 8 |
| D7 | Nome do separador «Jogar»: mantido; testar com 3–5 pessoas antes de mudar |

## 6. Defeitos e limitações conhecidos

| ID | Descrição | Estado |
| --- | --- | --- |
| E8 (17 achados) | Revisão funcional e visual da etapa 8: estados vazios falsos sem rede, dados desatualizados ao regressar, email «—», plural «0 amigo», cabeçalhos com texto grande e outros | Identificados a 2026-12-24. Os três lotes (E8-01 a E8-17) e o E8-18 (avaliações no detalhe da campanha) corrigidos a 2026-12-24; falta validar no iPhone (roteiro R1 a R21). Lista, provas e roteiro do iPhone em `docs/revisao-etapa8.md`. A 2026-12-25: registo de partidas unificado em três passos (Partida › Resultado › Detalhes; o registo rápido deixa de existir) e correção do bloqueio ao sair depois de avançar. Roteiro R1–R23 por validar no iPhone. |
| S-LIST02 | A lista de sessões não carregava as partidas: o contador vinha a zero (a app escondia-o) | Resolvido a 2026-12-24 (7.3): a API conta em SQL as partidas da sessão em que o leitor participou (as mesmas do detalhe) e a lista mostra sempre o número, zero incluído; o Início usa a mesma contagem (`verify-session-list.cjs`). Falta ver no iPhone |
| C-LIST01 | Contador de partidas na lista de campanhas | Resolvido a 2026-12-08: as listas trazem o número real de encontros, zero incluído (`verify-sessions-campaigns.cjs`) |
| S-LIST03 | A lista de sessões mostrava «Jogador Desconhecido»: a consulta da lista não carregava a conta dos participantes | Resolvido a 2026-12-24 (7.3): a lista carrega as sessões do leitor filtradas em SQL com a conta de cada participante; uma conta eliminada mostra «Conta eliminada» (marcador anonimizado), como no detalhe (`verify-session-list.cjs`). Falta ver no iPhone |
| BGG-IMP01 | A importação de um jogo do BGG (`ImportGameRecursiveAsync`) apagava o número de jogadores logo depois de o definir, e o job de capas (`GameImageRefreshJob`) apagava o ranking, a nota BGG, o ano e os jogadores dos jogos sem capa: `UpdateBggStats` escrevia `null` em vez de manter o valor. Encontrado a 2026-12-30 com a amostra real; existia já em `develop` e QA (a sincronização diária repunha os valores no dia seguinte) | Resolvido localmente a 2026-12-30: um argumento nulo mantém o valor guardado; limpar continua a ser feito pela sincronização diária (`BggCommunity.Tests`, `verify-bgg-recommendations.cjs`). Por publicar |
| SESS-COMPAT01 | O APK anterior não conhece os estados «Saiu» (3) e «Removido» (4) das fases 1–2: mostraria essa pessoa como «Pendente» e «Convidar amigos» fechava a app (o estado chegava como número e o ecrã antigo chama `toLowerCase`) | Resolvido a 2027-01-01, antes da publicação: a API envia quem saiu ou foi retirado à parte, em `formerPlayers`; `players` só leva os estados 0–2, por isso o APK anterior deixa simplesmente de listar quem já não está na sessão. A app nova junta as duas listas e continua a dizer «Saiu» e «Removido». Também corrigido: quem saiu ou foi retirado pode voltar a ser convidado (a app nova marcava-o como já convidado) (`Sessions.Tests`, `session-match-players.test.cjs`) |
| DT-STALE01 | Onze verificadores da app (`verify-home`, `verify-match-history`, `verify-session-list`, `verify-campaign-encounters`, `verify-community-friends`, `verify-idempotent-registration`, `verify-match-expansions`, `verify-quick-registration`, `verify-sessions-campaigns`, `verify-statistics-origin`, `verify-who-wins`) abriam `QuickRegister.tsx`, retirado a 2026-12-25 com o registo rápido; `verify-friend-rankings` e `verify-world-rankings` supunham que partidas de há 3 dias são deste ano | Resolvido a 2027-01-01: registam como o registo de três passos («Avaliar depois», duração «Não sei»; uma resposta de duração já não deixa nada «por indicar»), e «este ano» conta a partir de 1 de janeiro. Na DeviceTests passam 61 dos 62 verificadores; `verify-match-card-export` precisa dos PNG exportados à mão no telemóvel |
| H-LIST01 | Histórico limitado a 10 anos (3660 dias) | Aberto (reverificado) |
| C02 | Rascunhos dos encontros | Resolvido com P2 (5.5): o encontro é o registo, com o rascunho e a chave do registo; reverificado a 2026-12-08 |
| C03 | Modo e resultado nos encontros | Resolvido (o ecrã envia modo e resultado explícitos; reverificado) |
| C04 | Encontro: remover o vencedor ou mudar para solo com vários jogadores | Resolvido com P2 (5.5): o encontro usa o registo e as suas regras |
| C05 | Encontro gravado em dois pedidos, sem atomicidade | Resolvido (5.5): um só pedido, partida e encontro no mesmo `SaveChanges`, com proteção contra duplicados (`verify-campaign-encounters.cjs`) |
| C06 | Membros passados em listas separadas por vírgulas; `decodeURIComponent` do nome do jogo | Resolvido (5.5): a rota leva só `campaignId`; campanha, jogo e membros vêm da API. Também corrigido o envio de `campaignId` (ia como `campaignSessionId`, sem validar membros) |
| C08 | Concluir e abandonar campanha | Resolvido a 2026-12-08 (6.4): um pedido de cada vez, erro da API mostrado, lista atualizada; em campanhas concluídas ou abandonadas não há novo encontro nem convites, na app e na API (409). Falta confirmar no iPhone |
| C09 | Criar campanha a partir do jogo | Resolvido a 2026-12-08 (6.4): o jogo mantém-se ao sair e voltar; o aviso só aparece quando se sabe que o jogo não tem campanhas. Falta confirmar no iPhone |
| C10 | Permissões de membros | Resolvido (regras de gestão de 2026-10-17) |
| F01 | Pesquisa de pessoas: respostas fora de ordem | Resolvido a 2026-12-08 (6.6): só a pesquisa mais recente mostra resultados |
| F02 | Pedidos de amizade: um só indicador de ação em curso | Resolvido a 2026-12-08 (6.6): cada pedido tem o seu |
| F03 | Cache de amigos sem identidade da conta | Resolvido (cache por login) |
| F04 | Perfil do amigo e histórico conjunto sem parâmetros ficam a carregar | Resolvido a 2026-12-08 (6.6): dizem que não foi possível abrir |
| F05 | Falha da coleção própria impede ver a do amigo | Resolvido a 2026-12-08 (6.6): a do amigo aparece sempre; só se perde «Também tens» |
| F06 | Falha ao carregar pedidos parece lista vazia | Resolvido a 2026-12-08 (6.6): erro com «Tenta novamente» |
| N01 | Rankings de jogos: respostas fora de ordem ao trocar separador ou paginar | Resolvido a 2026-12-11 (7.1): só o pedido mais recente muda a lista; trocar de separador cancela o anterior; uma página de cada vez, sem jogos repetidos; 204 (sem jogos no ranking) é lista vazia |
| D01 | Privacidade: falha inicial só na consola; resposta tardia pode sobrepor a escolha | Resolvido a 2026-12-11 (6.7): erro com «Tentar novamente»; uma escolha feita entretanto prevalece |
| D02 | Idioma selecionado pode divergir do idioma efetivo | Resolvido a 2026-12-11 (6.7): a escolha mostrada é sempre a que está em uso; uma falha volta à guardada e é dita |
| A01 | Regras da palavra-passe diferentes entre app e servidor; espaços tratados de forma diferente | Resolvido a 2026-12-05: a mesma regra nos dois; nunca se retiram espaços |
| A02 | Token guardado no telemóvel mesmo sem «Manter sessão iniciada» | Resolvido a 2026-12-05: nada fica no telemóvel; a sessão temporária renova em memória enquanto a app está aberta |
| A03 | Limite diário de reenvio só local | Resolvido a 2026-12-05: o limite é o do servidor (`too_many_requests`); a app mantém a espera de 60 s |
| A04 | O reenvio desaparecia numa segunda tentativa | Resolvido a 2026-12-05: aparece sempre que o email não está confirmado |
| A05 | Parâmetros das ligações descodificados várias vezes (emails com «+» falhavam) | Resolvido a 2026-12-05: uma só descodificação (`parseLinkParams`) |
| A06 | Falha de rede ao renovar no arranque terminava a sessão | Resolvido a 2026-12-05: a sessão persistente mantém-se e renova depois |
| A07 | Login social retirado do ecrã; documentos legais não abrem a partir do registo | Resolvido a 2026-12-11 (6.9); login social fora desta fase (decisão de 2026-12-11) |
| A08 | Logout do antigo menu sem limpar o token temporário | Resolvido no código (o único logout é `authService.logout`, que limpa tudo; reverificado) |
| ERR01 | Registo e aviso de email por confirmar comparavam frases em inglês da API | Resolvido a 2026-12-11 (6.9): a API envia códigos estáveis (`invalid_credentials`, `email_not_confirmed`, `email_taken`, `username_taken`, `invalid_username`, `invalid_email`, `password_rules`, `content_filter`, `invalid_token`, `legal_stale`) e a app decide por eles (`verify-auth-codes.cjs`) |
| LINT01 | Resolvido a 2026-12-24 (7.6): `eslint` e `eslint-config-expo` (SDK 58) em desenvolvimento e `eslint.config.js` (flat config); `npm run lint` termina sem erros. Corrigidos: variáveis e diretivas sem uso, imports duplicados e fora do topo, ternários usados como instruções, `reloads` não declarado num teste, `PixelRatio` exportado duas vezes na pré-visualização. Avisos que ficam, por decisão: compatibilidade com o React Compiler (COMP01), `exhaustive-deps` (24, efeitos que correm de propósito só quando muda um valor; mudar as dependências muda o comportamento: rever na etapa 8) e `import/no-named-as-default(-member)` (89, uso documentado de `i18n.t` e do `api` por omissão: preferência de estilo) | Resolvido |
| SC01 | Índice do catálogo em falta no snapshot | Resolvido no código; chega ao QA com o script de migração |
| PR01 | Leitura de partidas e diários sem verificar participação | Resolvido no código; chega ao QA com a publicação |
| UPD01, JRN01, S01–S03, M01–M03, S-CANCEL01, COMP-ZERO01, DT-DESC01, RESULT01, P01 | Corrigidos entre 6 e 19 de outubro de 2026 (detalhes no histórico do Git) | Resolvidos; S01, S02 e RESULT01 por validar no iPhone |
| PHOTO-ORF01 | Ficheiros de fotografias órfãos de verificadores antigos | Em quarentena (QUAR01) |
| ROT-DATA01 | Dados de teste do antigo `--verify` (`SqlHttpChecks`) nas contas do roteiro: pontuações-limite (−2 147 483 648 e 2 147 483 647) e partidas de verificação no autor e no participante. As regras de pontuação ficam; os dados atuais não se alteram agora. O `--verify` foi retirado e os verificadores usam só pessoas descartáveis | Corrigir na preparação final do roteiro (etapa 8) |
