# Rankings por jogo: Amigos e Mundial

Regras aprovadas e implementadas apenas em DeviceTests, 19/10/2026. [Resultado e limites da validação](validacao-rankings-mundiais-devicetests.md). As maquetas abaixo registam a composição aprovada; não são capturas nativas. Nenhuma preferência existente foi convertida automaticamente para Público. [Maquetas iPhone 402 × 874](mockups/rankings-mundial/proposta.html), com componentes da app e dados fictícios, sem rede. Não são testes nativos.

## Âmbito mínimo recomendado

Uma entrada «Rankings» depois de «A tua experiência», mantendo a página do jogo. No destino: âmbito Amigos / Mundial, medida Mais partidas / Mais vitórias e períodos 30 dias / Este ano / Sempre. Amigos inicial, sem mudar silenciosamente para Mundial quando não existem amigos. O Mundial permite consultar apenas agregados de pessoas que escolheram Público; sem navegação para partidas ou perfis privados, procura de pessoas, prémios ou classificação de habilidade nesta extensão.

Consultar não exige publicar: Só eu e Amigos podem consultar Mundial, mas não entram nessa lista. Desligado mantém os rankings desativados até escolha explícita de outra opção. A linha própria, quando privada, aparece separada como «Só para ti · fora do Mundial», sem posição pública. Não atribuir uma posição que sugira adesão. Pode haver zero totais ou lista vazia; nunca substituir amigos por desconhecidos automaticamente.

## Visibilidade global e consentimento

| Opção | Quem pode consultar os meus agregados |
| --- | --- |
| Desligado | Ninguém; rankings desativados. |
| Só eu | Só eu; posso consultar amigos elegíveis e Mundial sem aparecer aos outros. |
| Amigos | Eu e amigos aceites elegíveis; não apareço no Mundial. |
| Público | Pessoas autenticadas na app, incluindo desconhecidos; apareço em Amigos e Mundial quando elegível. |

Nenhuma preferência existente muda automaticamente. Público só fica ativo após selecionar, ler o alcance e tocar em «Guardar como Público». Cancelar preserva a preferência anterior. Adesão não declara participações nem resultados antigos: continua a ser necessária revisão explícita, individual ou em lote.

O aviso antes de guardar explica que a escolha vale para TODOS os jogos: revela jogos praticados e totais por jogo/período, mesmo derivados de partidas privadas. Mostra nome de apresentação atual, posição, partidas e, em Mais vitórias, vitórias, partidas competitivas e quantidade com resultado elegível. Não publica email, identificadores de conta utilizáveis fora do contrato, localização, datas individuais, adversários, avaliações, notas, fotografias das partidas ou links para detalhes privados. Para minimizar a divulgação, esta primeira extensão não mostra a imagem de perfil, como nas maquetas. O endpoint público devolve só esta projeção mínima, não o objeto de utilizador completo. Sem páginas anónimas/indexação nesta proposta.

Recuar de Público retira a pessoa de novas consultas, invalida caches e limpa as listas visíveis após atualização; não apaga as declarações próprias. Não se promete recuperar capturas ou cópias feitas por terceiros. A visibilidade de rankings não abre o perfil geral ou a partida.

## Medidas e comparação

Mais partidas: participação declarada, todos os modos, incluindo solo e cooperativo. Mais vitórias: apenas competitivo, vitória explícita individual ou partilhada e declaração atual elegível, sem contestações abertas. Empate, derrota e resultado desconhecido não são vitórias. Não inferir pelo valor da pontuação. Mostrar N partidas competitivas e R com resultado declarado, para não confundir ausência de resultado com derrota.

Mundial usa UTC para limites iguais entre observadores; Amigos conserva o fuso escolhido. Mantêm-se intervalos, empates 1,2,2,4, paginação e destaque próprio. O total de partidas não desempata vitórias. Habilidade continua fora: nem vitórias absolutas nem volume permitem concluir habilidade ou força dos adversários.

Em Amigos, cada pessoa compara-se com os seus próprios amigos aceites que partilham em Amigos ou Público. Em Mundial, compara-se com pessoas que escolheram Público. A posição mundial é calculada sobre TODOS os participantes públicos ativos elegíveis para o jogo, medida e período, antes de aplicar bloqueios. A mesma pessoa tem a mesma posição para todos os observadores no mesmo estado dos dados. Depois, o servidor omite reciprocamente as pessoas bloqueadas e os seus dados, sem renumerar: podem aparecer posições 1, 3, 3, 5. Não mostrar linhas vazias, nomes, totais, identificadores, motivos ou contagem de pessoas ocultas. Público também permite aparecer em Amigos aos amigos aceites elegíveis, respeitando bloqueios. Em Amigos mantém-se o cálculo sobre a comparação própria de cada pessoa, por isso as posições entre amigos podem diferir.

### Limitação concreta de privacidade da posição estável

Os saltos revelam indiretamente que existem posições não apresentadas e podem permitir estimar quantas pessoas têm totais superiores ou iguais, sobretudo combinando posições, empates, filtros e momentos diferentes. Um salto também pode resultar de empates: não identifica por si só um bloqueio. Contudo, alguém que já conheça os totais de uma pessoa pode cruzar esses dados e inferir a sua presença ou atividade. Uma conta alternativa ou uma captura anterior pode ainda permitir identificar quem falta. Não é possível garantir simultaneamente posição global exata e ocultação completa da influência de pessoas bloqueadas. O bloqueio garante omissão direta da identidade e dos totais; não garante anonimato contra inferência. Sem contagens globais, marcadores de ocultação, posição anterior/seguinte ou comparação específica com pessoas bloqueadas, reduz-se a divulgação adicional, mas não se elimina esta limitação. Esta é a contrapartida expressa da posição mundial estável.

