# Plano de trabalho

Plano único da app e da API, aprovado a 2026-12-04. Uma etapa de cada vez: cada uma termina com testes, validação no iPhone e aprovação antes da seguinte. O conteúdo detalhado de cada etapa está no inventário ([pendencias-funcionais.md](pendencias-funcionais.md)); as decisões em [decisoes.md](decisoes.md).

## Etapas

| Etapa | Conteúdo | Para fechar |
| --- | --- | --- |
| **1 · Limpeza e organização** ✔ | Ramos integrados e worktrees removidos; pasta-mãe limpa; capturas regeneráveis removidas; documentação consolidada; maquetas e protótipo C copiados para fora e retirados do repositório; quarentena de fotografias mantida; verificadores PowerShell mantidos para Windows | Fechada a 2026-12-04 |
| **2 · Expo SDK 58** | Rever e fazer commit da migração (ramo `chore/expo-sdk-58`); correções 58.1.x; testes e `tsc`; validação no iPhone (gestos, cartões com view-shot 6, seletor de datas, folhas); build nativo (BUILD01); integrar | Expo Doctor, testes, bundle iOS, iPhone |
| **3 · Segurança** | SEG01–SEG12, PR02, A01–A08 | Testes HTTP isolados, verificadores, revisão |
| **4 · Fundações do design** | Tokens claro e escuro (C10); cores por pessoa (C3); tipografia (C9); ícones; kit da direção C; temas antigos absorvidos em `src/ui`; `userInterfaceStyle` automático só com o escuro completo; arte final da marca (P1) e nome «MeepleBoard» | iPhone claro e escuro, texto a 135 %, contraste |
| **5 · Registo e expansões** | Avaliação e duração adiáveis (C5); expansões por partida (EXP01); registo rápido e completo no novo design; encontros de campanha (P2); D6 | Testes de regras (modos, empates, partilhada, sessão, campanha), iPhone |
| **6 · Design e funcionalidades por área** | Jogos (C1, C2, C6, C7, D5, BL01); página do jogo (C8, D4); partidas e diário; Jogar (D9, S04, SESS-CANCEL, SESS-ESQ01, C01, C02, C07–C09); estatísticas; social (C11, F01–F06, NOT01); perfil e definições (PERF01, D01, D02, C12/D8); Início; autenticação (D1–D3, ERR01); TXT01 | Por área: antes e depois, testes, iPhone |
| **7 · Rankings e restantes** | RK01; FILT-CLASS01, FILT-TOTAL01, FILT-MATCH01; etiquetas pessoais (por confirmar); QUAL01 | Testes, carga dos rankings, iPhone |
| **8 · Validação final e publicação** | Pendências das lojas; BGG01; P3; MIG-QA01 e QA01; sequência QA; produção; contas e fichas; TestFlight e teste fechado da Google (12 pessoas, 14 dias); validação completa em iPhone e Android | Checklist das lojas sem falhas |

**Estado (2026-12-04):** etapa 1 fechada. Em curso: etapa 2.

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
| App | `integracao/2026-10` (`262cdbb`) | Ramo de trabalho, Expo SDK 57; à frente de `origin/main` |
| App | `chore/expo-sdk-58` | Migração para o SDK 58 por fazer commit (21 ficheiros) |
| API | `integracao/2026-10` (`b875207`) | Ramo de trabalho; 4 commits por enviar |
| App e API | `seguranca/s1-recuperacao-neutra` (app `894de8f`, API `e7fad2b`) | S1, só local, por integrar |
| API | `origin/develop` (`3af0f8b`) | O que está no QA |

Ramos locais removidos a 2026-12-04 (recuperáveis pelo SHA enquanto o Git os guardar): app `feat/app-redesign` `45a5387`, `feat/game-resources-session-autoclose` `c64c272`, `feat/session-invitation-experience` `c824f05`; API `feat/game-resources-session-autoclose` `c997cb9`, `fix/session-invite-accepted-friends` `eebbab1`, `tools/verify-library-statuses` `6588fa5` (substituído por `tools/DeviceTestApi/verify-library-statuses.cjs`). Os ramos remotos e as tags não foram tocados.

Cópias fora dos repositórios: `~/Projects/MeepleBoard-backups/` (`2026-10-15-limpeza-atribuicao-ia`, `2026-10-17-statistics-por-commitar` e `maquetas/2026-12-04`, com as maquetas que estavam em `docs/mockups`, o protótipo C evoluído e as direções anteriores; integridade em `SHA256SUMS`). Dados de teste recuperáveis: ver «Proteção dos dados do roteiro» e «Fotografias em quarentena» em `MeepleBoardApi/docs/devicetests.md`.
