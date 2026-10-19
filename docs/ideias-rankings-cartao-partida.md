# Cartão de partida e rankings entre amigos — proposta revista, 19/10/2026

**Extensão atual dos rankings:** [Amigos / Mundial e Público, implementados apenas em DeviceTests](validacao-rankings-mundiais-devicetests.md). A descrição histórica da primeira versão entre amigos abaixo mantém-se como referência.

**Estado atual: cartão implementado localmente em DeviceTests no âmbito abaixo; validação nativa e metadados de uma exportação real ainda pendentes. Rankings aprovados e implementados apenas em DeviceTests; validação nativa pendente.** A migração aditiva dos rankings foi aplicada apenas em DeviceTests. Ver [verificação e roteiro dos rankings](validacao-rankings-devicetests.md). Ver [verificação e roteiro manual](validacao-cartao-devicetests.md). A implementação atual prevalece sobre as alternativas visuais descritas como futuras neste documento. As maquetas recuperadas da pasta temporária foram revistas; [ver composição revista, editor único e casos extremos](mockups/cartao-rankings/refinamento-v2/proposta.html). São exemplos fictícios, não capturas de contas de validação.

A preparação de integração e QA mantém os seus limites: API para `develop` (publicação automática em QA), app para `main`. Esta proposta não autoriza integração, publicação ou mudanças BGG. A bateria anterior (11 suites, 31 verificadores, 403 testes e TypeScript) mantém-se como referência da integração anterior. As verificações desta alteração funcional estão no roteiro do cartão; os 31 verificadores anteriores não foram repetidos indiscriminadamente. O roteiro do iPhone continua separado; não se recriam nem removem dados.

## Cartão: âmbito autorizado e implementado em DeviceTests

- **Uma única imagem 9:16 por partilha**, sem listas de outros jogadores nem folhas de continuação.
- Editor único; fundo MeepleBoard ou fotografia própria opcional, com enquadramento e revisão antes da folha do sistema.
- Resultado explícito, data e duração selecionáveis; **apenas a minha pontuação**, desligada por omissão; número cronológico opcional.
- Na imagem: **«O meu resultado»**. Sem capa, identidades de outros, local ou notas privadas. Sem publicar nem tornar a partida pública.
- Endpoint restrito a DeviceTests e a participantes; modelo de exportação reduzido. Sem alterações ao AutoMapper, BGG ou configurações QA/produção.
- A regra de duas confirmações dos rankings é apenas uma possibilidade a avaliar posteriormente; não foi implementada.

As alternativas de listas, formatos adicionais e continuação abaixo são material de proposta para uma fase futura, não capacidades desta entrega.

Acesso **Partilhar** no detalhe de uma partida em que participo → **pré-visualização e escolhas no mesmo ecrã** → folha de partilha do sistema. Uma imagem **9:16**, desenhada no telemóvel, sem publicação na comunidade e sem tornar o histórico público. O ficheiro temporário deve ser libertado quando deixar de ser necessário, incluindo cancelamento/erro, sem o apagar enquanto a folha ainda o usa.

| Elemento | Por omissão | Regra |
| --- | --- | --- |
| Nome do jogo e marca MeepleBoard | Ligados | Sem capa até confirmação dos direitos de exportação. |
| Meu resultado | Ligado | Só resultado explícito. Desconhecido mostra «Resultado não definido»; pode desligar-se. |
| Pontuações | **Desligadas** | Ativar mostra apenas a minha pontuação. Só valores existentes; zero é pontuação válida. «Todos» está fora do âmbito atual. |
| Data | Ligada | Dia, mês e ano; nunca hora ou local. |
| Duração | Ligada se existir | «70 min · medida», «≈ 70 min · estimada» ou «70 min · origem não indicada» em registos antigos sem método. Não se converte ausência em zero. |
| Número da minha partida | **Desligado** | Optativo; definição cronológica abaixo. |
| Fundo MeepleBoard | Selecionado | Creme, verde e detalhe de tabuleiro; tipografia e cores da app. |
| Fotografia minha | Desligada | Opcional nesta proposta, do meu diário ou escolhida no momento; aviso e pré-visualização antes de continuar. |
| Identidade de pessoas | Excluída | Eu apareço como «Tu»; sem nomes, avatares ou fotografias dos outros, sem local nem notas privadas. |

**«3.ª partida de Wingspan» é a posição desta partida, não o total atual.** Consideram-se as partidas existentes desse `GameId` em que estou na lista de participantes, independentemente de publicação e resultado. Ordenação ascendente por `MatchDate` UTC, depois `CreatedAt` UTC, depois `Id` em representação canónica ordinal. A posição é 1 + o número de registos anteriores nessa ordenação; nunca depende da ordem de paginação. Datas iguais têm, assim, desempate estável. Uma quarta partida posterior não muda a terceira; uma partida antiga inserida depois, uma correção de data ou eliminação pode mudar a numeração num novo cartão. A imagem já partilhada não muda. É o histórico registado, não uma afirmação sobre todas as partidas da vida. Uma expansão registada como jogo próprio fica separada.

