# Revisão de clareza e utilização — 2026-10-22

Primeira etapa: análise, documentação e maquetas. **Nada foi implementado.** Não foram alterados código funcional, regras, cálculos, permissões, dados nem esquema.

- **Maqueta:** [mockups/app/revisao-clareza/proposta.html](mockups/app/revisao-clareza/proposta.html).
- **Capturas:** antes em `antes/`, propostas em `depois/`.
- **Folhas de comparação:** `comparacao-*.png`.
- **Cenários de captura:** `tools/visual-preview/scenarios/revisao-clareza.json` e `revisao-clareza-registo.json`. Só fazem pedidos GET.

## 0. Estado de partida e método

**Repositórios:**

- App e API em `integracao/2026-10`, sem alterações por guardar e sem stash.
- Últimos commits:
  - app `e470ace` — rankings Amigos e Mundial em DeviceTests;
  - API `b875207` — âmbito mundial.
- Trabalho recente de outro agente: cartão de partilha, rankings Amigos e Mundial. Está incluído nesta revisão.

**Servidores:**

- O SQL de testes já estava ativo.
- A API DeviceTests (5099) e o Metro (8082) foram iniciados com os scripts do projeto, no IP 192.168.1.116.
- No iPhone é preciso voltar a iniciar sessão.

**Método:**

- **Capturas:** 77 capturas novas da versão atual (22 out.), conta «autor», com a pré-visualização WebKit, a 402 × 874 pt, com texto normal e a 135 %.
- **Capturas anteriores:** reutilizadas as dos rankings mundiais (19 out., contas descartáveis), para estados que a conta autor não tem.
- **Código:** leitura dos ecrãs, hooks e textos (PT) dos percursos.

**Limites:**

- **Não verificado no dispositivo:** teclado nativo, VoiceOver, toasts, folhas e seletores nativos, gestos, desempenho e Dynamic Type real. A pré-visualização imita o layout, mas não substitui o iPhone.
- **Não observado com pessoas:** tudo o que se diz abaixo sobre compreensão é avaliação heurística, não um resultado de testes com utilizadores. Os pontos que só pessoas podem confirmar estão marcados como **hipótese**.
- **Dados de teste:** muitas partidas antigas e nomes técnicos (por exemplo «Campanha fictícia SQL» repetida 11 vezes). Isto aumenta artificialmente a densidade em algumas listas. Não o contei como problema de interface.
- **Estados não capturados:** os estados abaixo não estão no antes e não os apresento como verificados:
  - toast de erro do registo (o substituto da pré-visualização não o mostra);
  - email por confirmar no início de sessão;
  - suspensão;
  - nova palavra-passe com ligação válida (sem ligação, o ecrã redireciona para a recuperação);
  - convite por responder;
  - sessão a decorrer (a conta autor não tem nenhuma ativa hoje).

## 1. Diagnóstico global, por prioridade

A app não precisa de um redesenho geral. O kit visual é coerente, os formulários longos têm boas proteções e as escolhas de privacidade explicam o alcance. O cansaço que descreves vem de **quatro padrões que se repetem entre ecrãs**, não de espaçamentos isolados.

### A. Ações concorrentes: falta dizer qual é «a próxima»

Hoje, vários ecrãs dão o mesmo peso a três ou quatro ações. A ação que falta à pessoa não está mais destacada do que as opcionais.

- **Detalhe da partida** (`d04`). Por baixo do cabeçalho há:
  - um bloco roxo com o resultado;
  - um cartão «Confirmar», sobre rankings;
  - o botão cheio «Partilhar»;
  - só depois, o cartão amarelo «A tua avaliação», com outro botão cheio, «Avaliar».

  A única coisa pendente (avaliar) é o **quarto** elemento. O primeiro botão cheio é opcional (partilhar).
- **Página do jogo** (`c03`–`c05`):
  - o cartão «1–4 jogadores» ocupa uma linha inteira, entre as avaliações e as ações;
  - «Registar partida», «Tenho» e «Combinar sessão» aparecem a meio do primeiro ecrã;
  - há 13 secções empilhadas.
- **Início:** «Registar partida», como botão cheio, repete o «Novo» da barra. A proposta do «Início mais leve», ainda por aprovar, já trata isto.
- **Biblioteca** (`b05`): oito controlos e uma sugestão antes do primeiro jogo. Cada cartão tem um botão «Jogar novamente», ou seja, quatro botões iguais no ecrã.

**Consequência:** quem abre a partida para avaliar tem de procurar onde avaliar. Quem abre a página do jogo não vê de imediato o que pode fazer.

**Evidência:** capturas. A ordem dos blocos está em `src/features/games/matches/screens/MatchDetailScreen.tsx`.

### B. O mesmo nome para coisas diferentes, e nomes diferentes para a mesma coisa

Este é o ponto que mais contribui para «não perceber o que cada área faz».

| Termo | Onde | Problema |
| --- | --- | --- |
| **Sessão** | «Terminar sessão» (Definições = sair da conta, `settings.json:13`); «Terminar sessão» (encerrar uma sessão de jogo, `matches.json:277`); «Manter sessão iniciada» (login) | A mesma expressão serve para sair da conta e para fechar uma sessão de jogo. Numa app em que «sessão» é uma funcionalidade central, é um risco real de confusão. |
| **Rankings** | Descobrir › «Rankings» = jogos mais bem avaliados; página do jogo › «Rankings» = rankings de jogadores (Amigos/Mundial) | O mesmo nome para duas funcionalidades sem relação. |
| **Confirmar** | Cartão «Confirmar» no detalhe da partida (rankings); «Podes ajustar até confirmar» no diário, onde o botão diz «Guardar» (`matches.json:672`); «Confirmar que joguei» (rankings) | Três sentidos. A revisão R1 tinha retirado «por confirmar» por não existir confirmação; os rankings acrescentaram uma confirmação real com outro sentido. |
| **Jogos / Jogar / Jogar novamente** | Separadores «Jogos» e «Jogar»; botão «Jogar novamente» em cada cartão, que abre o **registo** de partida (`library.json:99`) | «Jogar» contém Sessões, Campanhas e Partidas. Os nomes não dizem o que lá está. «Jogar novamente» descreve uma ação que a app não faz. **Hipótese** quanto à barra (já levantada a 17 out.); certeza quanto a «Jogar novamente». |
| **Já joguei / Já jogado** | Chip «Já joguei 4»; selo «JÁ JOGADO» | O mesmo estado com duas formas. |
| **Resultado não definido** | Cartão de partilha de uma partida antiga (`share/model.ts:17` converte tudo o que não é Win/Loss/Draw em `Undefined`) | Contradiz a decisão R1: «Não definido» é uma escolha definitiva, não um registo antigo. O detalhe da mesma partida diz «Vencedor registado: Teste-participante · registo antigo». |
| **Partida / Detalhes da partida / Diário da partida** | Títulos | O diário serve para avaliar, mas chama-se «Diário». O botão que lá leva diz «Avaliar». |

