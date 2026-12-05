# Plano de trabalho

Plano único da app e da API, aprovado a 2026-12-04. Uma etapa de cada vez: cada uma termina com testes, validação no iPhone e aprovação antes da seguinte. O conteúdo detalhado de cada etapa está no inventário ([pendencias-funcionais.md](pendencias-funcionais.md)); as decisões em [decisoes.md](decisoes.md).

## Etapas

| Etapa | Conteúdo | Para fechar |
| --- | --- | --- |
| **1 · Limpeza e organização** ✔ | Ramos integrados e worktrees removidos; pasta-mãe limpa; capturas regeneráveis removidas; documentação consolidada; maquetas e protótipo C copiados para fora e retirados do repositório; quarentena de fotografias mantida; verificadores PowerShell mantidos para Windows | Fechada a 2026-12-04 |
| **2 · Expo SDK 58** ✔ | Expo 58.1.1, React Native 0.88.1, React 19.3.0 (`7138efd`); Expo Doctor 20/20, 437 testes, exportações iOS e Android; validado no iPhone; integrado em `integracao/2026-10`. O build nativo (BUILD01) fica para a etapa 8 | Fechada a 2026-12-04 |
| **3 · Segurança** | SEG01–SEG12, PR02, A01–A08 | Testes HTTP isolados, verificadores, revisão |
| **4 · Fundações do design** | Tokens claro e escuro (C10); cores por pessoa (C3); tipografia (C9); ícones; kit da direção C; temas antigos absorvidos em `src/ui`; `userInterfaceStyle` automático só com o escuro completo; arte final da marca (P1) e nome «MeepleBoard» | iPhone claro e escuro, texto a 135 %, contraste |
| **5 · Registo e expansões** | Avaliação e duração adiáveis (C5); expansões por partida (EXP01); registo rápido e completo no novo design; encontros de campanha (P2); D6 | Testes de regras (modos, empates, partilhada, sessão, campanha), iPhone |
| **6 · Design e funcionalidades por área** | Jogos (C1, C2, C6, C7, D5, BL01); página do jogo (C8, D4); partidas e diário; Jogar (D9, S04, SESS-CANCEL, SESS-ESQ01, C01, C02, C07–C09); estatísticas; social (C11, F01–F06, NOT01); perfil e definições (PERF01, D01, D02, C12/D8); Início; autenticação (D1–D3, ERR01); TXT01 | Por área: antes e depois, testes, iPhone |
| **7 · Rankings e restantes** | RK01; FILT-CLASS01, FILT-TOTAL01, FILT-MATCH01; etiquetas pessoais (por confirmar); QUAL01 | Testes, carga dos rankings, iPhone |
| **8 · Validação final e publicação** | Pendências das lojas; BGG01; P3; MIG-QA01 e QA01; sequência QA; produção; contas e fichas; TestFlight e teste fechado da Google (12 pessoas, 14 dias); validação completa em iPhone e Android | Checklist das lojas sem falhas |

**Estado (2026-12-05):** etapas 1 e 2 fechadas. Etapa 3 aprovada; fecha com a validação no iPhone. Etapa 4: tarefa 4.1 (tokens e tema claro/escuro) implementada, a aguardar aprovação.

## Regras de trabalho

- Design, funcionalidades, segurança e SDK 58 em ramos e commits separados. Commits de organização separados de correções.
- Sem commits, push, merge ou deploy sem autorização explícita. Nada em QA ou produção sem aprovação.
- Nunca credenciais no Git. Nunca alterar produção, tokens, variáveis de ambiente ou Azure sem autorização.
- Sem atribuições automáticas a IA em commits ou PRs.
- Não apagar ficheiros incertos; nunca `rm -rf` com variáveis. Não retirar pendências do inventário sem aprovação.
- Sem pastas duplicadas, documentação redundante ou ficheiros temporários nos repositórios. Maquetas e capturas ficam fora dos repositórios.
- Pedir autorização antes de parar ou reiniciar serviços e antes de escrever nas contas do roteiro do iPhone.
- Os testes automáticos e o WebKit não substituem a validação no iPhone.

## Ramos e pontos de recuperação

| Repositório | Ramo ou referência | Estado |
| --- | --- | --- |
| App | `integracao/2026-10` (`7138efd`) | Ramo de trabalho, Expo SDK 58; à frente de `origin/main` |
| App | `chore/expo-sdk-58` | Igual a `integracao/2026-10`; pode ser removido |
| API | `integracao/2026-10` (`c008d69`) | Ramo de trabalho; 5 commits por enviar |
| API | `origin/develop` (`3af0f8b`) | O que está no QA |

Ramos locais removidos a 2026-12-04 (recuperáveis pelo SHA enquanto o Git os guardar): app `feat/app-redesign` `45a5387`, `feat/game-resources-session-autoclose` `c64c272`, `feat/session-invitation-experience` `c824f05`; API `feat/game-resources-session-autoclose` `c997cb9`, `fix/session-invite-accepted-friends` `eebbab1`, `tools/verify-library-statuses` `6588fa5` (substituído por `tools/DeviceTestApi/verify-library-statuses.cjs`). Removidos depois de integrados: `seguranca/s1-recuperacao-neutra` (app `894de8f`, API `e7fad2b`). Os ramos remotos e as tags não foram tocados.

Cópias fora dos repositórios: `~/Projects/MeepleBoard-backups/` (`2026-10-15-limpeza-atribuicao-ia`, `2026-10-17-statistics-por-commitar` e `maquetas/2026-12-04`, com as maquetas que estavam em `docs/mockups`, o protótipo C evoluído e as direções anteriores; integridade em `SHA256SUMS`). Dados de teste recuperáveis: ver «Proteção dos dados do roteiro» e «Fotografias em quarentena» em `MeepleBoardApi/docs/devicetests.md`.