O cálculo exige o histórico completo elegível, não apenas a página carregada. Recomendo futuramente um agregado autenticado na API, só do próprio, com a mesma ordenação; não é uma tabela nova. Se a app já dispuser comprovadamente do histórico completo, pode calcular localmente. Não mostrar o número enquanto estiver incompleto/indisponível. A exportação em si continua local.

**Estados e apresentação:**

- Competitivo: «Vitória»/«Derrota» só a partir do resultado explícito. Posições só se guardadas explicitamente; nunca ordenar pela pontuação.
- Empate: «Empate»; «Empate no 1.º lugar» apenas com posição explícita. Empate não é automaticamente vitória, nem vitória partilhada é automaticamente empate.
- Cooperativo: «Vitória da equipa», «Derrota da equipa» ou «Resultado da equipa não definido». Uma linha «Equipa · N jogadores»; só pontuação conjunta explicitamente guardada, sem somar pontuações individuais para a inventar.
- Solo: «Solo · vitória», «Solo · derrota» ou «Solo · resultado não definido», se o modo e resultado forem explícitos.
- Sem resultado: «Resultado não definido»; valores, se escolhidos, não permitem inferir vencedor ou derrota.
- Sem pontuações: controlo indisponível, «Esta partida não tem pontuações»; a imagem não mostra tabela vazia nem zeros inventados. Com dados parciais, «—» significa «sem pontuação registada».

**Fase futura, não implementada:** se vier a ser autorizada a escolha de todos os valores, os outros são «Jogador A», «Jogador B»… pela ordem da lista da partida, omitindo-me da atribuição das letras. Usam marcadores neutros sem iniciais. A posição de «Tu» mantém a ordem da lista. Sem ordem estável disponível no contrato, será necessário fornecê-la; nunca substituir por classificação. Resultados por linha só quando explícitos.

**Fotografia:** aviso «Confirma que esta fotografia não mostra outras pessoas nem dados pessoais. Revê o enquadramento antes de partilhar.» O cartão deve permitir voltar/cancelar; não promete deteção automática. A versão sem fotografia continua sempre disponível. Mesmo valores anónimos podem permitir reconhecer o grupo: esse aviso acompanha a opção de todos os valores, com acesso imediato a «Só a minha».

Antes de implementar/aprovar a exportação: verificar direitos das capas (até lá, sem capa), contraste com fotografia e texto ampliado, estados acima e ficheiro **realmente exportado pelo iPhone** com ImageIO (`MeepleBoardApi/tools/DeviceTestApi/image-metadata.swift`), incluindo GPS, EXIF, XMP e outros metadados. Uma captura da maqueta não valida a exportação. Reutilizar a captura/partilha local existente é uma hipótese técnica a validar.

### Composição revista e percurso direto

A [segunda proposta visual](mockups/cartao-rankings/refinamento-v2/proposta.html) substitui a composição anterior do cartão; a [galeria inicial](mockups/cartao-rankings/proposta.html) conserva-se como referência histórica, incluindo as regras de rankings que entretanto foram revistas abaixo.

**Sem pontuações:** logótipo real, nome do jogo, resultado explícito como elemento central e bloco de data/duração logo a seguir. O motivo abstrato de tabuleiro preenche o campo visual sem usar capa ou ilustração do jogo. O rodapé fica separado por uma margem curta, com um percurso gráfico a dar continuidade. Não se deixam espaços reservados a uma tabela inexistente. Desligar data/duração ou resultado deve recentrar o bloco restante; não cria buracos nem acrescenta conteúdo privado para preencher. «Resultado não definido» usa a mesma hierarquia, com quebra de linha quando necessária, nunca uma vitória inventada.

O logótipo é o PNG original `assets/MeepleBoardLogo.png`, com proporção e cores preservadas. A janela de apresentação exclui apenas margens transparentes, não o desenho. A fotografia real de xadrez usada na maqueta tem autorização CC0 publicada pelo autor, Devcore: [fontes e condições](mockups/cartao-rankings/refinamento-v2/FONTES.md). O exemplo é de Xadrez, não uma fotografia atribuída a Wingspan. Uma placa creme opaca contém texto, resultado e dados; assim a legibilidade não depende da cor das peças ou casas. O utilizador poderá ajustar o recorte e voltar ao fundo MeepleBoard. A maqueta não acrescenta esta fotografia ao produto.

