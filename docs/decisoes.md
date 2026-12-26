# Decisões

Decisões aprovadas, por tema, com a data. Os documentos antigos de onde vêm estão no histórico do Git (removidos a 2026-12-04; recuperar com `git log --diff-filter=D -- docs/`). As regras resultantes estão em `MeepleBoardApi/docs/regras-de-negocio.md`.

## Direção visual (2026-12-04)

A **direção C evoluída «Peças em Jogo»** é a referência visual única; não haverá novas propostas completas. As direções anteriores (A, B, D, «Clube Meeple» da autenticação e do Início, direções das estatísticas, revisão de clareza como composição) ficam ultrapassadas como desenho; as decisões de comportamento que trouxeram mantêm-se.

- Protótipo navegável, claro e escuro, com a consolidação: https://claude.ai/artifact/HQQEkDX2JtXwmaz7izFTqm. Direção D: https://claude.ai/artifact/9PnP18Ghhha17a3K2HMrPn. A, B e C: https://claude.ai/artifact/28VTFVdnAqq5MSS9MfT89s.
- Fontes Bricolage Grotesque e Figtree. Cor de ação e de «tu»: tijolo `#C8461A`. No tema claro a app usa `#B53E16` e o azul de informação `#2A64C2` (em vez de `#2F6FD6`): os do protótipo ficam abaixo de 4,5:1 como texto sobre o fundo `#F3F3F0` (4,35 e 4,33). O escuro usa os valores do protótipo.
- Cores por pessoa (claro · escuro): Azul `#2F6FD6` · `#6FA3FF`, Verde `#24774F` · `#4CC68B`, Ameixa `#8A4FB0` · `#C79BF0`, Rosa `#B23A6E` · `#F08AB8`, Petróleo `#0F7286` · `#4FC3D6`, Oliva `#5F6E14` · `#B6C76A`. Escolha pelo ID, sem base de dados; num ecrã, se duas pessoas coincidirem, a segunda por ordem de ID passa à cor livre seguinte. Iniciais com contraste de pelo menos 4,8:1 (claro) e 7:1 (escuro). Com daltonismo há pares próximos, por isso a cor nunca é o único sinal. Tu tens sempre o tijolo, fora das seis. Com mais de seis pessoas num ecrã, a regra recomeça e as cores repetem-se de forma equilibrada (aprovado a 2026-12-05). Pesquisa e ordenação não mudam as cores; não há persistência na base de dados.

| # | Decisão |
| --- | --- |
| C1 | Padrão único de listas; todos os filtros mantêm-se |
| C2 | Escolher o que jogar pela coleção filtrada (jogadores, duração, modo, histórico) |
| C3 | Cor por pessoa determinística (acima) |
| C4 | Navegação atual; nomes avaliados mais tarde |
| C5 | Registo rápido; avaliação adiada vai para as avaliações pendentes; duração adiada preenche-se no detalhe, sem tarefa em «Por fazer» |
| C6 | Filtros rápidos: «Vamos ser», Cooperativo, Solo, Nunca jogado e duração quando existir |
| C7 | Escalões de duração: até 30, 60, 90, 120 e mais de 120 minutos, mais intervalo personalizado |
| C8 | «Quem ganha» calculado na API, com as regras de resultados e privacidade |
| C9 | Bricolage Grotesque e Figtree, com validação no iPhone e texto grande |
| C10 | Claro e escuro completos na primeira versão |
| C11 | «O que podemos jogar» no perfil do amigo: «Tens tu», «Tem a Carla», «Ambos têm»; filtros «Vamos ser» (2), duração e modo; «Já jogaram juntos»; liga a registar e combinar; usa os endpoints existentes |
| C12 | Versões dos documentos legais geridas pelo administrador |

