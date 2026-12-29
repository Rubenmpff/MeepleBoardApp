# Funcionalidades implementadas

O que a app faz hoje, por área, em `integracao/2026-10`. As regras do servidor estão em `MeepleBoardApi/docs/regras-de-negocio.md`. O que falta validar no iPhone, o que está aprovado e por fazer, as propostas e os defeitos conhecidos estão em [pendencias-funcionais.md](pendencias-funcionais.md).

Tudo foi desenvolvido e verificado no DeviceTests. Nada está em QA nem em produção.

## Entrada e conta

- Boas-vindas com Entrar, Criar conta e os documentos legais em vigor (do servidor, por versão; nada antes de serem publicados).
- Criar conta: nome de utilizador, email, palavra-passe e confirmação, mostrar e ocultar, aceitação obrigatória dos Termos e da Privacidade. Erros mostrados um de cada vez, em avisos temporários.
- Entrar com «Manter sessão iniciada»; erros no campo; reenvio da confirmação de email; «Confirma o teu email» depois do registo; recuperar (pedido aceite no próprio ecrã) e definir nova palavra-passe por ligação `meepleboard://`. Não há início de sessão com redes sociais.
- Conta suspensa: mensagem com a data de fim e indicação do apoio (sem endereço ainda).
- Eliminar conta (Definições › Eliminar conta): resumo do que é apagado e do que fica sem nome, avisos de sessões e campanhas afetadas, escolha do novo gestor de cada campanha, palavra-passe (com recuperação que regressa ao ecrã), confirmação final, limpeza dos dados locais.

## Início

- Sessão a decorrer, com «Registar partida aqui» e «Abrir»; sem ela, «Registar partida» como ação principal.
- «Por fazer»: convites por responder (até três), partidas por avaliar e pedidos de amizade.
- Um destaque de cada vez: a sessão a decorrer (registar nela), senão um convite por responder (prazo mais próximo; «Vou» ou «Não posso» no lugar), senão as partidas por avaliar («Avaliar agora»), senão «Tudo em dia». O resto que espera em «Para ti» (convites, avaliações, pedidos de amizade); «A seguir» (próximas sessões); «Recente» (as duas últimas partidas como no histórico); uma linha do ano para as Estatísticas. Quem começa tem «Começa aqui» (registar, encontrar amigos, combinar sessão). O registo geral fica no «Novo». Recarrega ao regressar; puxar para atualizar.

## Jogos

- **Etiquetas pessoais:** no menu ⋯ de um jogo da coleção, escolher ou criar etiquetas privadas; mudar o nome ou apagar em «Gerir etiquetas». Só tu as vês.
- **Biblioteca:** separadores Todos, Tenho, Quero, Já joguei (este derivado das partidas); pesquisa local na coleção; filtros («Vamos ser N», nota BGG, modo, histórico e etiquetas pessoais, com «qualquer uma» ou «todas» quando há mais de uma) numa folha com rascunho e «Ver N resultados»; ordenação; grelha ou lista; jogos sem a informação filtrada contados à parte; preço por entrada (vazio, zero ou valor) e total do estado Tenho; adicionar com «Tenho» ou «Quero»; remover sem apagar partidas.
- **Descobrir:** pesquisa combinada (catálogo, jogos do MeepleBoard e BGG, sem duplicados) com filtros no servidor e o total real contado pela API; 10 resultados de cada vez com «Carregar mais jogos»; avisos quando o BGG não respondeu, quando um filtro ou uma ordenação não se aplica a jogos do BGG e quando a lista foi cortada; destaques; jogos mais bem avaliados (Geral e Minha).
- **Página do jogo:** capa, ano, tipo, modos; avaliação BGG e MeepleBoard lado a lado; ficha BGG com «Powered by BGG»; «Registar partida», estado na biblioteca e «Combinar sessão»; separadores Sobre, Como jogar e Recursos.
  - Sobre: descrição original do BGG; «A tua experiência» (partidas, vitórias, a tua avaliação média, por avaliar, últimas partidas, Companhia neste jogo, campanhas); rankings de jogadores; duração (a tua, a da comunidade e a do BGG, com detalhe); experiências publicadas; amigos que têm o jogo; expansões com o teu estado.
  - Como jogar e Recursos: filtro de idioma, jogo base e expansões em grupos, vídeos e modelos 3D, sugerir e reportar recursos; gestão só para administradores.
- **Sobre e créditos** (Perfil › Conta): origem dos dados BGG e logótipo.

## Registar partida

- Cinco passos: Jogo, Jogadores, Resultado, Avaliação e data, Rever.
- Jogo: biblioteca em grelha e pesquisa simultânea no catálogo; modo do catálogo ou não oficial com justificação; expansões usadas, várias de cada vez, incluindo as que o BGG lista e ainda não estão no MeepleBoard (importadas ao gravar); «sem expansões» distinto de «BGG indisponível», com «Tentar de novo». Entrada direta em Jogadores quando o jogo já vem escolhido e não há escolhas a fazer.
- Jogadores: amigos (ou participantes aceites da sessão); quem regista é obrigatório.
- Resultado por modo, escolhido à mão: competitivo (vencedor(es) com confirmação de vitória partilhada, empate no 1.º lugar, não definido), equipa (ganhámos, perdemos, empate, não definido) e solo (ganhei, perdi, empate, não definido). Pontuações opcionais, inteiros com sinal, com «±» no teclado do iPhone. Mudar de modo limpa o resultado, com «Desfazer».
- Avaliação obrigatória (0–10 em meios pontos, zero válido) e duração obrigatória (horas e minutos, estimada ou medida, ou «Não sei»; confirmação abaixo de 5 minutos e acima de 6 horas).
- Rever com «Corrigir» por secção. Depois de guardar, confirmação com o resultado guardado, «Voltar à sessão» e «Ver detalhes»; fotografias falhadas repetem-se sem criar outra partida.