**Um ecrã, com divulgação progressiva:** pré-visualização atualizada junto das escolhas Resultado, Pontuações, Data, Duração e Número da partida; fundo MeepleBoard/fotografia no mesmo ecrã. «Pontuações» abre localmente «Só a minha» / «Todos, sem nomes», sem navegar para outra página. A escolha de uma fotografia abre o seletor do sistema, regressa ao mesmo editor e mostra o aviso antes de poder continuar; recorte e pré-visualização têm de ser revistos. Uma alteração de fotografia exige nova revisão do aviso. «Ver em tamanho maior» é opcional, útil para ler o cartão, não um passo obrigatório. A ação final abre diretamente a folha do sistema, sem um ecrã intermédio de confirmação genérica.

O editor é uma página rolável: com texto ampliado, as escolhas ficam numa coluna, sem abreviações novas nem altura fixa nas linhas. O botão de partilha fica fora da área rolável e cresce com o texto. A pré-visualização pode sair da área visível durante a deslocação; é possível voltar ao topo ou ampliá-la. Não fixar uma pré-visualização grande que deixe as escolhas sem espaço. As maquetas simulam um iPhone de 402 × 874 pontos; a validação com Dynamic Type/VoiceOver e outros tamanhos de iPhone continua pendente para uma eventual implementação.

### Nome longo, muitos jogadores e texto ampliado — alternativas futuras de lista

**Âmbito atual:** não se exporta a lista. Independentemente do número de jogadores, só pode aparecer a minha pontuação. O título completo quebra em linhas e a composição fica mais compacta para títulos compridos, sem reticências. Uma medição recusa partilhar se a composição exceder a área, em vez de cortar conteúdo. O texto do editor acompanha a acessibilidade do sistema; a tipografia da imagem tem tamanho próprio.

**Proposta posterior, não implementada:** não é possível garantir um número arbitrário de linhas legíveis dentro de uma única imagem 9:16. A proposta mantém **uma imagem por omissão**, sem pontuações; se a pessoa pedir todos os valores e não couberem, cria **folhas de continuação também 9:16**, com número de página e pré-visualização de todas elas. Esta é uma ampliação explícita da proposta inicial de imagem única, ainda para aprovação. Não há corte silencioso, reticências na lista, «+N» a substituir pessoas nem redução automática até caber.

- Título completo, com quebra de linha. Tipo base definido por composição, sem reduzir à medida que chegam jogadores. Nos exemplos, título longo a 33–34 pontos e linhas dos jogadores a 24 pontos, nas coordenadas de um cartão de 360 × 640; a exportação ilustrativa multiplica tudo por três. O tamanho da miniatura no editor não é o tamanho da letra exportada.
- A área disponível é medida **depois** de compor título, marca e rodapé no tamanho escolhido; linhas inteiras transitam para a folha seguinte. A capacidade é variável, não um limite universal de três jogadores. Não se encurta o nome para caber mais uma pessoa.
- O caso de teste usa um título fictício comprido, 12 participantes e texto ampliado: **resumo + quatro folhas de três pessoas = cinco imagens**. A galeria mostra as quatro folhas completas: Tu e Jogadores A–K, na ordem original. O título completo repete-se para manter contexto. Só a imagem de resumo contém o meu resultado explícito; a tabela mostra valores, sem sugerir classificação.
- As letras continuam pela ordem da lista, omitindo-me da atribuição. Em listas ainda maiores, depois de Z usa-se AA, AB…; não se usam iniciais reais. Nunca ordenar pelos pontos para arrumar a composição.
- Modo «Texto maior no cartão» distingue a imagem partilhada da acessibilidade do editor. O editor respeita o tamanho do sistema; a imagem tem um tamanho tipográfico próprio e uma opção de maior legibilidade. A maqueta de texto ampliado não prova suporte nativo a Dynamic Type.
- Antes de partilhar, indicar «5 imagens» e permitir percorrer todas. Oferecer «Só a minha pontuação» ou desligar pontuações para voltar a uma imagem. Não impor uma sequência de cinco imagens a quem só quer partilhar o resumo.
- A partilha de múltiplas imagens e a preservação da ordem pelo destino precisam de ensaio técnico: o fluxo atual de partilha de um ficheiro não prova esse suporte. Se o destino não aceitar várias, permitir guardar o conjunto ou escolher explicitamente uma folha; nunca exportar só a primeira sem avisar. Não converter o cartão em PDF nem trocar de formato silenciosamente.
- Um título excecionalmente longo pode ocupar uma folha própria ou levar a mais folhas; mostrar essa decisão na pré-visualização. A regra de paginação precisa de casos de texto maior, palavras indivisíveis e resultados longos antes de implementação.

A minha preferência para a primeira versão é o editor único e a composição sem pontuações. A continuação resolve os extremos com honestidade, mas acrescenta trabalho de exportação; se tornar a primeira entrega demasiado pesada, limitar explicitamente a exportação a resumo/«Só a minha» e adiar «Todos», em vez de cortar uma lista prometida. A fotografia mantém-se opcional, com o aviso e a revisão aprovados.

## Rankings entre amigos por jogo — proposta consolidada

