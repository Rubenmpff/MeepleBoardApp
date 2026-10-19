# Cartão de partida e rankings entre amigos — proposta revista, 19/10/2026

**Estado: proposta para revisão, sem autorização de implementação.** Não há alterações funcionais, migrações ou dados novos. As maquetas recuperadas da pasta temporária foram revistas; [ver ecrãs à escala do iPhone e imagem final](mockups/cartao-rankings/proposta.html). São exemplos fictícios, não capturas de contas de validação.

A preparação de integração e QA mantém os seus limites: API para `develop` (publicação automática em QA), app para `main`. Esta proposta não autoriza integração, publicação ou mudanças BGG. A bateria anterior (11 suites, 31 verificadores, 403 testes e TypeScript) não foi repetida para documentação/metadados. O roteiro do iPhone continua separado; não se recriam nem removem dados.

## Cartão: primeira versão recomendada

Acesso **Partilhar** no detalhe de uma partida em que participo → pré-visualização → escolhas → folha de partilha do sistema. Uma imagem **9:16**, desenhada no telemóvel, sem publicação na comunidade e sem tornar o histórico público. O ficheiro temporário deve ser libertado quando deixar de ser necessário, incluindo cancelamento/erro, sem o apagar enquanto a folha ainda o usa.

| Elemento | Por omissão | Regra |
| --- | --- | --- |
| Nome do jogo e marca MeepleBoard | Ligados | Sem capa até confirmação dos direitos de exportação. |
| Meu resultado | Ligado | Só resultado explícito. Desconhecido mostra «Resultado não definido»; pode desligar-se. |
| Pontuações | **Desligadas** | Ativar permite «Só a minha» (escolha inicial) ou «Todos, sem nomes». Só valores existentes; zero é pontuação válida. |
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

Quando se escolhem todos os valores, os outros são «Jogador A», «Jogador B»… pela ordem da lista da partida, omitindo-me da atribuição das letras. Usam marcadores neutros sem iniciais. A posição de «Tu» mantém a ordem da lista. Sem ordem estável disponível no contrato, será necessário fornecê-la; nunca substituir por classificação. Resultados por linha só quando explícitos.

**Fotografia:** aviso «Confirma que esta fotografia não mostra outras pessoas nem dados pessoais. Revê o enquadramento antes de partilhar.» O cartão deve permitir voltar/cancelar; não promete deteção automática. A versão sem fotografia continua sempre disponível. Mesmo valores anónimos podem permitir reconhecer o grupo: esse aviso acompanha a opção de todos os valores, com acesso imediato a «Só a minha».

Antes de implementar/aprovar a exportação: verificar direitos das capas (até lá, sem capa), contraste com fotografia e texto ampliado, estados acima e ficheiro **realmente exportado pelo iPhone** com ImageIO (`MeepleBoardApi/tools/DeviceTestApi/image-metadata.swift`), incluindo GPS, EXIF, XMP e outros metadados. Uma captura da maqueta não valida a exportação. Reutilizar a captura/partilha local existente é uma hipótese técnica a validar.

## Rankings: só entre amigos, depois do lançamento

Entrada na página do jogo. Duas listas separadas, **Mais partidas** e **Mais vitórias**. Períodos: **30 dias**, **Este ano** (inicial), **Sempre**. Usar a data da partida, não a data da confirmação: 30 dias móveis até agora; este ano desde 1 de janeiro no fuso da conta; limites calculados de forma consistente pela API e apresentados na app. Sem mundial, habilidade, recordes ou taxas nesta versão.

**Os sinais atuais são insuficientes.** `MatchPlayer` tem resultado/pontuação/posição mas não confirmação individual versionada. Aceitar uma sessão confirma presença prevista nessa sessão, não participação em todas as suas partidas. Ter/criar um diário, avaliar, publicar ou registar a partida não equivale a confirmar o resultado. Não converter registos antigos automaticamente em confirmações.

### Confirmação explícita simples

No detalhe: «Jogaste esta partida?» → **Joguei / Não joguei**. Em separado, mostrar o resumo do resultado de todos os participantes e **Confirmar resultado / Há um erro**. Pode haver «Confirmar ambos», desde que diga claramente que confirma participação e aquele resumo; são dois estados guardados, não um consentimento implícito. Cada pessoa só confirma por si. Sem notificações insistentes ou aceitação em lote por sessão.