### C. Texto explicativo no lugar errado ou repetido

- **Diário:** cinco frases à volta da avaliação.
  - «OBRIGATÓRIA»;
  - «Podes ajustar até confirmar…»;
  - «Só a tua experiência; cada pessoa avalia a sua.»;
  - «Os participantes desta partida veem a tua avaliação.»;
  - no registo, «Ao guardares a partida…».

  A regra importante (fica fechada) é útil, mas aparece antes de a pessoa escolher, e não junto do botão que a torna definitiva.
- **Rankings:** «Estas confirmações são só para os rankings. Não alteram avaliações fechadas nem estatísticas existentes.» aparece no detalhe da partida, na visibilidade (onde não há confirmações) e na confirmação. «Totais declarados pelos utilizadores. Não medem habilidade.» aparece em cada lista.
- **Definições › Privacidade das estatísticas:** seis parágrafos sempre abertos. O conteúdo é necessário (explica o alcance antes de ligar). O problema é que ocupa o ecrã mesmo para quem não vai mexer.
- **Boas-vindas:** «Ao criares uma conta, concordas com os seguintes documentos» é um consentimento implícito, repetido por um consentimento explícito no registo.

### D. Erros, sucesso e becos sem saída

- **Registo:**
  - a validação usa toasts, que desaparecem sozinhos, e mostra **um erro de cada vez** (`useRegister.ts:66`…);
  - nenhum campo fica assinalado;
  - com três problemas, a pessoa precisa de três tentativas.

  No dispositivo, falta confirmar se o VoiceOver anuncia os toasts.
- **Registo concluído:** um toast «Verifica o teu email» e regresso imediato a Entrar (`useRegister.ts:159`). Quem não leu o toast tenta entrar e recebe «Confirma o teu email». O mesmo acontece na recuperação de palavra-passe (`useForgotPassword.ts:81`).
- **Termos no registo:** «Termos de Serviço» e «Política de Privacidade» estão sublinhados como ligações, mas tocar neles só liga o interruptor. O texto está marcado `accessible={false}` (`signup/index.tsx:212`), por isso não há forma de abrir os documentos a partir do registo. Só se abrem nas boas-vindas. **Verificado no código.**
- **Publicar sem avaliação** (`e03`): só «Avalia a partida antes de publicar.», sem botão.
- **Sessões:** abre em «Ativas 0» com 13 agendadas e mostra «Sem sessões ativas» (`f01`). O separador é memorizado por conta (`SessionsListScreen.tsx:43`), por isso no iPhone pode abrir noutro, mas a predefinição pode mostrar uma lista vazia quando há conteúdo.
- **Botões inativos sem motivo:** o diário mostra «Guardar» acinzentado sem dizer porquê. Criar sessão já faz bem: mostra «Seleciona pelo menos um amigo» por cima do botão.
- **Entrar:**
  - com o email escrito, «Voltar» passa a «Cancelar» e pede confirmação para descartar (`useSignIn.ts:32`). Num formulário de login, perder o que se escreveu não custa nada; a confirmação é atrito;
  - «Manter sessão iniciada» não diz o efeito. No código: sem ela, fechar a app termina a sessão (`tokenService.ts`, sessão temporária em memória).

### E. Consistência e legibilidade (menor impacto, mas visível)

- **Datas fora do formato da app:**
  - rankings: «01/01/2026 — 19/10/2026», «16/10/2026, 17:43» e «Europe/Lisbon» como texto;
  - cartão: «17/10/2026».

  A uniformização 5.3 tinha resolvido isto noutros ecrãs.
- **«DeviceTests» em textos para quem usa a app:** `friendRankings.json:4` e `shareCard.loadError` («Confirma a ligação a DeviceTests…»). É aceitável enquanto os rankings são só de testes, mas tem de mudar antes de qualquer publicação.
- **Definições:** «Terminar sessão» (sair) está a vermelho, ao lado de «Eliminar conta», como se fosse destrutivo.
- **Autenticação:**
  - os placeholders repetem o rótulo em todos os campos;
  - os títulos são slogans («A tua próxima jogada.», «Entra para a mesa.»), e a tarefa aparece só no subtítulo;
  - «na MeepleBoard» (feminino) e «do MeepleBoard» (masculino) aparecem na mesma área.
- **Texto ampliado:** o cabeçalho da autenticação ocupa cerca de um terço do ecrã no registo a 135 %. O layout atual já esconde a decoração com o teclado aberto; não é verificável aqui.
- **Toques:** os interruptores nativos aparecem como 51 × 31 na medição. Provavelmente são aceitáveis, mas é preciso confirmar no iPhone.

## 2. O que funciona e deve ficar

- **Registo de partida em 5 passos:**
  - indicador de passos;
  - rodapé fixo Anterior/Continuar;
  - «Mudar» no jogo;
  - «Indica a duração ou escolhe «Não sei»» junto do campo (`09-sem-resposta`);
  - «Rever» com «Corrigir».

  É o melhor exemplo da app de informação no momento certo. Serve de modelo para o registo de conta.
- **Privacidade:**
  - «Só tu vês» / «Participantes veem» no diário;
  - a visibilidade dos rankings explica o alcance de «Público» **antes** de «Guardar como Público»;
  - o cartão diz o que não inclui.

  Isto deve ficar, e também o texto completo da privacidade das estatísticas, só reorganizado.