**Proposta aprovada e implementada apenas em DeviceTests.** Estas regras substituem as alternativas anteriores dos rankings; [verificação e roteiro](validacao-rankings-devicetests.md). O cartão mantém-se concluído em DeviceTests, com validação nativa pendente, sem repetir testes. Integração e publicação continuam pendentes.

[Percurso visual a 402 × 874 pontos, escala de iPhone](mockups/rankings-amigos/proposta.html). Dados exclusivamente fictícios; HTML estático sem ligação à API, contas ou base de dados. As imagens ilustram uma proposta, não uma validação nativa.

### Recomendação para a primeira versão

Um ranking informal de amigos, baseado em **declarações individuais**, sem exigir confirmação de toda a mesa nem uma segunda pessoa. A confiança vem da relação entre amigos e da possibilidade de corrigir/contestar, não de uma certificação. A interface deve dizer «Resultados declarados pelos próprios». A regra de duas confirmações fica como alternativa futura, sem ser implementada nem apresentada como garantia atual.

| Medida | O que significa | O que não permite concluir |
| --- | --- | --- |
| Mais partidas | Quantidade de partidas cuja participação a própria pessoa declarou | Não mede vitórias nem experiência fora do histórico registado. |
| Mais vitórias | Número absoluto de vitórias competitivas explicitamente declaradas pela própria pessoa, sem contestação por resolver | Favorece quem joga mais; não mede habilidade, percentagem de sucesso ou qualidade dos adversários. |
| Habilidade | Fora desta versão | Sem Elo, pontos de habilidade, ranking mundial ou inferência pelas pontuações. |

Não chamaria «confirmadas pela mesa» a estas vitórias. Se for indispensável uma garantia desse tipo, será preciso aceitar menor cobertura e mais confirmações; não a simular com silêncio ou passagem do tempo.

### Entrada, períodos e composição

Página do jogo → **Rankings entre amigos** → «Mais partidas» / «Mais vitórias». Preferência global de adesão para os rankings entre amigos por jogo; não é preciso aderir novamente em cada jogo. Link «Visibilidade» sempre disponível.

Períodos: **30 dias**, **Este ano** (inicial), **Sempre**. A API fixa um instante de referência por consulta. 30 dias são as 720 horas anteriores; Este ano começa em 1 de janeiro no fuso da conta; Sempre abrange todo o histórico elegível. Usa-se a data da partida, não a da declaração. Mostrar o intervalo concreto na ajuda; API calcula limites e devolve-os para evitar divergências entre páginas. Futuros registos não contam. Cada `GameId` é separado; não agregar expansões ou edições automaticamente.

- Mais partidas inclui solo, cooperativo e competitivo, uma vez por pessoa/partida, mesmo sem resultado. A ajuda diz explicitamente que inclui partidas a solo.
- Mais vitórias usa apenas **Competitivo**, explicitamente registado. Solo e cooperativo ficam fora, tanto das vitórias como do total apresentado nesta lista. Não oferecer um filtro de modos sem utilidade: a legenda fixa «Só competitivo» basta na primeira versão.
- Vitória individual ou partilhada explicitamente `Win` vale uma vitória por vencedor; `Draw`, derrota e desconhecido não valem vitórias. Não deduzir vitória de pontos, posição ou `IsWinner` legado sem resultado explícito.
- Cada linha de Mais partidas mostra N partidas. Cada linha de Mais vitórias mostra V vitórias, **N partidas competitivas** com participação declarada e, separadamente, R com resultado declarado elegível. Exemplo: «5 vitórias · 12 partidas · 10 com resultado». Não apresentar N como se todos os resultados fossem conhecidos; R inclui vitórias, derrotas e empates.
- Entram pessoas com N > 0; em Mais vitórias podem ter V = 0. Quem só tem partidas sem resultado aparece com zero e «Sem resultados declarados», sem inventar derrotas.
- Empates partilham posição **1, 2, 2, 4**, pelo total da medida selecionada; número de partidas não desempata vitórias. Nome e identificador estável só ordenam a apresentação dentro do empate.
- Linha própria destacada e resumo próprio sempre acessível, mesmo fora da página carregada; mesma comparação e filtros. Sem partidas elegíveis: «0 partidas · Sem posição». Mostrar o número de pessoas efetivamente comparadas.

### Adesão e visibilidade

Desligada por omissão. Preferência explícita e revogável; confirmar partidas não ativa rankings. Ao aderir, explicar que se partilham totais por jogo/período que podem incluir partidas privadas, sem abrir essas partidas. Um total pequeno pode permitir deduções; é uma escolha de divulgação, não anonimização.

| Escolha | O que posso comparar | Quem vê os meus totais |
| --- | --- | --- |
| Desligado | Ecrã de apresentação; sem lista de pessoas | Ninguém através dos rankings |
| Só eu | Eu + amigos aceites que escolheram Amigos | Só eu |
| Amigos | Eu + amigos aceites que escolheram Amigos | Amigos aceites que ativaram Só eu ou Amigos |

