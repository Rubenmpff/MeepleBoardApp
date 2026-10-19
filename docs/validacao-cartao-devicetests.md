# Cartão de partida — DeviceTests, 19/10/2026

**Implementado localmente; sem push ou integração. Não validado nativamente no iPhone/simulador.** Nenhum PNG realmente exportado pela app foi recolhido nesta etapa; as dimensões e a ausência de metadados identificativos de um ficheiro nativo continuam por confirmar. O utilizador esteve indisponível para esse ensaio e pediu a conclusão autónoma com esta limitação explícita.

## Entrega

Commits locais de implementação: API `2349109`; app `0d5809b`. Documentação guardada em commit separado. Sem push.

Detalhe da partida › **Partilhar** (só participantes em DeviceTests) › editor com pré-visualização e escolhas › folha do sistema. Uma única imagem; sem todos os jogadores, listas, continuação ou capas. Fundo MeepleBoard por omissão, logótipo original, ou fotografia escolhida no aparelho. A fotografia é local, sem upload; ampliação e deslocação ajustam o recorte. O aviso e a confirmação de revisão voltam a ser exigidos após mudar o enquadramento.

Resultado, data e duração ligados inicialmente; pontuação própria e número cronológico desligados. Zero é pontuação. Duração ausente/«Não sei» não é desenhada; estimada tem «≈» e «estimada»; método antigo não indicado é identificado. Resultado legado não é deduzido de vencedor/pontos. Cooperativo e empate usam os valores explícitos. O rótulo exportado é **«O meu resultado»**.

O componente de exportação só recebe valores de apresentação autorizados e a fotografia local, nunca um DTO completo da partida/diário. `GET /MeepleBoard/matches/{id}/share-card?includeOrdinal=true` responde apenas em DeviceTests, exige participante e devolve só nome do jogo, data, modo, resultado próprio, pontuação própria, duração/método e ordinal opcional. Não há identidades, fotos de catálogo ou notas. O ordinal usa o histórico completo, por data UTC, criação UTC e GUID canónico ordinal; não usa a contagem atual. Não há escrita, migração ou mudança de visibilidade nesse endpoint.

O título mantém-se completo, com quebra de linha. A composição ajusta espaçamentos, marca e blocos às escolhas. A imagem tem tipografia própria, sem aumentar automaticamente com Dynamic Type; o editor continua a usar o tamanho de texto do sistema e permite uma pré-visualização maior. Uma medição impede partilhar uma composição que exceda o espaço, em vez de a cortar. Os controlos de enquadramento mantêm a fotografia a cobrir o 9:16, sem margens vazias. O ficheiro temporário permanece até a promessa da folha terminar, incluindo cancelamento, e é libertado em `finally`.

## Verificado autonomamente

| Verificação | Resultado e limite |
| --- | --- |
| API | **12 suites isoladas**, incluindo a nova `MatchShare.Tests` (6 verificações) e autorização HTTP: fora de DeviceTests 404, anónimo 401, não participante 403. AutoMapper não foi alterado. |
| SQL/HTTP DeviceTests | **12 cenários**, só com três pessoas novas descartáveis e jogos novos; outro conjunto de três pessoas descartáveis confirmou que a fixture recusa usar pessoas de outro conjunto de validação. Resultado explícito/desconhecido/legado, empate, cooperativo, zero, duração ausente/estimada, título comprido, número cronológico 3 e campos exatos sem conteúdo privado. Pessoas, partidas e jogos desse ensaio removidos no fim. |
| App | **416 testes**, incluindo 13 específicos do cartão; TypeScript limpo. Captura e partilha substituídas nos testes de comportamento: erro, indisponibilidade, duplo toque, cancelamento simulado e conservação das escolhas/libertação do ficheiro. Isto não exercita a folha nativa. |
| Bundle iOS | Exportação local do bundle Hermes concluída com configuração DeviceTests (`.expo/match-card-ios-export`); não é um build instalado nem uma exportação de PNG. Nenhum build remoto/publicação. |
| Composição | **13 cenários WebKit** dos ecrãs reais, com GET a DeviceTests e contas descartáveis separadas. Desconhecido, empate, cooperativo, zero, sem duração, estimada, título longo/texto do editor ampliado, ordinal, legado, todas as escolhas, só título e acesso pelo detalhe. Sem erros de renderização, transbordo ou toques abaixo de 44 pt reportados. Não substitui Yoga/UIKit/Dynamic Type no iPhone. |
| Dimensões | A captura pede uma imagem efetiva de **1080 × 1920**. A revisão do código iOS instalado identificou que o renderer aplica a escala do ecrã; os argumentos são divididos por `PixelRatio` no iOS. Testado com densidades 1×/2×/3×; Android recebe píxeis diretamente. **Dimensões de um PNG nativo ainda não confirmadas.** |
| Verificador de ficheiros | `MeepleBoardApi/tools/DeviceTestApi/verify-match-card-export.cjs` usa o ImageIO existente. **8 ficheiros sintéticos**: aceita PNG limpo 1080 × 1920; recusa autor textual, XMP, data, dimensão errada, CRC inválido, chunk desconhecido e dados após IEND. Não são ficheiros exportados pela app. |
| Dados existentes | `roteiro-snapshot.cjs compare`: **0 diferenças antes e depois**. O ensaio automático não usou contas do roteiro nem da comunidade. Foram preparadas outras três pessoas só para a validação futura do cartão, em ficheiros privados ignorados; não se executou a limpeza dos conjuntos anteriores. |