- **Proteções:** alterações por guardar, ações destrutivas agrupadas em «Gerir campanha», criar sessão com o motivo do botão inativo.
- **Separação entre avaliações BGG e MeepleBoard.** Zero é uma avaliação válida.
- **Mostrar/ocultar palavra-passe, preenchimento automático** (`textContentType` `username`, `newPassword` e `emailAddress`), rótulos persistentes, teclado de email e «Esqueceste-te da palavra-passe?» junto do campo.
- **Perfil e Amigos:** estrutura clara («O teu ano», Amigos, Conta). Nesta etapa, só os ajustes de nomes.
- **Estatísticas:** a navegação Resumo/Companhia/Explorar/Ano e o cartão do ano funcionam. Não proponho mudanças além das que já precisam de autorização própria.

## 3. Proposta de organização, nomes e apresentação

A identidade (cores, tipografia, cartões, lilás do cabeçalho, logótipo) mantém-se. As mudanças são de **ordem, peso e palavras**.

### 3.1 Princípios (orientações, não regras rígidas)

1. **Uma ação principal por ecrã: a que falta à pessoa agora.** Se nada falta, nenhum botão cheio. As ações opcionais ficam em linhas com nome e consequência, não em botões cheios.
2. **Estado antes de explicação.** Uma linha com o valor atual («Desligado», «Por confirmar», «0», «30 min») diz mais do que um parágrafo. A explicação longa fica no ecrã de decisão, e não em cada lista.
3. **A regra junto do gesto que a ativa.** «Fica fechada depois de guardares» junto de «Guardar avaliação», não antes da escolha.
4. **Erros no campo, todos de uma vez, e um resumo junto do botão.** Sucesso num ecrã de estado quando há um passo seguinte fora da app (email). Toast só para confirmações sem passo seguinte.
5. **Um nome por conceito, e nunca o mesmo nome para dois conceitos.** Glossário abaixo.
6. **Nada sem saída.** Um estado vazio ou bloqueado diz o que fazer e tem o botão para isso.

### 3.2 Glossário proposto

| Hoje | Proposta | Tipo |
| --- | --- | --- |
| «Terminar sessão» (sair da conta) | **«Sair da conta»**, neutro, não vermelho | Texto |
| «Terminar sessão» (sessão de jogo) | Mantém-se: só existe com este sentido | — |
| «Manter sessão iniciada» | Mantém-se, com a consequência: «Se desligares, voltas a entrar sempre que abrires a app.» | Texto |
| «Rankings» (Descobrir) | **«Jogos mais bem avaliados»** | Texto |
| «Rankings» (página do jogo) / título «Rankings» | **«Rankings de jogadores»** | Texto |
| Cartão «Confirmar» no detalhe | Linha «Rankings de jogadores · Por confirmar» em «Mais com esta partida» | Organização |
| «Podes ajustar até confirmar…» | «Depois de guardares, esta avaliação fica fechada.», junto do botão | Texto |
| Botão «Guardar» do diário | «Guardar avaliação» | Texto |
| Título «Diário da partida» quando se vem de «Avaliar» | «Avaliar partida» (sem avaliação); «Diário da partida» (já avaliada) | Texto, condicional ao estado já existente |
| «Jogar novamente» (cartão) | «Registar partida», só no menu ⋯ e na página do jogo (ver D5) | Decisão |
| «JÁ JOGADO» | «Já joguei», igual ao chip | Texto |
| Cartão: «Resultado não definido» em partidas antigas | Opção «Resultado» indisponível, «Sem resultado explícito», como já acontece com a duração. «Resultado não definido» só para `Undefined` explícito | **Decisão D6:** a API hoje não distingue os dois casos |
| Títulos da autenticação («A tua próxima jogada.», «Entra para a mesa.») | «Entrar», «Criar conta», «Recuperar palavra-passe» | Texto |
| «Bem-vindo à comunidade MeepleBoard» / «na MeepleBoard» | «Bem-vindo ao MeepleBoard», no masculino em toda a app (a confirmar contigo) | Texto |
| Barra: «Jogar» | **Hipótese, sem alteração proposta agora.** Opções: manter; «Mesa»; «Sessões». Testar com 3–5 pessoas antes de mexer na navegação principal (D7) | Decisão |

### 3.3 Apresentação

- **Cabeçalhos de detalhe:** capa pequena à esquerda, título e uma linha de metadados. É o formato que o detalhe da partida já usa; a página do jogo passa a usá-lo.
- **Secções de «índice»:** linhas «nome + resumo + valor + ›» para áreas com subpágina (Partidas, Campanhas, Rankings de jogadores, Duração, Experiências, Amigos). O valor fica sempre à vista, por isso nada fica escondido num menu.
- **Bloco «próximo passo»:** amarelo quando falta algo; lilás e neutro quando está feito. Reutiliza `pendSoft` e `band`, que já existem.
- **Autenticação:** cabeçalho lilás mais baixo. A 135 %, o logótipo e a decoração saem (a mesma regra que já existe com o teclado aberto).

## 4. Três percursos prioritários

| # | Percurso | Porquê este | Benefício esperado |
| --- | --- | --- | --- |
| 1 | **Entrar e criar conta** (boas-vindas, registo, confirmação de email, entrar, recuperar) | É o primeiro contacto e é obrigatório para a loja. Tem os defeitos mais concretos e verificados: ligações legais que não abrem; erros um a um em toasts; sucesso sem passo seguinte; consentimento duplicado | Menos tentativas falhadas no registo; a pessoa sabe que tem de confirmar o email; os termos ficam legíveis antes de os aceitar |
| 2 | **Depois da partida** (detalhe, avaliar, partilhar, publicar, confirmar para rankings) | É o percurso mais frequente. Concentra o problema A (quatro ações iguais), o problema B («Confirmar», «Diário», «Resultado não definido») e um beco sem saída. Os rankings acabaram de acrescentar mais um bloco | A ação em falta (avaliar) fica no topo; as opcionais ficam com o nome e o estado; nenhum ecrã sem saída |
| 3 | **Os meus jogos e a página de um jogo** | A página do jogo é o ponto de entrada de quase todas as funcionalidades (registar, sessões, campanhas, rankings, duração, experiências, amigos) e a mais longa da app. A Biblioteca é o separador onde mais controlos competem | Os jogos aparecem no primeiro ecrã; cada área do jogo fica numa linha com estado; «Rankings» deixa de ser ambíguo |