Pendentes: P2 (encontros de campanha), P3 (retenção das aceitações). P1 resolvida a 2026-12-06: marca final aprovada (meeple sobre três casas nas cores das pessoas, tijolo #C8461A, «meepleboard» em Bricolage ExtraBold); arquivo em `~/Projects/MeepleBoard-backups/marca/2026-12-06/`.

**Regras que o novo registo tem de respeitar:** modos do catálogo; modo não oficial com justificação (fora dos rankings e da média MeepleBoard, dentro da média pessoal); solo com um participante e nunca em sessão; resultado sempre escolhido, nunca calculado pelos pontos; pontos opcionais e inteiros com sinal; jogadores amigos, participantes aceites da sessão ou membros da campanha; expansões passam a ser guardadas; duração medida, estimada ou «Não sei», com o estado novo «por indicar» distinto de «Não sei» e de «método não indicado»; avaliação 0–10 em meios pontos, fechada depois de guardar, adiável para as pendentes; só quem criou edita.

**P2, proposta:** o botão «Novo encontro» abre o registo já preenchido (jogo da campanha fixo, jogadores limitados aos membros), com o campo «Título do encontro», gravado num só pedido atómico. Hoje o encontro tem um ecrã próprio sem data, método de duração, pontos, expansões nem modo do catálogo, e grava em dois pedidos.

## Produto e linguagem

- **Princípios de apresentação** (2026-10-22, orientações): uma ação principal por ecrã, a que falta agora; estado antes de explicação; a regra junto do gesto que a ativa; erros no campo, todos de uma vez; um nome por conceito; nada sem saída.
- **Semântica** (2026-10-17): zero é uma avaliação válida; «por avaliar» (avaliação pessoal) é diferente de resultado em falta; «Não definido» é uma escolha definitiva e nunca é pendência; um registo antigo sem resultado explícito chama-se «Registo antigo com resultado incompleto» (R1).
- **Revisão de clareza** (2026-10-22): D1–D3 aprovadas; D4 destinos; D5 (sem botões de registo nos cartões da biblioteca; «Adicionar à coleção» fica); D6 sem mudar o contrato; D7 manter «Jogar»; D8 (Termos e Regras aceites juntos e registados com versão e data; privacidade informativa; contas existentes recebem o pedido na próxima entrada; versões pelo administrador); D9 (ordem dos separadores de Sessões).
- **Redesenho da app** (outubro de 2026): ＋ na barra com quatro ações; Amigos dentro de Perfil; Biblioteca e Descobrir no mesmo separador, com os rankings de jogos à parte; «Quero» ativo e «Já joguei» por decidir; ações de risco no fim, com confirmação.
- **Estatísticas** (2026-10-07/08): quatro áreas sempre à mão (Resumo, Companhia, Explorar, Ano); a partilha nunca inclui amigos e não há opção para os revelar; destaque «maior taxa» só com 5 resultados conhecidos; mínimo e máximo nunca são «melhor pontuação».
- **Cartão de partilha** (2026-10-19): uma imagem 9:16, só a minha pontuação, sem capa (direitos por confirmar), fundo MeepleBoard ou fotografia própria com aviso.

## Regras de negócio

- **Resultados explícitos** (2026-10-07): competitivo, solo e cooperativo com resultados escolhidos; registos antigos nunca reclassificados.
- **Sessões:** pelo menos um amigo na criação (2026-10-06); início sempre à hora marcada, aceitar não muda o início (2026-10-14); terminar e cancelar são ações diferentes (2026-10-17).
- **Eliminação de conta:** anonimizar, e as avaliações saem da média MeepleBoard (2026-10-16); D1–D9 da eliminação pela própria pessoa (2026-10-17): imediata, título neutro para textos da pessoa, partidas partilhadas preservadas, texto das denúncias apagado em 90 dias no máximo, pedido pela web com ligação de uso único, palavra-passe com recuperação, push quando disponível; sucessor obrigatório nas campanhas (2026-10-17).
- **Comunidade** (2026-10-18): bloqueio em tabela própria, sem aviso, sem expulsar ninguém; convite impossível de aceitar fica indisponível e volta ao desbloquear; registo fora de sessões só entre amigos (exceção: encontros de campanha); suspensão por administrador; filtro de termos inicial.
- **Rankings de jogadores** (2026-10-19): declarações individuais sem confirmação da mesa; contestações sem prazo nem arbitragem; Público só com consentimento explícito; posição mundial calculada antes dos bloqueios, aceitando que os saltos permitem alguma inferência.
- **Rankings na API normal** (2026-12-11): rankings de jogadores e cartão de partilha promovidos do DeviceTests (RK01), com as regras acima.
- **Conta e documentos legais** (2026-12-11): com os textos definitivos publicados, os documentos obrigatórios são aceites antes de criar a conta; sem login social nesta fase.
- **Duração da comunidade** (2026-10-16): contribuição desligada por omissão; só partidas em que todos contribuem; mínimos de 5 partidas e 3 pessoas.

## Técnica

- **AutoMapper 14** mantido com mitigação (2026-10-17). A 2026-12-26: substituição por mapeamentos manuais é prioridade antes da disponibilização pública; até lá, risco aceite só para QA.
- **Organização dos repositórios** (2026-10-17): convenções em `arquitetura.md` de cada repositório.
- **SQL de testes no Mac** (2026-10-06): SQL Server x86-64 em Docker por emulação, aceitando a falta de suporte oficial.
- **Verificadores** (2026-10-18): importar não executa; só pessoas descartáveis; nunca as contas do roteiro.
- **Documentação** (2026-12-04): um README por repositório, um plano, um inventário, sem pasta de arquivo; o histórico fica no Git.
- **Maquetas** (2026-12-04): ficam fora dos repositórios. As 207 imagens de `docs/mockups` e o protótipo C completo estão em `~/Projects/MeepleBoard-backups/maquetas/2026-12-04/` (ver `LEIA-ME.txt`). Continuam úteis até à etapa da área: `cartao-rankings/refinamento-v2` (com a licença CC0 em `FONTES.md`), `rankings-amigos`, `rankings-mundial` e `app/bgg`.
- **Verificadores PowerShell** (2026-12-04): mantidos; no Windows são a única verificação SQL das sessões.
- **Fotografias em quarentena** (2026-12-04): mantidas por agora.
