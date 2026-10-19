# Rankings entre amigos — proposta simplificada

[Galeria com as capturas](proposta.html) · [Regras consolidadas](../../ideias-rankings-cartao-partida.md#rankings-entre-amigos-por-jogo--proposta-consolidada).

Só documentação e maquetas. Sem implementação de rankings, rede, credenciais, contas ou alterações a ambientes. As imagens são renderizações WebKit a 402 × 874 pontos dos componentes atuais da app, não validação nativa. Dados fictícios; o jogo usa o estado de imagem ausente, sem descarregar capa ou consultar BGG.

- [Página atual do jogo — topo](phone-0.png)
- [Página atual do jogo — entrada após A tua experiência](jogo-entrada.png)
- [Adesão desligada](phone-1.png)
- [Visibilidade](phone-2.png)
- [Mais partidas](phone-3.png)
- [Mais vitórias — empate](phone-4.png)
- [Sem amigos elegíveis](phone-5.png)
- [Confirmar que joguei / Confirmar o meu resultado](phone-6.png)
- [Resultado por resolver](phone-7.png)
- [Histórico em lote](phone-8.png)
- [Texto ampliado e nomes compridos](texto-ampliado.png)
- [Continuação da mesma lista ampliada](texto-ampliado-continuacao.png)

`preview.tsx` importa os componentes de `src/ui` e a página `GameDetailsScreen`. `offline.ts` devolve apenas fixtures em memória e recusa escritas. `render.cjs` usa o renderizador visual existente para montar um bundle em `tools/visual-preview/out/rankings-proposta` (ignorado pelo Git); só na cópia em memória da página acrescenta uma linha «Rankings entre amigos», depois da experiência. Os ficheiros originais de `src` não são editados. A página da maqueta bloqueia fetch/XMLHttpRequest e não carrega `session.js`.

Para gerar de novo apenas estas maquetas: `node docs/mockups/rankings-amigos/render.cjs`. Não executa baterias de testes, não inicia serviços e não usa a API DeviceTests. Requer os executáveis WebKit locais do renderizador visual. Texto ampliado a 1,35× é uma simulação com os componentes partilhados.