**Ficaram de fora desta ronda** (quick wins listados na secção 7):

- **Sessões e campanhas:** a predefinição vazia é pontual.
- **Definições:** precisa de reorganizar a privacidade.
- **Estatísticas:** têm decisões próprias pendentes.
- **Início:** já tem proposta.

## 5. Propostas visuais (antes/depois)

Comparações em [mockups/app/revisao-clareza/](mockups/app/revisao-clareza/). Os dados são os mesmos nos dois lados. Em cada folha, «topo» e «continuação» são o mesmo ecrã depois de fazer scroll.

| Percurso | Topo e continuação | Erros e estados |
| --- | --- | --- |
| 1 Entrada | `comparacao-1-criar-conta.png` | `comparacao-1-criar-conta-erros.png`; `comparacao-1-estados.png`: a escrever, conta criada, email inválido, email por confirmar, recuperação enviada |
| 2 Partida | `comparacao-2-partida.png` | `comparacao-2-avaliar-publicar-cartao.png`: diário, publicar sem avaliação, cartão |
| 3 Jogo | `comparacao-3-pagina-do-jogo.png` (topo, continuação e fim) | `comparacao-3-biblioteca.png` (inclui o menu ⋯ atual) |
| D9 | `comparacao-4-sessoes.png` | — |

**Texto ampliado:** `depois/1-10-…`, `2-08-…` e `3-06-…`. Os ecrãs individuais estão em `depois/` e as capturas atuais em `antes/`.

**Como foram feitas:**

- **Topo e continuação:** saem do **mesmo** ecrã. É o mesmo HTML, com um deslocamento vertical.
- **Texto ampliado:** usa a mesma composição a 135 %.
- **Dados:**
  - Entrada: ana, ana@exemplo.pt, «abc», os mesmos do antes;
  - Partida: a partida de 17 out. da conta autor (9–12, registo antigo, Teste-participante 7/10);
  - Jogo: biblioteca e «Meeple Teste Competitivo» da conta autor.
- **Avaliação de 6,5:** no estado «já avaliada», o 6,5 é um valor de exemplo; a conta ainda não avaliou essa partida.

**Limites da maqueta:**

- Os ícones da barra são marcadores.
- O cartão de partilha é uma aproximação. A composição aprovada do cartão não muda; só a opção «Resultado» e a data.

## 6A. Decisões tomadas a 2026-10-22 e o que a proposta passa a ser

O diagnóstico e os três percursos foram aceites. A composição visual continua por aprovar depois de veres as comparações. **Nada foi implementado.**

### D1 e D2 — erros no campo e estados persistentes (aprovadas)

**Erros:**

- Ao tocar «Criar conta», todos os erros aparecem junto do respetivo campo, mais um resumo («3 campos por corrigir») junto do botão.
- As mensagens são as atuais, colocadas junto do campo.

**Requisitos da palavra-passe** (verificado no código):

| Origem | Exige |
| --- | --- |
| App (`useRegister.ts`) | 8 caracteres, maiúscula, número, símbolo |
| Servidor (`MeepleBoard.CrossCutting/Security/IdentityConfig.cs`) | 8 caracteres, maiúscula, **minúscula**, número; não exige símbolo |

Uma palavra-passe sem minúsculas passa na app e é recusada pelo servidor. A lista proposta mostra os requisitos que de facto se aplicam: os da app mais a minúscula. **Não muda nenhuma regra:** só mostra uma que já existe.

**Estados persistentes:**

- Depois do registo, aparece o ecrã «Confirma o teu email», com «Entrar» e «Reenviar email». Os limites de reenvio são os atuais: 60 s e 3 por dia, no servidor.
- Depois da recuperação, a confirmação fica no próprio ecrã.

**Proteção contra revelar contas — estado real (verificado no código, `AuthService.cs`):**

| Pedido | Hoje |
| --- | --- |
| Entrar | **Protegido.** «Invalid credentials» tanto para uma conta inexistente como para uma palavra-passe errada; o aviso de email por confirmar só aparece depois de a palavra-passe estar certa. A proposta mantém isto. |
| Recuperar palavra-passe | **Revela.** Responde «User not found.», «Please confirm your email…» ou sucesso, e a app mostra toasts diferentes. |
| Reenviar confirmação | **Revela.** Responde «User not found.» ou «This email has already been confirmed.». |
| Criar conta | Responde «Email is already registered.». É habitual em registos. |

O ecrã proposto para a recuperação usa um texto neutro: «Se ana@exemplo.pt tiver uma conta confirmada, vais receber uma ligação…». Assim, **não acrescenta nenhuma revelação**. Mas a revelação que já existe nas respostas de erro mantém-se, até haver uma decisão própria:

- **S1 (aprovada a 2026-10-22; preparada em ramos à parte, `seguranca/s1-recuperacao-neutra` na API `e7fad2b` e na app `894de8f`, só locais; descrição em `MeepleBoardApi/docs/recuperacao-neutra-s1.md` nesse ramo):** a recuperação e o reenvio passam a responder da mesma forma, exista ou não a conta. Pode fazer-se na app, mostrando o estado neutro também para «não encontrado» e «por confirmar», ou na API. Recomendo na API, porque a app sozinha não impede quem chama o pedido diretamente.

Não altero isto sem autorização.

### D3 — sair de Entrar sem confirmação (aprovada)

- «Voltar» em Entrar deixa de pedir confirmação.
- Os avisos de alterações por guardar nos outros formulários ficam iguais: registo, recuperação, nova palavra-passe, registo de partida, diário, sessões e campanhas.

### D4 — página do jogo: resumos e destinos concretos