«Só eu» **não** mostra amigos que escolheram Só eu/Desligado e não permite consultar os seus totais privados. Não existem posições vazias ou contagens ocultas que revelem essas pessoas. **Cada pessoa compara-se com os seus próprios amigos elegíveis**, não com uma liga única partilhada. Exemplo: eu vejo Ana e Bruno; Ana vê-me a mim e à Carla, se todos tiverem visibilidade adequada. Posso estar em 2.º na minha lista e em 3.º na dela, mesmo no mesmo jogo e período. O meu cartão de posição usa sempre a minha comparação. A lista diz «Os teus amigos elegíveis» e a ajuda explica esta comparação pessoal; uma posição não é universal nem se transporta entre listas. Nome/avatar apenas quando já permitidos pelo perfil; totais não dão acesso a partidas, datas, adversários, pontuações ou diários. Na primeira versão, linhas sem navegação para partidas de terceiros.

Amizade aceite, contas ativas e ausência de bloqueio em ambos os sentidos são obrigatórias a cada leitura. Desfazer amizade, bloquear, desligar adesão, suspender ou eliminar remove imediatamente a pessoa da comparação, incluindo cache e paginação. Sem outro amigo elegível, mostrar estado vazio e o resumo próprio, sem fingir uma competição de uma pessoa nem revelar quem optou por privacidade. Zero vitórias não torna um amigo inelegível se tem partidas competitivas declaradas.

### Participação e resultado: dois estados, um gesto quando possível

Os sinais atuais não chegam: aceitar uma sessão não confirma cada partida; criar/ter diário, avaliar, publicar, ser autor ou aparecer na lista também não confirma participação nem resultado. Não converter histórico automaticamente.

**Fluxo proposto:** no detalhe, um resumo «O que vou declarar» mostra o **jogo completo, data e hora no fuso indicado, modo, participantes já visíveis a quem tem acesso e o meu resultado explícito**, ou «Resultado não definido». Junto da ação: «Declaro que joguei esta partida e que o meu resultado acima está correto». Não declarar pontos, posições, duração ou os resultados dos outros; não são necessários a estas medidas. As escolhas **«Confirmar que joguei»** e **«Confirmar o meu resultado»** são distintas. Podem ser revistas juntas e guardadas num único gesto «Confirmar», sem dois ecrãs nem respostas da mesa. Pode confirmar-se apenas que se jogou. Se resultado desconhecido, permitir apenas participação; se cooperativo/solo, explicar que conta a partida, mas não as vitórias competitivas.

Ao registar/editar, oferecer as mesmas duas escolhas junto do Guardar, desmarcadas inicialmente e ligadas ao resumo que se está a guardar. Uma operação atómica guarda as escolhas explícitas e declara apenas por essa pessoa. Confirmar não ativa rankings. Não exigir confirmação para guardar, fechar diário ou continuar a usar a app, nem enviar pedidos repetidos à mesa.

**Privacidade junto da confirmação:** «Não publica avaliações, notas ou fotografias, nem dá acesso à partida privada. Só os teus totais poderão aparecer conforme a visibilidade que escolheste.» Resultados de outros participantes nunca são declarados em seu nome. A pré-visualização e a autorização da API só usam dados da partida a que já tenho acesso; o ranking não abre uma via de acesso nova.

Estados independentes: participação pendente / declarada / recusada; declaração de resultado ausente / válida / por rever, associada à revisão. Uma disputa tem ciclo próprio (aberta / resolvida / retirada) e não se confunde com esses estados. Confirmar resultado exige participação declarada.

### Partidas antigas: revisão explícita em lote

Acesso «Rever partidas antigas» na lista e na área pessoal. Escolher jogo/período e ver apenas partidas próprias ainda sem declaração ou com revisão pendente. Nenhuma selecionada inicialmente. Cada linha mostra jogo, data/hora e fuso, modo, participantes já autorizados, **o meu resultado concreto** e o efeito: «Conta partida + vitória», «Conta partida; empate», «Conta partida; resultado desconhecido» ou «Conta partida; solo/cooperativo». Título completo e detalhes roláveis, sem cortes.

1. Rever e marcar linhas, podendo escolher só «Confirmar que joguei» em cada uma. Atalho explícito «Selecionar as 8 desta página»; nunca seleciona páginas não vistas ou partidas que só correspondem a um filtro. Seleção mantém-se ao paginar, com contador visível e possibilidade de remover cada linha.
2. «Rever 8 selecionadas» abre a lista completa das linhas escolhidas, os resultados concretos e a indicação «8 participações · 6 resultados · 3 vitórias competitivas». O total sozinho não substitui os dados. O botão final é «Confirmar estas 8 partidas». Sem caixas pré-selecionadas, inferência por diário/sessão ou inclusão de partidas carregadas depois.
3. A confirmação envia IDs e revisões vistas, por pessoa autenticada, com chave idempotente. Limite proposto de 50 partidas por lote para revisão utilizável; há paginação, não é preciso abrir cada detalhe. Pré-validação/execução transacional: se alguma mudou, foi eliminada ou perdeu autorização, **nenhuma é confirmada**; destacar as linhas afetadas, conservar seleção válida e pedir nova revisão. Nunca guardar parcialmente sem o dizer.
4. Partidas contestadas ficam fora da ação combinada em lote: pode declarar-se participação, mas o resultado fica indisponível até correção e resolução explícita. Assim o lote não ultrapassa uma contestação.