- **Participação:** pendente, confirmada ou recusada; revogável. Conta uma vez por pessoa e partida em «Mais partidas», mesmo sem resultado. Inclui **solo, cooperativo e competitivo**, com essa informação visível na explicação da lista.
- **Resultado:** pendente, confirmado ou contestado, ligado a uma **revisão do resultado**. Regista quem confirmou e quando. Participação e resultado são independentes; confirmar resultado requer participação confirmada.
- **Competitivo em Mais vitórias:** só após todos os participantes registados confirmarem participação e a mesma revisão do resultado; pelo menos duas pessoas distintas. Resultado individual explícito `Win` conta uma vitória; vitória partilhada explícita conta uma para cada vencedor. Empate, derrota ou desconhecido não contam como vitória. Mostrar «V vitórias em N partidas com resultado confirmado», incluindo derrotas/empates no N.
- **Modos separados:** nesta primeira versão, «Mais vitórias · Competitivo» é a única lista de vitórias. Solo e cooperativo ficam fora dela, incluindo o denominador; não se misturam objetivos pessoais/equipa com vitórias sobre adversários. Listas próprias futuras exigem decisão separada. Modo desconhecido não entra em vitórias.
- **Edições:** mudar resultado, pontuação, posição ou modo cria nova revisão e invalida todas as confirmações de resultado. Vitórias saem imediatamente até reconfirmação; participação pode manter-se. Alterar jogo, data ou participantes exige também reconfirmar participação, porque muda a própria partida/atribuição ao período; os agregados são recalculados. Não invalidar por alterar uma nota privada.
- **Recusa/contestação:** retira a elegibilidade correspondente, mostra «A aguardar confirmação» ou «Resultado por rever», sem expor a amigos quem contestou. Partida eliminada deixa de contar. Nenhuma correção reescreve o histórico de confirmações.

Isto acrescenta fricção e permite que uma pessoa impeça a contagem de vitórias; é uma escolha de confiança para esta proposta, não prova antifraude. Conluio entre amigos continua possível. Não recomendo um limite diário arbitrário que descarte partidas legítimas.

### O que significa «Só eu»

Definição separada da comunidade, com **Desligado** por omissão, **Só eu** e **Amigos**; sem «Público» nesta fase.

| Minha escolha | Comparação que posso consultar | Quem me vê |
| --- | --- | --- |
| Desligado | Sem ranking pessoal; convite a ativar | Ninguém |
| Só eu | Eu + amigos aceites cuja escolha seja Amigos | Só eu |
| Amigos | Eu + amigos aceites cuja escolha seja Amigos | Meus amigos que ativaram Só eu ou Amigos |

Um amigo em «Só eu» ou «Desligado» não entra na minha lista, no total comparado ou no cálculo da minha posição. Nunca vejo a posição privada dele, nem um lugar vazio que revele que existe. «Só eu» não dá acesso extra aos dados dos outros. Cada comparação é pessoal e pode ter posições diferentes das vistas por outro amigo.

Vejo apenas nome/avatar já permitidos pelo perfil, posição e os totais agregados elegíveis por jogo/período. Não há acesso às partidas, datas, adversários, pontuações, diários ou resultados individuais dos amigos através do ranking. A adesão a «Amigos» deve explicar que os totais incluem também partidas privadas, sem as abrir. Confirmar uma partida não altera a sua visibilidade. Amigos sem totais elegíveis ficam fora; eu posso ver «0 · Sem posição». Sem outro amigo elegível, mostrar estado vazio explicativo.

Amizades têm de estar aceites. Bloqueio em qualquer sentido, suspensão, eliminação e retirada da adesão removem a pessoa da comparação imediatamente, inclusive caches e respostas paginadas. Não mostram vestígios ou contagens de pessoas ocultas. O resultado confirmado de uma partida pode continuar a contar para os restantes, sem revelar a pessoa removida. Toda a autorização é na API.

Empates no total partilham posição **1, 2, 2, 4**; ordenar dentro do empate por nome e identificador estável apenas para apresentação. Linha própria destacada, mesmo fora da primeira página, calculada sobre a mesma comparação e filtros. Mostrar o tamanho da comparação visível.

### Impacto adicional para uma implementação futura

| Área | Trabalho necessário |
| --- | --- |
| API | Autorização por participante; comandos idempotentes para confirmar/recusar/revogar e contestar por revisão, com controlo de concorrência; revisão/invalidação transacional nas edições; preferência de adesão; consultas agregadas por jogo/período com amizade/bloqueios, empates e posição própria; invalidação de caches e testes de privacidade. Sem alterações ao AutoMapper nesta proposta. |
| Base de dados | Migração aditiva para preferência (default Desligado), confirmações de participação por pessoa/partida, revisões do resultado e respetivas confirmações/auditoria, timestamps e índices. Unicidade por pessoa/partida/revisão. Sem preencher confirmações históricas por inferência; rever retenção/eliminação em cascata e agregados antes de autorizar. |
| App | Privacidade/adesão com explicação; dois atos de confirmação no detalhe e resumo revisto, estados pendentes/erro/revogação, tratamento de revisão concorrente; página do jogo → listas/filtros, posição própria, empates e vazios. Sem expor o diário como evidência. |

## Opinião sobre a primeira versão

Começaria pelo cartão 9:16 sem capa, pontuações desligadas e fundo MeepleBoard; a fotografia opcional cabe na proposta mas traz revisão de privacidade e contraste. Adiaria formatos adicionais. A numeração cronológica é útil como escolha pessoal, com cálculo completo e estável.

Os rankings já não são apenas uma consulta sobre os dados atuais: precisam de confirmação explícita e versionada. Faria primeiro esse mecanismo e a privacidade, e só depois «Mais partidas» e «Mais vitórias · Competitivo», entre amigos. A proposta anterior subestimava este custo e confundia aceitação de sessão/diário com confirmação. Não recomendo implementá-los antes do lançamento.