Todos os destinos já existem. Não há rotas novas.

| Área | Valor à vista na página | Toque leva a | Verificado |
| --- | --- | --- | --- |
| A tua experiência | partidas, vitórias, última, a tua avaliação média, «Diário ›», «13 por avaliar · Avaliar ›» | Diário da próxima partida por avaliar (`journalTarget`, como hoje); avaliações pendentes | `GameExperience.tsx` |
| Últimas partidas | as 2 mais recentes, com resultado e estado da avaliação | detalhe da partida | igual |
| «Ver as 166 partidas» | contagem | Jogar › Partidas (`/statistics/matches`) com o filtro `gameId` do jogo. Hoje abre a lista dentro da página | a rota aceita `gameId` (`StatisticsMatchesScreen.tsx:21`); precisa do período (histórico limitado a 10 anos, H-LIST01) |
| Companhia neste jogo | «Desde a tua 1.ª partida até hoje» | Estatísticas › Companhia com o jogo, como hoje | `GameDetailsScreen.tsx:159` |
| Campanhas | número de ativas, as 2 primeiras, «+ Nova» | cada campanha; «Ver as 11 campanhas» **abre no próprio ecrã**, com o mesmo botão de expandir que existe hoje; «+ Nova» cria com o jogo preenchido | `GameExperience.tsx:70-82`, `GameDetailsScreen.tsx:202` |
| Rankings de jogadores | estado (Desligado / Amigos / Público) | `/games/friend-rankings`, como hoje | `GameDetailsScreen.tsx:205` |
| Duração das partidas | «A tua média: 30 min (1 partida) · Comunidade: ainda sem dados» | `/games/durations/[id]`, que já tem a tua média e a da comunidade, Multijogador/Solo e o detalhe por número de jogadores (captura `antes/c07-jogo-duracoes.png`) | `GameDurationsScreen.tsx` |
| Experiências da comunidade | número e a frase de estado vazio | `/games/experiences/[id]` (lista existente) | rota existente |
| Amigos que têm o jogo | lista, ou a frase atual quando não há nenhum | perfil do amigo, como hoje. Fica no próprio ecrã porque não há outra lista | `GameDetailsScreen.tsx:211` |
| «Como se calcula», BGG, expansões, Sobre/Como jogar/Recursos | iguais | iguais | — |

A única mudança de destino é «Ver as N partidas», que passa de lista dentro da página para o histórico filtrado. O resto é ordem e resumo.

### D5 — sem botões de registo nos cartões da Biblioteca (decidida a 2026-10-22)

O espaço do botão em cada cartão (`CollectionGridCard.tsx:37-41`) tem três textos. A decisão aplica-se a cada um de forma diferente:

| Texto no cartão | Decisão |
| --- | --- |
| «Jogar novamente» (jogo já jogado) | **Sai.** Registar continua em ⋯ › «Registar partida» e na página do jogo, onde é a ação principal |
| «Registar primeira partida» (jogo nunca jogado) | **Sai.** Continua em ⋯ › «Registar primeira partida» e na página do jogo |
| «Adicionar à coleção» (jogo em Quero) | **Fica como está.** Não é um registo de partida; mudá-lo exige uma decisão própria |

**Pesquisa (Descobrir jogos):** o botão direto «+ Adicionar à biblioteca» em cada resultado **mantém-se como ação principal**. Ali, a tarefa é acrescentar o jogo. Nos cartões da Biblioteca, o jogo já lá está e a ação habitual é abri-lo. Os dois contextos não se misturam.

Na maqueta, a Biblioteca da conta autor tem 0 jogos em Quero. Por isso nenhum cartão mostra «Adicionar à coleção», e o botão continua a existir onde se aplica.

### D6 — «Não definido» vs registo antigo, só com evidência nos dados

**O que os dados dizem:**

- `Match.Result = "Undefined"` é a escolha explícita «Não definido».
- `Match.Result = null` é o registo antigo sem resultado explícito.
- A API já expõe esta diferença no detalhe da partida: `MatchDto.ResultSource` = `Explicit` ou `Legacy`, derivado só de `Result` (`MatchDto.cs:38`).
- **Nada usa a data.**

**O problema:** o contrato do cartão (`MatchShareCardDto`) junta os dois casos. `Outcome` passa a `Undefined` sempre que `Result == null` (`MatchService.cs`, construção do cartão), e por isso a app não consegue distinguir.

**Conclusão: não é preciso alterar o contrato.** O cartão abre-se a partir do detalhe da partida, que já carregou o `MatchDto` com `ResultSource`. O mesmo participante pode ler os dois (as mesmas permissões). A app pode passar ou reler essa informação: com `Legacy`, a opção «Resultado» fica indisponível, com «Registo antigo sem resultado explícito»; com `Explicit` + `Undefined`, mantém «Resultado não definido».

Resultados, estatísticas e o conteúdo do cartão nas restantes situações ficam iguais.

Alterar o contrato só se justificaria se o cartão tivesse de abrir sem passar pelo detalhe (por exemplo, por uma ligação direta). Hoje não é o caso, por isso **não proponho alterar o contrato**.

### D7 — «Jogar» mantém-se nesta ronda

### D8 — aceitação dos Termos e Regras, informação de privacidade (aprovada no princípio; impacto antes de implementar)

**Decisão (2026-10-22):**

- as Regras da Comunidade entram na aceitação, junto dos Termos;
- a aceitação fica registada no servidor, com a versão de cada documento e a data;
- **a privacidade não é agrupada** na mesma aceitação.

**Hoje** (verificado):

1. **Boas-vindas:** «Ao criares uma conta, concordas com os seguintes documentos:», com as ligações Termos, Privacidade e Regras.
2. **Criar conta:** um interruptor obrigatório com «Aceito os Termos de Serviço e a Política de Privacidade.».
   - As ligações não abrem (`signup/index.tsx:212`).
   - As Regras não estão incluídas.
   - Termos e privacidade aparecem juntos, como um único consentimento.
3. **Servidor:** o `RegisterDto` não recebe nenhuma aceitação, e nada fica registado. O login externo (`ExternalLoginAsync`) e a criação de contas pelo administrador (`UserController`) também criam contas sem aceitação.

