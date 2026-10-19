# Cartão de partida e rankings entre amigos — proposta revista, 19/10/2026

**Estado atual: cartão implementado localmente em DeviceTests no âmbito abaixo; validação nativa e metadados de uma exportação real ainda pendentes. Rankings continuam apenas em proposta, sem autorização de implementação.** Não há migrações novas. Ver [verificação e roteiro manual](validacao-cartao-devicetests.md). A implementação atual prevalece sobre as alternativas visuais descritas como futuras neste documento. As maquetas recuperadas da pasta temporária foram revistas; [ver composição revista, editor único e casos extremos](mockups/cartao-rankings/refinamento-v2/proposta.html). São exemplos fictícios, não capturas de contas de validação.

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

## Rankings: só entre amigos, depois do lançamento

Entrada na página do jogo. Duas listas separadas, **Mais partidas** e **Mais vitórias**. Períodos: **30 dias**, **Este ano** (inicial), **Sempre**. Usar a data da partida, não a data da confirmação: 30 dias móveis até agora; este ano desde 1 de janeiro no fuso da conta; limites calculados de forma consistente pela API e apresentados na app. Sem mundial, habilidade, recordes ou taxas nesta versão.

**Os sinais atuais são insuficientes.** `MatchPlayer` tem resultado/pontuação/posição mas não confirmação individual versionada. Aceitar uma sessão confirma presença prevista nessa sessão, não participação em todas as suas partidas. Ter/criar um diário, avaliar, publicar ou registar a partida não equivale a confirmar o resultado. Não converter registos antigos automaticamente em confirmações.

### Confirmação explícita simples — possibilidade futura, por decidir

No detalhe: «Jogaste esta partida?» → **Joguei / Não joguei**. Em separado, mostrar o resumo do resultado de todos os participantes e **Confirmar resultado / Há um erro**. Pode haver «Confirmar ambos», desde que diga claramente que confirma participação e aquele resumo; são dois estados guardados, não um consentimento implícito. Cada pessoa só confirma por si. Sem notificações insistentes ou aceitação em lote por sessão.

- **Participação:** pendente, confirmada ou recusada; revogável. Conta uma vez por pessoa e partida em «Mais partidas», mesmo sem resultado. Inclui **solo, cooperativo e competitivo**, com essa informação visível na explicação da lista.
- **Resultado:** pendente, confirmado ou contestado, ligado a uma **revisão do resultado**. Regista quem confirmou e quando. Participação e resultado são independentes; confirmar resultado requer participação confirmada.
- **Competitivo em Mais vitórias — possibilidade em avaliação:** para cada pessoa a contar, exige-se a sua participação e o seu resultado explicitamente confirmados, mais **pelo menos um outro participante distinto** que confirmou participação e o resumo completo da mesma revisão. Não basta duas pessoas terem confirmado se a pessoa cuja vitória se quer contar não confirmou. Não se exige resposta de todos; qualquer contestação explícita ao resultado suspende a elegibilidade da partida para vitórias até resolução e nova revisão confirmada. Resultado individual explícito `Win` conta uma vitória; vitória partilhada explícita conta uma para cada vencedor. Empate, derrota ou desconhecido não contam como vitória. Mostrar «V vitórias em N partidas com resultado confirmado», incluindo derrotas/empates no N.
- **Modos separados:** nesta primeira versão, «Mais vitórias · Competitivo» é a única lista de vitórias. Solo e cooperativo ficam fora dela, incluindo o denominador; não se misturam objetivos pessoais/equipa com vitórias sobre adversários. Listas próprias futuras exigem decisão separada. Modo desconhecido não entra em vitórias.
- **Edições:** mudar resultado, pontuação, posição ou modo cria nova revisão e invalida todas as confirmações de resultado. Vitórias saem imediatamente até reconfirmação; participação pode manter-se. Alterar jogo, data ou participantes exige também reconfirmar participação, porque muda a própria partida/atribuição ao período; os agregados são recalculados. Não invalidar por alterar uma nota privada.
- **Recusa/contestação:** retira a elegibilidade correspondente, mostra «A aguardar confirmação» ou «Resultado por rever», sem expor a amigos quem contestou. Partida eliminada deixa de contar. Nenhuma correção reescreve o histórico de confirmações.

### Compromisso de confirmação: disponibilidade e confiança

