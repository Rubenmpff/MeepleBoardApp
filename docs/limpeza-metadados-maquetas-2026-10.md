# Limpeza de metadados das maquetas — 19/10/2026

Commit local `a30a512`, sem push. Os sete ficheiros ainda continham um bloco `caBX` cada; a operação anterior não estava concluída.

Foram removidos apenas esses blocos dos sete PNG autorizados:

- `autenticacao/a-um-lugar-a-mesa.png`
- `autenticacao/b-clube-meeple.png`
- `autenticacao/identidade-entrada-inicio-biblioteca.png`
- `estatisticas/estatisticas-ano-partilha.png`
- `estatisticas/navegacao-v2/a-areas.png`
- `estatisticas/navegacao-v2/b-percursos.png`
- `estatisticas/resumo-filtros-grafico/referencia-aprovada.png`

Caminhos relativos a `docs/mockups`. Verificação contra o pai do commit: 7/7 sem `caBX`, CRC de todos os blocos válidos, sequência e bytes de todos os restantes blocos idênticos, incluindo `IHDR`, `IDAT` e `IEND`. Os dados `IDAT` descomprimidos também foram comparados e são idênticos. Não houve recodificação: píxeis, transparência e apresentação preservados. Nenhuma outra imagem existente foi alterada. Histórico preservado; as versões antigas mantêm-se.

Antes da limpeza, os dois repositórios estavam limpos em `integracao/2026-10`, sincronizados com os remotos após fetch. App: `c64c272`, 163 commits à frente de `origin/main`, sem commits exclusivos no destino. API: `79d94bd`, 89 à frente de `origin/develop`, sem commits exclusivos no destino. Não foi encontrado `AGENTS.md` no workspace nem nos diretórios ascendentes consultados; foram lidos o README da app e os documentos de integração, QA e validação do iPhone.

Não se repetiu a bateria funcional para estas alterações documentais/de metadados. A validação realizada nesta etapa limita-se aos ficheiros e às maquetas locais. API e dados de validação não foram alterados.