**Proposta para o ecrã de registo** (a maqueta é atualizada quando a composição for aprovada):

- **Caixa obrigatória:** «Li e aceito os [Termos de Serviço] e as [Regras da Comunidade].» Cada documento abre a sua página. A caixa tem o próprio rótulo acessível.
- **Linha informativa, sem caixa:** «Para saberes que dados tratamos e porquê, lê a [Política de Privacidade].»
  - **Não é um consentimento.** Regista-se apenas a versão que foi mostrada (informação prestada).
  - Os consentimentos específicos que já existem continuam separados e opcionais, com a explicação do alcance antes de confirmar: duração da comunidade, ranking público e privacidade da coleção.
- **Boas-vindas:** mantêm as três ligações, sem a frase de consentimento implícito.

**Impacto técnico (estimativa; nada implementado):**

| Área | Alteração | Notas |
| --- | --- | --- |
| Esquema | Tabela nova `LegalAcceptances`: `Id`, `UserId` (FK), `Document` (`terms`, `guidelines`, `privacy-notice`), `Version`, `RecordedAt` (UTC), `Source` (`register`, `update`) | Só acrescenta registos: guarda o histórico quando os documentos mudam. O ranking público já tem um precedente (`PublicConsentVersion` / `PublicConsentAt`). Uma migração, com o script SQL idempotente para QA/produção como nas anteriores |
| Versões atuais | Configuração única na API (por exemplo, `terms: 2026-11-v1`) e `GET /legal/current` anónimo, com as versões e os endereços | As páginas públicas têm de mostrar a versão e a data. Depende das páginas públicas, ainda pendentes (`lancamento-lojas.md`) |
| Registo | O `RegisterDto` passa a enviar as versões aceites e a versão da privacidade mostrada. O servidor recusa versões diferentes das atuais, com um código estável (`legal_version_outdated`). Utilizador e registos são gravados na mesma transação | Sem aceitação, não há conta, como hoje (agora também no servidor) |
| Outras criações de conta | Login externo e criação pelo administrador: a conta fica com a aceitação **pendente** e passa pelo mesmo ecrã na primeira entrada | Nunca se regista uma aceitação que a pessoa não fez |
| App | O registo envia as versões. Novo ecrã «Termos atualizados», mostrado quando a aceitação está em falta ou desatualizada | Respostas da API com códigos estáveis, não com frases |
| Eliminação de conta | Os registos de aceitação ficam ligados ao identificador anonimizado (sem email nem nome), como prova, durante o prazo a definir na política de privacidade | **Decisão de retenção:** tua e do texto legal |
| DeviceTests e verificadores | As contas fictícias e as descartáveis criadas pelos fixtures passam a receber aceitação nos fixtures. Os verificadores de registo enviam versões | **Não se escreve nada nas contas do roteiro sem autorização** (ver «Contas existentes») |
| Testes | Isolados: registo com e sem versões, versão desatualizada, transação, pendência no login externo, ecrã de atualização. SQL: migração e registos | — |

**Esforço estimado:** API cerca de 1 dia; app cerca de 1 dia; fixtures, verificadores e script SQL cerca de 0,5–1 dia. Fora disto ficam as páginas públicas com versões.

**Contas existentes** (sem nenhum registo hoje). Nenhuma aceitação é inventada nem preenchida por migração. Opções:

1. **Recomendada: pedir na próxima entrada.**
   - Um ecrã bloqueante «Atualizámos os Termos e as Regras», com a mesma caixa e a linha de privacidade.
   - Quem não aceitar pode **Sair** ou **Eliminar conta**, e não usa a app até aceitar.
   - A API passa a exigir a aceitação em vigor em todos os pedidos autenticados, exceto ler a própria conta, aceitar, eliminar a conta e terminar sessão. Responde com o código `legal_acceptance_required`.
2. **Pedir sem bloquear** durante um período e bloquear depois. É mais suave, mas durante esse período há contas sem aceitação registada.
3. **Não pedir às contas existentes.** Não recomendo: a decisão foi registar a aceitação.

**No DeviceTests:** as quatro contas do roteiro e as outras contas fictícias passam a ver o ecrã no iPhone. Aceitar no iPhone é uma escrita nessas contas, por isso precisa da tua autorização no momento, tal como os fixtures que as atualizem.

**Antes de implementar, preciso que decidas:**

- a opção para as contas existentes;
- a retenção dos registos depois da eliminação;
- quem define as versões e os textos finais dos três documentos.

### D9 — regra para abrir Sessões

Ao abrir Sessões vindo de outro ecrã (separador Jogar, Início, ligações), o separador escolhido é sempre, por esta ordem:

1. **A decorrer**, se houver alguma.
2. **Convites**, se houver algum por responder. São próximas sessões que pedem uma ação. É a ordem do Início já aprovada: sessão a decorrer, depois convite por responder.
3. **Agendadas**.
4. **Terminadas**, só quando não houver nenhuma das anteriores.

**Detalhes da regra:**

- **Escolha da pessoa:** a escolha mantém-se enquanto a pessoa está na lista, também ao voltar de um detalhe.
- **Memória do separador:** a predefinição deixa de ser o separador memorizado entre visitas.
- **Contagens:** a regra usa as contagens sem a pesquisa nem o filtro do jogo.
- **Pesquisa ou filtro memorizados:** se esconderem tudo, o estado vazio diz que há filtros ativos e oferece «Limpar».
- **Ligação explícita:** uma ligação que já indique um separador abre esse separador.

**Texto:** «Ativas» passa a «A decorrer», o termo do Início.

**Exemplo** (conta autor, hoje): 0 a decorrer, 0 convites e 13 agendadas → abre em «Agendadas» (`comparacao-4-sessoes.png`).

**Sessões «Agendadas» com datas já passadas (verificado a 2026-10-22, só leitura; nada foi alterado):**

