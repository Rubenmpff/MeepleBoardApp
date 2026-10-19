# Rankings Amigos / Mundial — verificação local

Implementação concluída apenas em DeviceTests em 19/10/2026. API: `b875207`; correção normal da coleção: `178f804`. Adesão pública explícita; preferências e contas preparadas preservadas. Sem push, merge ou alterações aos ambientes. [Contrato, SQL, migração e medições](../../MeepleBoardApi/docs/rankings-mundiais-devicetests.md). [Composição aprovada](mockups/rankings-mundial/proposta.html).

## Resultado entregue

- Uma entrada «Rankings» depois de «A tua experiência», com componentes e navegação atuais. Amigos é o âmbito inicial; mantém-se Mais partidas / Mais vitórias e 30 dias / Este ano / Sempre.
- Desligado, Só eu, Amigos e Público. O alcance de Público aparece antes de guardar: nome de apresentação e totais de TODOS os jogos, incluindo partidas privadas, visíveis a pessoas autenticadas desconhecidas. Sem imagem de perfil ou novo acesso a partidas/perfis privados. Público também aparece entre amigos aceites elegíveis.
- Mundial calcula posições globais antes de ocultar bloqueios em qualquer sentido; aceita saltos e mantém empates. Não mostra contagem de pessoas ocultas nem o total global. O período mundial usa UTC, igual para todos; Amigos conserva o fuso local.
- Só eu e Amigos consultam o Mundial com resumo próprio separado, sem posição mundial. Nada transforma adesão em declaração automática do histórico.
- Continuação opaca, até 30 linhas por página na app. Se a revisão/permissões mudarem, não apresenta a página anterior: pede atualização. Limpa os dados ao sair do ecrã/ir para segundo plano e relê ao regressar. Não promete retirar cópias ou capturas anteriores nem atualização em tempo real sem nova consulta.
- Mantém declarações individuais e contestações privadas por participantes; não acrescenta confirmação de toda a mesa, prazo, reafirmação, mensagens ou arbitragem.

## Verificação automática e WebKit

| Camada | Resultado |
| --- | --- |
| TypeScript | Sem erros. |
| Regressão geral da app | 436 testes passaram durante esta entrega; não foi repetida após alterações restritas ao aviso/intervalo. Os testes afetados foram repetidos especificamente. |
| Rankings e serviço | 21 testes específicos passaram, incluindo um teste de serviço adicional posterior à bateria geral: consentimento só no guardar Público, cursor mundial sem offset arbitrário, resumo privado sem posição, nomes compridos e âmbito sem alteração de visibilidade. |
| WebKit dos ecrãs reais | Nove cenários passaram; a captura do aviso Público foi atualizada e novamente verificada após melhorar a sua composição. Sem erros de layout, controlos pequenos ou escritas de produto; a preparação é feita separadamente com pessoas descartáveis. |
| Bundle iOS/Hermes | Exportação local gerada. Isto não instala nem executa a app num iPhone/simulador. |
| API/SQL | Oito grupos mundiais, 13 grupos de regressão entre amigos, dez verificações de host/modelo/migração. A regressão da coleção passou em 17 testes com controlador normal, sem adaptação DeviceTests. Ver relatório da API. |
| Preservação | Snapshot original comparado antes/depois com zero diferenças. Conjuntos descartáveis removidos. Não foi criado/recriado o conjunto nativo de rankings nem alteradas as contas da comunidade/cartão. |

Capturas reais locais, ignoradas pelo Git: `tools/visual-preview/out/mundial-rankings/`, com resumo em `summary.json`: entrada, Amigos inicial, Mundial, vitórias, alcance Público, texto ampliado, resumo privado, bloqueios sem renumerar e lista sem públicos. São ecrãs TSX reais com API DeviceTests, renderizados no WebKit do Mac, não capturas nativas.

A medição SQL usou 2 000 pessoas públicas e 200 000 partidas sintéticas (100 000 no jogo). Consultas em cache SQL aquecida: 199,1–366,3 ms, com plano real a usar o índice por jogo/data. Não é teste de carga concorrente ou capacidade de produção. Toda a transação de preparação foi anulada.

## Roteiro nativo curto, ainda pendente

Usar apenas pessoas descartáveis dedicadas à sessão de rankings, sem reutilizar as contas de validação da comunidade/cartão e sem criar contas automaticamente neste roteiro. Credenciais ficam só nos ficheiros privados locais. A API foi reiniciada: iniciar sessão novamente quando o iPhone estiver disponível.

1. Abrir um jogo → Rankings: confirmar Amigos inicial. Abrir Visibilidade, escolher Público, ler o alcance e voltar sem guardar; confirmar que não mudou. Depois guardar explicitamente com uma conta descartável.
2. Alternar Amigos / Mundial, medidas e períodos. Rever nome comprido, texto ampliado, empate e destaque próprio. Com Só eu, confirmar resumo separado e ausência de posição mundial.
3. Num conjunto descartável com mais de uma página, bloquear outra pessoa e revogar Público por outra sessão: a nova consulta não deve mostrar identidade/totais retirados; a continuação antiga deve pedir atualização. Posições mundiais mantêm saltos após bloqueio. Voltar do segundo plano e confirmar releitura.

Ainda não foram exercitados no iPhone/simulador: gestos, Dynamic Type/VoiceOver nativos, navegação e regresso do segundo plano. WebKit e bundle não validam esses comportamentos. A exportação nativa do cartão de partilha continua pendente e separada.