Depois da confirmação, dar acesso a «Rever declarações» para retirar participação ou apenas resultado, individualmente ou por seleção explícita. Retirar participação retira o próprio resultado; retirar só resultado conserva quantidade. Não altera o diário, adesão ou visibilidade. A partida antiga entra no período da **data da partida**, não na data da confirmação. Não contar duplicados por diário, convite, repetição de pedido ou múltiplas declarações do mesmo registo.

### Alterações: quando pedir nova declaração

Só alterações efetivas, normalizadas, com impacto no que foi declarado. Guardar os mesmos valores, mudar idioma/fuso de apresentação ou editar campos privados não cria uma revisão de ranking.

| Alteração efetiva | Participação | Resultado / efeito |
| --- | --- | --- |
| Meu resultado ou resultado competitivo da mesa; vitória partilhada | Mantém-se | Nova revisão do resultado da mesa; invalida declarações de resultado de todos. Retira vitórias até nova declaração; não deduzir resultados de pontuações. |
| Adicionar/remover/substituir jogadores | Mantém-se para quem permanece; novos pendentes; removidos deixam de contar | Nova revisão; todos os resultados por redeclarar, porque muda a composição competitiva. Não exigir presença de quem foi removido para corrigir. Uma contestação já aberta não desaparece com essa remoção. |
| Jogo (`GameId`) | Por redeclarar para todos | Resultados por redeclarar; sai do agregado anterior. Corrigir o nome de catálogo do mesmo jogo não equivale a mudar GameId. |
| Modo (solo/cooperativo/competitivo) | Mantém-se | Resultados por redeclarar; recalcular elegibilidade de vitórias. |
| Data/hora efetiva da partida | Por redeclarar para todos | Resultados por redeclarar; não mover totais automaticamente para outro período. Uma mudança apenas de fuso de apresentação não invalida. |
| Pontos ou posições, sem mudar resultados explícitos | Mantém-se | Mantém-se: estas listas não usam pontos/posições e a declaração não os abrange. Se a edição mudar também o resultado explícito, aplica-se a primeira linha. |
| Notas, avaliações, fotografias, local, duração, publicação ou diário | Mantém-se | Mantém-se: não afetam estas medidas nem publicam conteúdo pela declaração. |
| Eliminação da partida | Deixa de contar | Deixa de contar em todas as listas. |

Mostrar antes de guardar uma alteração relevante: «Esta alteração retira [participações/resultados afetados] dos rankings até nova declaração». O autor pode declarar por si no mesmo Guardar, com o resumo novo explícito; nunca pelos outros. Toda a edição relevante valida revisão/concorrência. Mudanças de privacidade e relações filtram a comparação imediatamente, sem apagar declarações válidas.

### Contestação: criar, corrigir, resolver ou retirar

**Sem prazos, reafirmação ou arbitragem administrativa.** Um resultado contestado fica fora de «Mais vitórias» enquanto não houver correção e resolução explícita. A participação declarada continua em «Mais partidas» e no total N de partidas competitivas; o resultado não integra R. Um desacordo sem resolução pode deixar a vitória fora do ranking indefinidamente. Este é o limite assumido para a primeira versão; nunca se transforma silêncio, abandono ou passagem do tempo em concordância.