- **Origem:** os nomes têm o instante de criação.
  - «Rule pending 1792218973956» = 2026-10-17 06:36 UTC;
  - «Rule pending 1792217250941» e «Amizade SQL 1792217250089» = 06:07 UTC.

  Foram criadas pelas versões antigas de `verify-session-required-friend.cjs` e `verify-session-invite-friends.cjs` com as contas do roteiro, com início marcado para 2 dias depois. Desde `e0cbf77` (2026-10-18), estes verificadores usam pessoas descartáveis. As sessões já existiam na fotografia do roteiro (2026-10-18 07:47 UTC), por isso não entraram na limpeza desse dia, que só cobriu 08:30–08:33.
- **Comportamento esperado:**
  - sem nenhum convidado aceite, uma sessão nunca passa a decorrer (`sessoes-encerramento-automatico.md`);
  - em produção, o `SessionCleanupJob` (Hangfire, de hora a hora) apaga-a quando passa o prazo (`EffectiveDeadline` = prazo de resposta ou hora marcada);
  - o anfitrião DeviceTests só corre o fecho automático (`DeviceSessionAutoClose`), não a limpeza, e por isso estas sessões ficam «Agendadas».

  É uma diferença do ambiente de testes, não um defeito da app. Em produção, uma sessão destas pode aparecer como «Agendada» até 1 hora depois da hora marcada.
- **Possível melhoria de texto** (por decidir; não altera regras): mostrar «Sem confirmações · será cancelada» numa agendada que já passou da hora.


### Também incluído na proposta

**Ligações de Termos e Privacidade no registo:** ver D8.

**Avaliar quando a publicação está indisponível:** o ecrã «Publicar» sem avaliação passa a «Avalia primeiro esta partida» com «Avaliar agora». Abre o diário da mesma partida e, depois de guardar, volta a Publicar. No detalhe, «Publicar na comunidade» mostra «Disponível depois de avaliares» e a ação principal é «Avaliar».

**Mensagens técnicas a retirar dos textos para quem usa a app** (verificado nos ficheiros de tradução e no código):

| Onde | Hoje | Proposta |
| --- | --- | --- |
| `friendRankings.json:4` (PT/EN) | «Rankings disponíveis apenas em DeviceTests.» | «Os rankings de jogadores ainda não estão disponíveis.» |
| `matches.json` `shareCard.loadError` (PT/EN) | «Cartão indisponível. Confirma a ligação a DeviceTests e o acesso à partida.» | «Não foi possível preparar o cartão. Verifica a ligação e tenta novamente.» |
| `library.json:51` (PT/EN) | «…não tem um ID válido.» | «Não é possível gerir este jogo agora. Tenta novamente mais tarde.» |
| Respostas de autenticação da API | Em português, a app mostra o texto do servidor tal como vem (`authService.ts`, `showServerText`). O `AuthService` escreve em inglês: «User not found.», «Email is already registered.», «Please wait 42 seconds…» e os erros do Identity («Passwords must have at least one lowercase…») | Recuperação e reenvio: **feito no ramo S1**, com os códigos estáveis `email_request_accepted` e `too_many_requests` e os textos da própria app. Falta o mesmo para o registo («Email is already registered.», erros do Identity) e para o aviso de email por confirmar no login, que ainda compara frases. Proponho códigos estáveis da API para esses casos, numa etapa à parte |

**Mantêm-se**, por serem créditos e avisos obrigatórios:

- «API XML do BoardGameGeek» (Sobre e créditos);
- os textos «https://» do formulário de recursos, que é só para administração.

## 6. Decisões necessárias (alteram comportamento ou navegação) — versão inicial; ver 6A para o estado atual

| # | Proposta | Muda | Recomendação |
| --- | --- | --- | --- |
| D1 | Registo: validar todos os campos ao tocar «Criar conta», mostrar os erros no campo e verificar os requisitos da palavra-passe enquanto se escreve | Comportamento da validação (as regras e as mensagens ficam iguais: mesma expressão regular, mesmos requisitos) | Sim |
| D2 | Ecrã «Confirma o teu email» depois do registo, e confirmação no próprio ecrã depois da recuperação, em vez de toast e redirecionamento | Navegação após sucesso. «Reenviar email» usa o pedido e os limites atuais (60 s, 3 por dia) | Sim |
| D3 | Entrar: não pedir confirmação para descartar ao sair do login; manter no registo, só a partir de 2 campos preenchidos | Comportamento do aviso de alterações por guardar | Sim no login; no registo, à tua escolha |
| D4 | Página do jogo: Campanhas (lista completa), Duração (detalhe) e Experiências passam a linhas com valor e subpágina | Navegação secundária. A lista de campanhas do jogo precisa de destino: o separador Campanhas com o filtro do jogo (a confirmar se o filtro existe) ou uma subpágina | Sim, depois de confirmares o destino das campanhas |
| D5 | Biblioteca: retirar o botão «Jogar novamente» de cada cartão; registar fica no ⋯ do cartão, na página do jogo e no Novo | Acesso a partir da grelha (passa de 1 para 2 toques) | Recomendo, mas é uma troca a decidir por ti |
| D6 | Cartão de partilha: distinguir «Não definido» de «sem resultado explícito» | **Verificado:** a API junta os dois casos em `Outcome = "Undefined"` (`MeepleBoard.Services/Implementations/MatchService.cs`, construção do `MatchShareCardDto`: `Result == null` → `Undefined`). Distinguir exige um valor novo no contrato de leitura do cartão (por exemplo `Unknown`). Sem regras nem cálculos novos | Sim, como alteração de contrato autorizada à parte. Até lá, o texto «Resultado não definido» engana nas partidas antigas |
| D7 | Nome do separador «Jogar» | Navegação principal | Não mexer sem testar com pessoas |
| D8 | Consentimento: a frase no registo inclui só Termos e Privacidade; as boas-vindas listam também as Regras da Comunidade | Requisito legal e de consentimento | Decisão tua e do texto legal; a maqueta mantém os dois documentos atuais |
| D9 | Sessões: abrir no primeiro separador com conteúdo quando o memorizado está vazio | Comportamento da lista | Sim |

Tudo o resto nas maquetas é texto, ordem ou peso visual, sem regras novas.