Estável significa independente do observador e dos seus bloqueios, não congelada no tempo: declarações, correções, contestações, adesão/revogação pública, suspensão, eliminação e mudança do período podem alterar posições legitimamente. Paginação usa uma revisão comum do ranking; se a elegibilidade mudar, invalida e atualiza a consulta, sem servir dados entretanto revogados.

## Bloqueios, contas e contestações

Bloqueio em qualquer sentido oculta reciprocamente identidade e agregados em ambos os âmbitos, inclusive procura e paginação. Em Mundial, calcular primeiro a posição global (RANK por total, nunca DENSE_RANK nem desempate por partidas), depois filtrar as linhas autorizadas. Não devolver ao cliente linhas ocultas nem o total global de pessoas; usar paginação opaca por linhas visíveis, sem páginas vazias causadas só por bloqueios. Em Amigos, filtrar os bloqueios antes do cálculo da posição. O resumo do próprio público mantém a posição global; o resumo de quem não escolheu Público fica separado e sem posição mundial. Contas suspensas ou eliminadas saem dos dois âmbitos. Mudanças de amizade afetam Amigos; não revogam Público. Mudar a visibilidade afeta consultas futuras imediatamente, incluindo caches.

Aparecer no Mundial não permite contestar partidas de desconhecidos. Só um participante registado da MESMA partida pode contestar o resultado, mesmo sem amizade aceite. O acesso vem da participação, nunca da lista mundial. A contestação usa o percurso privado existente; não revela a partida ou a identidade do contestante na lista. Sem comentários ou mensagens a partir do ranking.

Não acrescentar confirmação de toda a mesa, prazo, reafirmação ou arbitragem administrativa. Correções relevantes invalidam declarações como hoje; resultado contestado não conta nas vitórias até correção e resolução explícita de todas as objeções aplicáveis. Participação declarada continua a contar. Retirar uma objeção por engano continua possível pelo seu autor. Bloquear ou desfazer amizade não resolve nem apaga uma objeção. Suspensão ou eliminação do contestante não restaura automaticamente uma vitória: preservar apenas o estado mínimo de integridade, sem dados de perfil; uma disputa pode permanecer sem resolução. O percurso por participante não deve ganhar acesso novo a dados privados por causa do Mundial; bloqueio pode impedir interação e deixar a disputa pendente.

## Limites dos dados declarados

O público amplia o incentivo a inventar partidas, duplicar registos, declarar vitórias falsas ou usar contas combinadas. Não participantes não conseguem verificar nem contestar esses registos; a ausência de contestação não prova legitimidade. Mostrar uma única explicação na lista: «Totais declarados pelos utilizadores. Não medem habilidade.» Em «Como funciona», explicar que não são resultados verificados, sem selo de certificação. Volume favorece quem regista/joga mais; adversários e modos competitivos podem ser muito diferentes. Sem prémios, reputação, recomendações de habilidade ou promessa de ranking desportivo. Não acrescentar um sistema de denúncias/arbitragem nesta extensão. Se essa confiança for necessária, recomendo adiar o Mundial, em vez de apresentar os atuais sinais como verificação.

## Impacto aprovado da extensão

- API: âmbito explícito no contrato, valor Público com consentimento validado no servidor, projeção mínima de perfil, posição mundial global independente do observador, filtragem de bloqueios depois do RANK e paginação opaca apenas das linhas visíveis; Amigos mantém cálculo dependente do observador. Limitar paginação e frequência de leitura para reduzir recolha em massa; autenticação não impede cópias. Não modificar os endpoints privados de partidas para alimentar listas públicas.
- Base de dados: migração aditiva para suportar Público e registar instante/versão do consentimento, sem migrar ninguém para público; rever constraints do valor atual. Índices de agregação e plano SQL para leitura global, com comparação de custos e eventual cache apenas após medição. Reutilizar declarações/contestações e as regras de revisão existentes; não criar confirmação mundial paralela. Garantir invalidação após visibilidade, bloqueios, estado de conta e alterações relevantes.
- App: renomear entrada para Rankings; seletor de âmbito acima da medida; quarta opção de visibilidade e aviso contextual antes de guardar; estados de consulta privada, não adesão, vazio, erro e posição própria fora da página. Mesmos componentes, cores e navegação. Nomes quebram em linhas; texto maior cresce e rola, sem reticências obrigatórias.
- Verificação futura: matriz de quatro visibilidades × dois âmbitos, bloqueios nos dois sentidos, suspensão/eliminação, revogação com cache/paginação, ausência de acesso a detalhes privados, contestações sem amizade, posição mundial idêntica entre observadores no mesmo estado, saltos com bloqueios e empates, paginação sem dados ocultos, resumo privado sem posição, concorrência e custo SQL. O relatório de validação distingue os casos automáticos já executados da validação nativa pendente.

Recomendação: se se avançar, limitar a extensão a consulta autenticada por jogo e adesão pública explícita, com os mesmos totais declarados e sem novos mecanismos sociais. O Mundial será uma lista informal de registos, com maior risco de abuso que Amigos; manter Amigos como entrada inicial e explicar esse limite antes de aderir publicamente.