1. **Criar:** só uma conta ativa que seja participante registado dessa partida e já tenha acesso ao detalhe. Não exige amizade, adesão ou declaração anterior; alguém de fora não pode contestar a partir de um ranking. «Contestar resultado» mostra jogo, data, modo, jogadores e resultado concreto; pede motivo (resultado / modo / jogadores incorretos), com explicação e correção proposta opcionais, só para participantes autorizados. Antes de enviar, explica que os resultados dessa partida deixam de contar para vitórias. «Não joguei» é uma recusa pessoal distinta, sem suspender a mesa inteira.
2. **Efeito imediato:** abre uma contestação da partida, ligada à revisão contestada, e retira todos os resultados dessa partida de R e as respetivas vitórias de V. As participações declaradas e N mantêm-se. Invalidar declarações de resultado antigas; não as repor automaticamente. Outros motivos agregam-se à mesma contestação e cada pessoa responde apenas pelo seu. Amigos de fora só veem totais elegíveis, sem motivo, identidade ou contagem de disputas.
3. **Corrigir:** quem já tem permissão para editar pode guardar a correção de resultado, jogadores, modo ou outro campo relevante. Contestar não dá permissão de edição nova. Mostrar antes/depois aos participantes autorizados e guardar a revisão. Alterar a partida não resolve a contestação sozinho, nem a apaga ao remover um contestante.
4. **Resolver:** cada contestante vê os dados atuais e escolhe «A correção resolveu o problema» ou «O problema mantém-se». O motivo só fica resolvido por ação explícita do próprio contestante sobre a revisão corrigida. Com todos os motivos ativos resolvidos/retirados, a contestação fica encerrada. Depois, cada pessoa pode «Confirmar o meu resultado» atual; aceitar uma correção não declara o resultado nem a participação por outras pessoas. Uma nova edição relevante volta a invalidar declarações conforme a tabela, mesmo depois da resolução.
5. **Retirar por engano:** cada contestante pode escolher «Retirar a minha contestação», sem precisar de uma correção artificial. É uma retirada explícita da objeção, distinta de afirmar que houve correção. Se não houver outro motivo ativo, encerra-se a contestação; os resultados continuam a exigir nova confirmação individual. Não é permitido ao autor da partida retirar objeções alheias. Uma contestação legítima mantida exige correção e resolução; o autor não pode substituir esse percurso por reafirmação.
6. **Sem resolução:** o diário continua utilizável e a participação conta. Não há voto da maioria, decisão da administração, prazo de expiração, confirmação de toda a mesa nem ação para forçar a vitória de volta. Uma contestação pode permanecer aberta sem resposta. Bloquear, retirar adesão, eliminar uma conta ou remover um jogador não limpa a disputa nem restaura vitórias. Com vários motivos ativos, todos têm de ser explicitamente resolvidos/retirados; isto aplica-se apenas à partida contestada. Sem contestação, continuam a bastar as declarações individuais.

Na app, os detalhes e as ações de contestação aparecem apenas no detalhe da partida e na ajuda, não em cada linha do ranking. «Resultado por resolver» informa os participantes; a lista de amigos não revela dados da partida privada. Histórico mínimo de criação/correção/resolução/retirada, com controlo de concorrência para não resolver uma revisão que já mudou. Nenhum novo canal de moderação ou processo administrativo é proposto.

### Pessoas ausentes, eliminadas ou suspensas

| Situação | Efeito proposto |
| --- | --- |
| Nunca responde | Não entra com aquela partida em nome próprio. Não bloqueia as declarações dos outros; silêncio não é confirmação. |
| Abandona a app | Declarações válidas mantêm-se enquanto conta, adesão e amizade forem elegíveis; não exigir renovação periódica. Uma revisão posterior deixa os seus resultados pendentes. |
| Desliga rankings / deixa de ser amigo / bloqueia | Sai da comparação relevante. As declarações dos outros não dependem dela; nenhuma identidade ou agregado seu continua visível por cache. |
| Elimina a conta | Sai dos rankings e perde identificadores/declarações conforme a política de eliminação. Partidas preservadas no histórico dos restantes só contam se continuam válidas após a eliminação; nunca recriar dados removidos. Não há quórum a perder. |
| Fica suspenso | Não aparece nem pode declarar enquanto suspenso. Os restantes mantêm as próprias participações/resultados válidos. Ao terminar, reavaliar autorização, sem criar novas declarações. |
| Contestou e desaparece, elimina a conta ou fica suspenso | A contestação mantém-se por resolver, sem transformar ausência em acordo nem guardar dados pessoais apagados. Se não for possível corrigir e obter resolução/retirada explícita dos motivos ativos, as vitórias continuam fora; participações válidas dos restantes mantêm-se. Não há substituição pela administração. |
| Partida eliminada | Deixa de contar em todas as listas. |

A retenção de um estado mínimo de contestação por resolver sem identidade precisa de desenho explícito na futura migração/eliminação; não é autorização para conservar dados pessoais apagados. Se o fluxo existente eliminar a própria partida, prevalece a eliminação. Não prometer preservação de totais que dependam de registos removidos.

### Impacto para eventual implementação