A exigência anterior de confirmação de todos era demasiado restritiva para um diário de partidas presenciais. Numa mesa de seis pessoas, uma única pessoa que nunca responde mantém a partida inteira fora de «Mais vitórias», mesmo que as outras cinco tenham confirmado. Abandonar a app teria o mesmo efeito para resultados pendentes; qualquer correção posterior voltaria a exigir essa pessoa. Esperar não prova concordância. Não recomendo converter silêncio em aceitação após um prazo.

| Regra possível | Vantagem | Custo |
| --- | --- | --- |
| Todos confirmam | Maior acordo declarado da mesa | Um ausente bloqueia todos; favorece mesas pequenas/ativas; não elimina conluio. |
| **Pessoa em causa + outro participante confirmam a mesma revisão** | Não deixa uma mesa grande dependente de todos; mantém uma segunda confirmação | Duas pessoas podem combinar resultados falsos; não é arbitragem nem prova independente. **Possibilidade para amigos, por decidir.** |
| Só a própria pessoa declara o resultado | Abrange quase todo o histórico legítimo | Resultado sem corroboração. Poderia chamar-se «vitórias declaradas», mas não deve misturar-se numa lista apresentada como confirmada. Não é a escolha recomendada nesta revisão. |

**Casos concretos desta possibilidade futura:**

- **Nunca responde:** não confirma a própria participação e não entra por essa partida. Não bloqueia as restantes pessoas se a condição de duas confirmações estiver satisfeita para cada vitória. «Mais partidas» só depende da confirmação pessoal; não exige consenso do grupo.
- **Abandona a app sem eliminar conta:** as confirmações explícitas já feitas mantêm validade para a mesma revisão, mesmo sem abrir a app de novo. Uma alteração posterior invalida-as; se ninguém mais disponível confirmar a nova revisão, a vitória fica pendente. Não se reaproveita uma confirmação antiga para um resultado novo.
- **Elimina a conta:** sai do ranking e perde qualquer visibilidade. A proposta conservadora é remover as confirmações ligadas à conta, recalcular o quórum e **não** reduzir automaticamente o mínimo. Se ainda existirem a própria pessoa e outro confirmante elegível, a vitória dos restantes mantém-se; se ficarem sem a segunda confirmação, sai da contagem e fica por confirmar no histórico do próprio. Não guardar identidade ou um aval anónimo persistente sem uma política de retenção aprovada. A eliminação dos dados pessoais e a retenção da partida dos restantes têm de seguir as regras existentes; esta proposta não autoriza alterá-las.
- **Participação recusada:** não é simples silêncio. A composição da mesa precisa de correção pelo responsável; a partida deixa de ser elegível para vitórias enquanto se resolve, evitando contar contra alguém que diz não ter jogado. Corrigir a lista cria nova revisão e exige as confirmações aplicáveis.
- **Resultado contestado:** suspender vitórias da partida até haver correção ou resolução explícita. A pessoa que contesta não é identificada aos amigos pelo ranking. Um pedido legítimo de correção não deve ser vencido por maioria silenciosamente.
- **Resultado antigo legítimo, só uma pessoa ativa:** permanece no diário e nas estatísticas pessoais segundo as suas regras atuais, mas não entra em «Mais vitórias confirmadas» sem segunda confirmação. Mostrar ao próprio «X resultados por confirmar» e um acesso ao detalhe; não mostrar pendências dos amigos nem fingir zero vitórias jogadas. Nenhuma regra de confirmação consegue provar esse passado sem evidência adicional.

O estado vazio passa a explicar «Ainda não há vitórias com duas confirmações neste período», com alternativa para «Mais partidas», sem ocultar a existência do diário pessoal. Não enviar lembretes repetidos nem criar aprovações automáticas para povoar o ranking. A segunda confirmação é da mesma mesa, não de um amigo qualquer. Essa pessoa não precisa de aderir ao ranking nem de ser amiga de quem consulta; confirmar não autoriza exposição. O ranking não identifica quem confirmou. Um bloqueio retira pessoas da comparação, mas não revoga por si uma confirmação factual; eliminação/revogação seguem as regras acima. A lista continua limitada a amigos que aderiram e aos modos definidos; a adesão a rankings e a confirmação de partidas permanecem decisões separadas.

Este quórum reduz o risco de listas vazias sem dar uma garantia antifraude. Entre amigos, aceito esse compromisso para uma lista com nome honesto e totais visíveis. Não usaria estes números para prémios, ranking mundial ou pontuação de habilidade. Não recomendo um limite diário arbitrário que descarte partidas legítimas.

