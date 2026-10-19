# Rankings entre amigos — verificação e roteiro curto

**Extensão posterior:** [Amigos / Mundial e Público](validacao-rankings-mundiais-devicetests.md), implementados apenas em DeviceTests. O documento abaixo conserva o relatório da primeira entrega.

Implementados apenas em DeviceTests, seguindo a composição aprovada no commit `3dbc7ad`. Commits locais de implementação: API `701bee7`; app `6896a93`. Integração e publicação continuam pendentes. A validação nativa do cartão de partilha continua pendente e não foi repetida.

## Resultado

- Entrada única depois de **A tua experiência**, na área Sobre da página atual do jogo; componentes e navegação partilhados.
- Desligado por omissão; Só eu e Amigos. Antes de guardar, a descrição da opção selecionada explica o alcance. Amigos partilha totais de **todos os jogos**, incluindo partidas privadas, sem abrir detalhes ou publicar avaliações, notas ou fotografias.
- Mais partidas em todos os modos; Mais vitórias apenas competitivo explícito. Períodos 30 dias/este ano/sempre; posições partilhadas e linha própria destacada, também fora da página corrente. Cada pessoa vê os seus amigos elegíveis, por isso a posição pode diferir na comparação de outro amigo.
- Confirmar que joguei e Confirmar o meu resultado são escolhas distintas. Resumo concreto com jogo/data/fuso/modo/participantes/resultado; nada é declarado por outras pessoas. Histórico em lote por seleção explícita e revisão completa, até 50 partidas, com proteção contra alterações concorrentes e sem confirmações inferidas.
- Resultados contestados fora das vitórias até correção/resolução explícita ou retirada da objeção por engano. Participação declarada mantém-se. Sem prazo, reafirmação ou arbitragem administrativa; uma disputa sem resolução pode deixar a vitória fora indefinidamente.
- Retirar uma declaração não altera o diário. Uma correção explícita do resultado da partida é diferente de confirmar: só o criador participante pode fazê-la e invalida as confirmações afetadas, preservando avaliações fechadas.

## Exercitado automaticamente

| Verificação | Resultado |
| --- | --- |
| API | 13 suites isoladas; a nova suite contém oito verificações de host/esquema, recusando ambientes fora de DeviceTests sem usar bases desses ambientes. |
| Endpoints e SQL Server DeviceTests | 13 grupos passaram: adesão/visibilidade, autorização e bloqueios nos dois sentidos, suspensão, eliminação, períodos, empates, modos, ausência de inferência, invalidação e reversão de dados sem ressuscitar declarações. |
| Lotes concorrentes | Alteração entre revisão e confirmação devolve 409 sem gravação parcial. Em concorrência real com um lote de várias partidas, só se admite o lote completo antes da edição ou conflito integral; a edição nunca deixa uma declaração obsoleta válida. |
| Avaliações/estatísticas existentes | SQL dos diários e endpoints de estatísticas e avaliação pessoal idênticos antes/depois das confirmações; contestar também não altera as estatísticas existentes. |
| App | 433 testes, incluindo 17 novos focados; TypeScript sem erros. |
| Composição | 14 ecrãs TSX reais em WebKit a 402 × 874 pontos, incluindo texto a 1,35×, nomes compridos, inglês, estados desligado/vazio/empate/contestação, alcance de Amigos e revisão em lote. Sem erros de renderização, transbordo, controlos abaixo de 44 pontos ou escritas pelo renderizador. |
| Bundle iOS/Hermes | Exportação local em modo DeviceTests concluída; não é instalação nem execução nativa. |
| Roteiro preservado | Comparado antes/depois com o snapshot de 18/10: zero diferenças. Contas preparadas do cartão e da comunidade preservadas; só conjuntos novos descartáveis usados nos testes. |

Migração aditiva `20261019161601_AddFriendRankings` aplicada apenas em `MeepleBoard_DeviceTests`; quatro tabelas próprias, sem preencher confirmações antigas. Nenhuma alteração a QA, produção, Azure, BGG ou AutoMapper. Sem push ou merge.

Artefactos locais ignorados pelo Git: `tools/visual-preview/out/amigos-rankings/` (PNG e métricas por ecrã), `.expo/friend-rankings-ios-export/` (bundle). [Cenários reproduzíveis](../tools/visual-preview/scenarios/amigos-rankings.json). São capturas com dados fictícios descartáveis, não de contas de validação existentes. O renderizador recusa escritas HTTP; a preparação dos dados faz-se separadamente pelos endpoints autenticados/fixtures limitadas a estes utilizadores.

## Pendente no iPhone

Não há Xcode/simulador iOS instalado neste Mac (`simctl` indisponível). **Não foram executados testes nativos**, Dynamic Type/VoiceOver real, comportamento de navegação/folhas/teclado no aparelho ou ciclo de fundo/retoma. WebKit e bundle não substituem essa validação. O cartão e os seus PNG reais continuam no roteiro próprio, sem bloquear os rankings.

Para preparar contas novas exclusivas deste roteiro, na API:

```sh
node tools/DeviceTestApi/rankings-validation.cjs setup
```

O comando preserva qualquer preparação anterior e coloca o jogo de teste na biblioteca destas pessoas para o encontrar no aparelho. A API local foi reiniciada; inicia sessão de novo sem recriar as contas preparadas. Credenciais/IDs ficam apenas em `MeepleBoardApi/.device-tests/rankings-validation.json` (privado, não versionado). **Este setup manual não foi executado nesta entrega**; os conjuntos usados automaticamente foram removidos. Usar só as pessoas desse ficheiro, nunca as contas do roteiro da comunidade/cartão.

1. **Entrada e visibilidade.** Com a pessoa alheia (adesão inicial desligada), abrir o jogo e Rankings entre amigos. Rever Só eu/Amigos: confirmar o aviso de todos os jogos/partidas privadas antes de guardar. Voltar sem guardar deve preservar a opção anterior; guardar deve regressar corretamente à lista.
2. **Lista no aparelho.** Entrar como `a`, abrir o jogo indicado no ficheiro e a entrada depois de A tua experiência. Alternar medidas/períodos; conferir empate e destaque próprio. Aumentar o texto do sistema, percorrer nomes compridos e usar VoiceOver. Testar fundo/retoma e regresso à página.
3. **Confirmação individual.** Abrir o caso `draw` (empate) e rever dados concretos. Confirmar só que jogou, depois o resultado. No caso `legacy`, verificar que não se deduz vitória: só participação até o criador registar modo/resultado explicitamente. Avaliação fechada, notas e fotografias mantêm-se.
4. **Histórico em lote.** Selecionar partidas explicitamente, rever o conjunto desde o topo, retirar uma seleção/resultado e confirmar. Voltar sem confirmar não grava. Confirmar que os dados e botões continuam acessíveis com texto maior e após erro de rede.
5. **Contestação entre `a` e `b`.** Usar apenas o caso `win`: contestar como participante, verificar que a participação continua e a vitória sai. Corrigir como autor, resolver como contestante e confirmar o resultado atual. Verificar que outra pessoa não pode retirar a objeção e que não há prazo nem ação administrativa para forçar a vitória.

No fim, remover **só este conjunto** quando deixar de ser necessário:

```sh
node tools/DeviceTestApi/rankings-validation.cjs teardown
```

Para repetir apenas a revisão visual com um conjunto novo que é limpo automaticamente:

```sh
node tools/DeviceTestApi/rankings-validation.cjs preview
```