## 7. Outras correções pequenas (fora dos três percursos)

| Ponto | Tipo |
| --- | --- |
| «Sair da conta» em vez de «Terminar sessão», neutro (não vermelho) e afastado de «Eliminar conta» | Texto e apresentação |
| Datas dos rankings e do cartão com `src/ui/format.ts`; «Europe/Lisbon» substituído pelo nome do fuso ou omitido quando for o do dispositivo | Apresentação |
| Textos com «DeviceTests» (rankings, erro do cartão) | Obrigatório antes de publicar |
| Definições › Privacidade das estatísticas: resumo numa linha e o texto completo mostrado ao ligar, antes de confirmar. Mantém o alcance explicado antes da decisão | Decisão (muda o momento da explicação) |
| «Totais declarados… Não medem habilidade» e «Estas confirmações são só para os rankings…»: uma vez por ecrã, junto da decisão | Texto |
| Início: implementar a proposta já preparada (`mockups/app/inicio/`), que trata o duplicado «Registar partida» e o ano repetido | Por aprovar desde 17 out. |

## 8. Mapa de funcionalidades e acessos afetados

Cada capacidade existente, onde está hoje e onde fica na proposta. **Nenhuma é removida.**

| Capacidade | Hoje | Depois |
| --- | --- | --- |
| Entrar / Criar conta | Boas-vindas, Entrar ↔ Criar conta | Igual |
| Ler Termos, Privacidade e Regras | Só nas boas-vindas (no registo, as ligações não abrem) | Boas-vindas (as 3) **e** registo (Termos e Privacidade abrem) |
| Consentimento obrigatório | Interruptor no registo | Caixa de verificação no registo, com o mesmo texto e a mesma obrigatoriedade (D8 para as Regras) |
| Mostrar/ocultar palavra-passe | Ícone de olho | Botão «Mostrar»/«Ocultar» (texto), com o mesmo rótulo acessível |
| Requisitos da palavra-passe | Texto fixo | Lista verificada ao escrever (mesma regra) |
| Manter sessão iniciada | Interruptor | Igual, com a consequência dita |
| Reenviar confirmação | Entrar, depois de erro (60 s, 3 por dia) | Igual e também em «Confirma o teu email» (D2) |
| Recuperar palavra-passe | Ligação em Entrar | Igual; sucesso no ecrã (D2) |
| Avaliar partida | Botão no detalhe (4.º bloco); Início › Por fazer; Avaliações pendentes; página do jogo | Bloco «próximo passo» no topo do detalhe; restantes iguais |
| Nota pessoal, etiquetas e fotografias | Diário | Igual |
| Partilhar imagem (cartão) | Botão cheio no detalhe | Linha «Partilhar imagem» em «Mais com esta partida» |
| Publicar na comunidade | Detalhe/diário depois de avaliar | Igual; sem avaliação, «Avaliar agora» |
| Confirmar para rankings / contestar / corrigir | Cartão «Confirmar» no detalhe; «Rever partidas antigas» nos rankings | Linha «Rankings de jogadores · Por confirmar» no detalhe; rankings iguais |
| Experiências dos participantes, fotografias, duração, resumo, jogadores | Detalhe | Igual (continuação) |
| Ver jogo a partir da partida | «Ver jogo» | Igual |
| Registar partida | Novo; Início; página do jogo; «Jogar novamente» em cada cartão; ⋯ da biblioteca | Novo; Início; página do jogo; ⋯ da biblioteca (D5) |
| Estado na biblioteca (Tenho/Quero…) | Botão «Tenho ▾» na página do jogo; ⋯ | Igual |
| Combinar sessão sobre um jogo | Página do jogo | Igual |
| Como jogar / Recursos | Separadores na página do jogo | Igual |
| A tua experiência, partidas recentes, histórico | Página do jogo, secção aberta | Resumo no topo; «Partidas» numa linha com contagem → histórico (lista existente) |
| Companhia neste jogo | Linha na página do jogo | Igual (linha) |
| Campanhas do jogo / Nova campanha | Lista completa na página do jogo | Linha com contagem e «Nova campanha» (D4) |
| Rankings de jogadores (Amigos, Mundial, visibilidade, histórico) | Linha «Rankings» no fim da página do jogo | Linha «Rankings de jogadores · estado», mais acima |
| Duração (tua/comunidade, multijogador/solo, detalhes) | Secção aberta | Linha com valor → detalhe atual (D4) |
| Experiências da comunidade | Secção | Linha com contagem (D4) |
| Amigos que têm o jogo | Secção | Linha com contagem |
| Jogos mais bem avaliados | Descobrir › «Rankings» | Descobrir › «Jogos mais bem avaliados» |
| Pesquisa na biblioteca, estados, filtros, ordenação, vista | Todos visíveis em 4 linhas | Os mesmos, em 3 linhas; filtrar e ordenar continuam com comportamentos distintos na folha atual |
| Sugestão «Não jogas X há…» | Antes dos jogos, dispensável | Depois dos jogos, compacta |
| Sair da conta / Eliminar conta | Definições | Definições, com nomes distintos |

## 9. Por confirmar no iPhone ou com pessoas

- **iPhone:**
  - anúncio de erros com o VoiceOver (toasts hoje e erros no campo na proposta);
  - foco no primeiro erro;
  - teclado aberto no registo;
  - preenchimento automático de palavras-passe fortes do iOS com a lista de requisitos;
  - Dynamic Type real a 135 % e acima;
  - tamanho real dos interruptores;
  - regresso por gesto nos ecrãs D2.
- **Pessoas (3–5, tarefas curtas):**
  - «Cria uma conta e entra.»
  - «Avalia a última partida.»
  - «Vê como estás no ranking deste jogo.»
  - «Onde combinarias uma sessão?» Serve para o nome do separador Jogar (D7).

  Medir onde hesitam, não as preferências.
- **Hipóteses sem evidência suficiente:**
  - se «Jogar» é confuso na barra;
  - se as linhas-índice da página do jogo reduzem a descoberta de Duração e Experiências;
  - se o ícone de olho ou o texto «Mostrar» é preferível.