## Partidas e diário

- **Detalhe da partida:** resultado, jogadores e pontuações, duração com método («Corrigir duração» para o criador), resumo, a tua avaliação ou «Avaliar», experiências dos participantes, fotografias, «Partilhar» (cartão) e confirmação para rankings.
- **Diário:** avaliação que fica fechada depois de confirmar; nota pessoal só tua; etiquetas e fotografias visíveis aos participantes; denunciar fotografias de outros.
- **Publicar experiência:** avaliação com o nome e/ou comentário (até 500), com pré-visualização igual ao que os outros veem; retirar cada parte em separado.
- **Cartão de partilha:** imagem 9:16 desenhada no telemóvel com «O meu resultado», data, duração, a minha pontuação e o número da partida opcionais; fundo MeepleBoard ou fotografia própria com aviso e enquadramento; nunca nomes de outros, local ou notas.
- **Jogar › Partidas:** todas as partidas, com filtros de resultado, período, jogo e modo; «Todas as datas» cobre os últimos 10 anos.
- Textos dos resultados antigos: «Registo antigo com resultado incompleto», «Vencedor registado: X · registo antigo», «Sem resultado individual»; «Não definido» nunca aparece como pendência.

## Sessões e campanhas

- **Sessões:** criação em três secções (sobre, quando, quem vem), com pelo menos um amigo e jogo previsto opcional; convidar mais amigos com resultados por pessoa e repetição só dos falhados; aceitar e recusar; contagens que incluem o organizador; início e fim visíveis desde a criação; prolongar (1, 3, 6 horas ou outra hora, até ao limite); terminar; cancelar uma sessão agendada; registar partidas na sessão a decorrer. Lista com pesquisa (nome, local, jogo previsto) e filtro de jogo previsto.
- **Campanhas:** criar, convidar membros (o botão do detalhe ainda mostra «Em breve», C01), aceitar convites, encontros com diário, notas e título, concluir, abandonar, sair; «Criador» e «Gestor»; ações de risco agrupadas em «Gerir campanha». Lista com estados, pesquisa e filtro por jogo.

## Estatísticas

Quatro áreas com o cabeçalho da app e filtros comuns: o período entre setas (semana, mês, ano ou intervalo, sem avançar para lá de hoje), «Filtros» do kit com jogo, modo e «Sessões e campanhas» (em sessões, em campanhas ou fora de ambas) em rascunho até aplicar, e o que está aplicado em chips removíveis. Meses e dias usam o mesmo gráfico; as partidas por trás de cada número usam as linhas do histórico:

- **Resumo:** partidas, jogos, tempo com cobertura, evolução mensal com lista de meses, vitórias, derrotas, empates, taxa com amostra, sem resultado conhecido, jogos mais jogados. Cada número abre as partidas que o sustentam.
- **Companhia:** escolher um amigo, contextos Todas, Só vocês e Em grupo, vitórias de cada um (incluindo partilhadas), empates, cooperativo em separado, jogos, evolução e pontuações.
- **Explorar:** jogos e recordes, as tuas avaliações, coleção.
- **Ano:** oito cartões com ano anterior e seguinte, pré-visualização e partilha de uma imagem sem identidades de amigos.

## Comunidade e amigos

- Amigos (lista, pesquisa de pessoas, pedidos aceites ou recusados no lugar), perfil do amigo com Resumo, Partidas e Coleção conforme a privacidade, e as ações registar partida, combinar sessão e «O que podemos jogar» (jogos de ambos, teus e do amigo, com os filtros da coleção). As estatísticas com o amigo estão em Estatísticas → Companhia.
- Notificações por tipo (convites, pedidos de amizade, partidas e diário) nas Definições; a permissão é pedida em contexto.
- Bloquear (perfil, pesquisa, publicação), lista «Pessoas bloqueadas» com desbloquear, denunciar pessoas, publicações e fotografias.
- Moderação para administradores: comentários, pessoas (arquivar, suspender, levantar suspensão) e fotografias.

## Rankings de jogadores

Na página do jogo: âmbitos Amigos e Mundial, «Mais partidas» e «Mais vitórias», 30 dias, este ano e sempre; visibilidade Desligado, Só eu, Amigos e Público (com o alcance explicado antes de guardar); confirmar participação e resultado, rever partidas antigas em lote, contestar e resolver.

## Definições

Por categorias: Conta (nome de utilizador, palavra-passe), Aparência (tema Automático, Claro ou Escuro, guardado no dispositivo; idioma PT/EN), Privacidade e segurança (coleção, «Contribuir para a duração da comunidade», desligado por omissão; pessoas bloqueadas), Notificações, Legal e informação (documentos em vigor com a versão aceite e a data; Sobre e créditos), terminar sessão e eliminar conta. Quando há uma versão legal por aceitar, a app pede-a à entrada.