| Área | Alteração necessária |
| --- | --- |
| API | Preferência de adesão; agregado autenticado por jogo, medida e período; amizade/bloqueios/suspensão em cada leitura; posição própria e empates calculados sobre toda a comparação antes de paginar; limites temporais e instante de referência. Comandos idempotentes individuais e de lote com revisão otimista/execução atómica; recusa/revogação, contestação por partida/revisão, correção e resolução/retirada autorizada de cada motivo. Nenhum prazo, reafirmação, tarefa automática de reposição ou arbitragem administrativa. Invalidar agregados em alterações, eliminação e privacidade; respostas não incluem dados das partidas de terceiros. Sem mudar AutoMapper. |
| Base de dados | Migração aditiva futura: preferência default Desligado; declaração de participação por pessoa/partida; revisão de resultado e declaração por pessoa/revisão; contestação da partida ligada à revisão, motivos e respetivas resoluções/retiradas explícitas, com histórico mínimo, timestamps e índices/unicidade. Nada se infere ou preenche nos registos antigos. Rever cascatas existentes de eliminação e retenção do estado de integridade. Começar por consultas agregadas indexadas, sem tabela de pontuação de habilidade nem job global. |
| App | Página do jogo → ranking com abas/períodos; adesão Desligado/Só eu/Amigos; uma explicação geral de totais privados e vitórias declaradas, com ajuda acessível quando necessária; destaque próprio, empates, zero, vazio, carregamento e erro com repetir. Faixa de declaração no detalhe e opção explícita junto do Guardar, resumo concreto de revisão, seleção/revisão de histórico em lote, contestação/correção/resolução/retirada apenas no detalhe e na ajuda, sem repetição nas linhas da lista. Texto ampliado em linhas com altura variável, lista rolável e sem cortar nomes; ações com área mínima de 44 pontos. |

Mesmo simplificada, a funcionalidade exige novos estados e regras transacionais; não é apenas ordenar os contadores atuais. A escolha de confiança foi aprovada e as cascatas/invalidações foram verificadas em DeviceTests com contas descartáveis. A implementação não autoriza publicação nem migrações noutros ambientes.

### Visual consolidado com a app atual

A proposta visual usa **os componentes atuais**, importados de `src/ui`: `ScreenHeader`, `ScreenScroll`, `Card`, `Row`, `Segmented`, `FilterChips`, `PrimaryButton`, `Disclosure` e os tokens de `theme.ts`. Fundo `#FBFBF8`, cartões brancos, destaque lavanda e verde para a pessoa/seleção; sem um tema creme paralelo ou cabeçalho inventado com o nome da marca. O desenho continua limitado a ficheiros de maquetas, sem rota ou funcionalidade na app.

A entrada é uma única linha «Rankings entre amigos» após o bloco **A tua experiência**, na área **Sobre** da página real do jogo (`GameDetailsScreen`). A captura renderiza esse ecrã e os seus componentes atuais com dados locais fictícios, acrescentando a linha apenas à cópia em memória da maqueta. Capa/placeholder, avaliações BGG/MeepleBoard, ficha, ações, descrição, experiência, Companhia, campanhas, durações, experiências, amigos e expansões conservam-se; não se substitui a página por um resumo novo. Há uma captura do topo e outra deslocada até à entrada. Não há chamadas à API nem utilização de contas preparadas.

As listas mostram filtros, número de pessoas, nomes, totais, posição própria destacada e empates. **Uma explicação geral**, acessível em «Como funciona», reúne privacidade, comparação com amigos próprios, declarações e elegibilidade. No ecrã normal basta «Os teus amigos elegíveis · Como funciona». Não repetir avisos de confiança em cada pessoa. «Visibilidade» e «Rever partidas antigas» são linhas de ação separadas, sem alterar os totais.

Linguagem: «Confirmar que joguei» e «Confirmar o meu resultado»; resultado ausente não é derrota. Os dois atos podem ser guardados juntos, mas têm escolhas independentes e um resumo concreto comum. Confirmar resultado exige participação confirmada ou a escolha explícita de a confirmar no mesmo gesto.

O caso de **texto ampliado a 1,35× e nomes compridos** usa o limiar atual `isLarge`: linhas com altura variável, nomes completos em várias linhas, totais numa segunda linha e filtros que se reorganizam. Não reduzir a letra para caber nem usar reticências nos nomes. A lista desloca-se para alcançar todas as pessoas; duas capturas mostram o topo e a continuação do mesmo exemplo. São renderizações WebKit dos componentes partilhados, não validação nativa de Dynamic Type ou VoiceOver.

### Opinião

Recomendo manter estas duas medidas simples, declarações individuais sem corroboração obrigatória e contestações resolvidas pela mesa. A perda de uma vitória sem resolução é um compromisso consciente, não um erro a contornar com prazo, reafirmação ou administração. Uma seleção explícita em lote dá utilidade ao histórico sem obrigar a abrir cada partida nem inventar confirmações. Esta revisão retira os mecanismos anteriores de sete dias e reafirmação, sem os substituir por novos. Rankings implementados apenas em DeviceTests; cartão concluído em DeviceTests e validação nativa pendente, sem repetir os testes do cartão.

## Extensão aprovada e implementada em DeviceTests: Amigos e Mundial

A [extensão Mundial e visibilidade Público](proposta-rankings-mundial.md) foi aprovada e implementada apenas em DeviceTests. Não converte preferências existentes nem confirma histórico automaticamente. [Resultado da validação e roteiro nativo pendente](validacao-rankings-mundiais-devicetests.md). Conservam-se as maquetas aprovadas e os limites dos resultados autodeclarados.