As capturas e medições de pré-visualização ficam em `tools/visual-preview/out/cartao-partida/`, ignoradas pelo Git. Não foi versionada qualquer fotografia pessoal. Nenhum ranking, confirmação de resultado, conta existente, AutoMapper, Azure, BGG, QA ou produção foi alterado. Nenhuma migração nova.

## Pendente — não marcar como aprovado

- Abertura/fecho e cancelamento real da folha do sistema, preservação de escolhas e consumo do ficheiro pelo destino.
- PNG realmente exportado: dimensão, orientação, recorte, texto completo e metadados, tanto com fundo MeepleBoard como com fotografia própria que tenha metadados de origem.
- Seletor e orientação de fotografias reais, confirmação do enquadramento, acessibilidade nativa e legibilidade no aparelho.
- Este Mac usa `/Library/Developer/CommandLineTools`; `xcrun --find simctl` não encontra o utilitário. **Sem simulador iOS disponível**, logo sem ensaio nativo em simulador. Não se instalou Xcode nesta etapa.

## Roteiro manual curto

1. Com API/Expo DeviceTests ativos, preparar ou reutilizar só o conjunto do cartão: na API, `node tools/DeviceTestApi/share-card-validation.cjs setup`. O setup recusa sobrepor um conjunto existente. Usar a pessoa **autor** em `.device-tests/share-card-validation.json` (credenciais privadas; não as enviar na conversa). O roteiro local `.device-tests/share-card-iphone.md` tem os links dos casos; confirmar o endereço LAN atual do Mac.
2. No iPhone, iniciar sessão com essa pessoa e abrir uma das suas partidas › **Partilhar**. Abrir a folha, cancelar, confirmar as escolhas intactas e voltar a partilhar o PNG sem fotografia. Usar AirDrop direto ou Guardar em Ficheiros e copiar o **PNG original** para o Mac; não usar screenshot/rede social.
3. Repetir com fotografia própria: ajustar posição/ampliação, verificar pré-visualização, confirmar o aviso e exportar. Confirmar que não revela pessoas/dados privados. Comparar o recorte do ficheiro com o que foi mostrado.
4. Nos casos `unknown`, `draw`, `cooperative`, `zero`, `noDuration`, `estimated` e `longTitle` (IDs no ficheiro privado), confirmar os rótulos e o título completo. Em `zero`, ligar pontuação; em `normal`, ligar número (deve ser 3.ª, apesar de haver partidas posteriores). Desligar dados para confirmar que não ficam espaços reservados. Testar texto ampliado no editor.
5. No Mac, na API: `node tools/DeviceTestApi/verify-match-card-export.cjs /caminho/absoluto/cartao-sem-foto.png /caminho/absoluto/cartao-com-foto.png`. Só aprovar depois de o verificador passar **e** a inspeção visual concordar. O verificador lê sem alterar os ficheiros e não imprime valores privados de metadados.
6. Depois do ensaio, remover **apenas** este conjunto: `node tools/DeviceTestApi/share-card-validation.cjs teardown`. Nunca executar teardown do roteiro/comunidade para limpar o cartão.

Os rankings e a possibilidade de duas confirmações continuam exclusivamente em proposta. Listas de pontuações de todos e imagens de continuação ficam para outra autorização.