**Impacto da simplificação:** mantém as tabelas de confirmação/revisão e a privacidade já propostas; não elimina esse trabalho. A API passa a calcular elegibilidade por pessoa e revisão em vez de unanimidade, com suspensão por recusa/contestação e recálculo em eliminação/revogação/edição. A app explica «tu + outra pessoa», mostra pendências apenas ao próprio e suporta estados de perda de confirmação. Índices/consultas e testes devem cobrir especialmente exclusão de conta, versões concorrentes e invalidação dos agregados. Nenhuma migração ou alteração de dados foi executada.

### O que significa «Só eu»

Definição separada da comunidade, com **Desligado** por omissão, **Só eu** e **Amigos**; sem «Público» nesta fase.

| Minha escolha | Comparação que posso consultar | Quem me vê |
| --- | --- | --- |
| Desligado | Sem ranking pessoal; convite a ativar | Ninguém |
| Só eu | Eu + amigos aceites cuja escolha seja Amigos | Só eu |
| Amigos | Eu + amigos aceites cuja escolha seja Amigos | Meus amigos que ativaram Só eu ou Amigos |

Um amigo em «Só eu» ou «Desligado» não entra na minha lista, no total comparado ou no cálculo da minha posição. Nunca vejo a posição privada dele, nem um lugar vazio que revele que existe. «Só eu» não dá acesso extra aos dados dos outros. Cada comparação é pessoal e pode ter posições diferentes das vistas por outro amigo.

Vejo apenas nome/avatar já permitidos pelo perfil, posição e os totais agregados elegíveis por jogo/período. Não há acesso às partidas, datas, adversários, pontuações, diários ou resultados individuais dos amigos através do ranking. A adesão a «Amigos» deve explicar que os totais incluem também partidas privadas, sem as abrir. Confirmar uma partida não altera a sua visibilidade. Amigos sem totais elegíveis ficam fora; eu posso ver «0 · Sem posição». Sem outro amigo elegível, mostrar estado vazio explicativo.

Amizades têm de estar aceites. Bloqueio em qualquer sentido, suspensão, eliminação e retirada da adesão removem a pessoa da comparação imediatamente, inclusive caches e respostas paginadas. Não mostram vestígios ou contagens de pessoas ocultas. O resultado confirmado de uma partida só continua a contar para os restantes se o quórum definido acima se mantiver, sem revelar a pessoa removida. Toda a autorização é na API.

Empates no total partilham posição **1, 2, 2, 4**; ordenar dentro do empate por nome e identificador estável apenas para apresentação. Linha própria destacada, mesmo fora da primeira página, calculada sobre a mesma comparação e filtros. Mostrar o tamanho da comparação visível.

### Impacto adicional para uma implementação futura

| Área | Trabalho necessário |
| --- | --- |
| API | Autorização por participante; comandos idempotentes para confirmar/recusar/revogar e contestar por revisão, com controlo de concorrência; revisão/invalidação transacional nas edições; preferência de adesão; consultas agregadas por jogo/período com amizade/bloqueios, empates e posição própria; invalidação de caches e testes de privacidade. Sem alterações ao AutoMapper nesta proposta. |
| Base de dados | Migração aditiva para preferência (default Desligado), confirmações de participação por pessoa/partida, revisões do resultado e respetivas confirmações/auditoria, timestamps e índices. Unicidade por pessoa/partida/revisão. Sem preencher confirmações históricas por inferência; rever retenção/eliminação em cascata e agregados antes de autorizar. |
| App | Privacidade/adesão com explicação; dois atos de confirmação no detalhe e resumo revisto, estados pendentes/erro/revogação, tratamento de revisão concorrente; página do jogo → listas/filtros, posição própria, empates e vazios. Sem expor o diário como evidência. |

## Opinião sobre a primeira versão

Começaria pelo cartão 9:16 sem capa, pontuações desligadas, fundo MeepleBoard e editor único; a fotografia opcional cabe na proposta mas traz revisão de privacidade e contraste. Adiaria formatos adicionais. A numeração cronológica é útil como escolha pessoal, com cálculo completo e estável.

Para os rankings, a confirmação da pessoa em causa e de outro participante da mesma mesa, sobre a mesma revisão e sem contestações, continua como possibilidade futura a avaliar em vez de unanimidade, não uma regra aprovada para implementação. Continuam em proposta. Já não são apenas uma consulta sobre os dados atuais: precisam de confirmação explícita e versionada. Faria primeiro esse mecanismo e a privacidade, e só depois «Mais partidas» e «Mais vitórias · Competitivo», entre amigos. A proposta anterior subestimava este custo e confundia aceitação de sessão/diário com confirmação. Não recomendo implementá-los antes do lançamento.
