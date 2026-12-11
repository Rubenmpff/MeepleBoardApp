# Ambientes, instalação e execução

Como preparar, arrancar, parar e testar a app e a API. As regras e as contas do ambiente de testes estão em `MeepleBoardApi/docs/devicetests.md`; a publicação em `MeepleBoardApi/docs/publicacao.md`.

## Ambientes

| | Desenvolvimento habitual | DeviceTests | QA | Produção |
| --- | --- | --- | --- | --- |
| Para quê | Arranque normal da API num computador | Desenvolver e testar, incluindo no iPhone | Ensaiar uma versão integrada | Utilizadores reais |
| API | `MeepleBoardApi` (`Program.cs`) | `tools/DeviceTestApi`, porta 5099 | Azure App Service `meepleboard-api-qa` | Azure (por configurar) |
| Base | SQL indicado nos user-secrets | `MeepleBoard_DeviceTests` (Docker no Mac, LocalDB no Windows) | Azure SQL | Azure SQL |
| App | `EXPO_PUBLIC_API_MODE=local`, porta 5000, Metro 8081 | `local`, porta 5099, Metro 8082 | Build com `EXPO_PUBLIC_API_MODE=qa` | Build EAS `production` |
| Dados | Os da base configurada | Fictícios, repostos no arranque | Contas de teste do QA (por documentar) | Reais |
| Serviços externos | Reais, se configurados | Simulados (email em ficheiros, fotografias locais, BGG offline, sem push) | Reais | Reais |
| Estado | Não usado desde outubro de 2026 | Ambiente de trabalho atual | Sem o trabalho de outubro (`develop` em `3af0f8b`) | Nada publicado |

**Cuidado com o desenvolvimento habitual:** o `Program.cs` normal arranca o Hangfire (jobs de limpeza e sincronização BGG) e, em Development e QA, cria utilizadores de teste. Não o apontar a uma base com dados que não se queiram alterar. Para testar, usar o DeviceTests.

Modos da app (`src/constants/env.ts`): `local` usa o anfitrião do Metro com `EXPO_PUBLIC_API_PORT` e `EXPO_PUBLIC_API_BASEPATH`; `tunnel` usa `EXPO_PUBLIC_TUNNEL_API_URL`; `qa` e `production` usam `EXPO_PUBLIC_QA_API_URL` e `EXPO_PUBLIC_PRODUCTION_API_URL` (https obrigatório em produção). Sem `EXPO_PUBLIC_API_MODE`, a app usa `local` na porta 5000: um build sem as variáveis de produção falha em silêncio. As variáveis `EXPO_PUBLIC_*` vão no bundle; nunca contêm segredos.

## Requisitos

| | macOS (Apple Silicon) | Windows |
| --- | --- | --- |
| Node | 22.14.0 com npm 10.9.2, por nvm | 22.14.0 com npm 10.9.2 |
| .NET | SDK 9 (testado 9.0.318) | SDK 9 |
| SQL de testes | Docker Desktop com SQL Server 2022 `linux/amd64` emulado | SQL Server LocalDB |
| iPhone | Expo Go da versão do SDK em uso, na mesma rede Wi-Fi | Igual |

Os scripts recusam outra versão de Node. A shell pode ter outra versão por omissão; os scripts usam `~/.nvm/versions/node/v22.14.0/bin` (ou `MEEPLE_TEST_NODE_DIR`).

**Versão do Expo:** `integracao/2026-10` está no Expo SDK 58 (React Native 0.88.1, React 19.3, Expo Router 58). O Expo Go no iPhone tem de corresponder ao SDK do ramo em uso.

## Instalação

Clonar os dois repositórios para a mesma pasta (por exemplo `~/Projects/MeepleBoard/`):

```sh
git clone https://github.com/Rubenmpff/MeepleBoardApp.git
git clone https://github.com/Rubenmpff/MeepleBoardApi.git
cd MeepleBoardApp && npm ci
cd ../MeepleBoardApi && dotnet restore tools/DeviceTestApi/DeviceTestApi.csproj
```

Nunca copiar `node_modules`, `bin`, `obj`, `.expo` nem `.device-tests` entre máquinas. Numa máquina nova, a base de testes é criada vazia e o anfitrião gera contas e credenciais novas; os dados do roteiro do iPhone não passam de uma máquina para outra.

**Mac, primeira vez:** preparar o contentor SQL e os ficheiros locais descritos em `MeepleBoardApi/docs/devicetests.md` («Primeira preparação no Mac»).

**Windows:** o arranque cria a instância LocalDB `MeepleBoardDeviceTests` se não existir. Este percurso não é executado desde 2026-10-06; confirmar antes de depender dele.

## Arrancar e parar

**macOS:** um comando por ambiente, na pasta `MeepleBoardApp`, com o Docker Desktop aberto.

```sh
./scripts/meepleboard.sh test start      # DeviceTests: SQL 14339, API 5099, Metro 8082 (contas de teste)
./scripts/meepleboard.sh test stop
./scripts/meepleboard.sh test restart    # por exemplo, depois de mudar de rede
./scripts/meepleboard.sh test status

./scripts/meepleboard.sh dev start       # desenvolvimento habitual: SQL 1433, API 5000, Metro 8081 (ver o cuidado acima)
./scripts/meepleboard.sh dev stop | restart | status
```

`start` deteta o IPv4 atual do Mac, arranca o contentor SQL do ambiente se estiver parado, arranca a API em segundo plano (registo em `$TMPDIR/meepleboard/<ambiente>-api.log`) e espera que responda como esse ambiente, e por fim abre o Metro nesse terminal com o QR code. Ctrl+C para só o Metro; `stop` para a API e o Metro desse ambiente. O que já estiver a correr é reutilizado, nunca duplicado; uma porta ocupada por outro processo, ou pelo outro ambiente, faz o comando parar com a explicação. Se o Metro tiver sido aberto noutra rede, `start` reinicia-o com o IP novo. Os contentores SQL e os seus volumes nunca são parados nem alterados, e cada ambiente usa a sua base. `--check` depois de `start` ou `restart` só verifica e diz o que faria.

No Mac, a porta 5000 está ocupada pelo Recetor AirPlay; para o ambiente `dev`, desligá-lo em Definições do Sistema › Geral › AirDrop e Handoff. O `test` não depende disso.

Por baixo, `test start` usa `MeepleBoardApi/scripts/start-device-test-sql.sh` (preparação inicial), `start-device-test-api.sh` e `scripts/start-device-test-expo.sh <IPv4>`, que continuam a poder ser usados um a um.

**Windows (PowerShell):**

```powershell
cd MeepleBoardApi
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-device-test-api.ps1
cd ..\MeepleBoardApp
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-device-test-expo.ps1 -ApiHost <IPv4-do-PC>
```

No Windows, as regras de firewall para as portas 5099 e 8082 preparam-se uma vez, como administrador: `scripts/enable-device-test-firewall.ps1 -ApiHost <IPv4>`. No Mac, a firewall aceita o Node e o anfitrião por serem software assinado.

O script do Metro confirma primeiro a saúde da API nesse IPv4 (DeviceTests, base certa, sem entregas externas), define as variáveis só no processo (não altera `.env`) e inicia o Metro na porta 8082 com a cache limpa. A app descobre a API a partir do endereço do Metro, por isso **o IP tem de ser o atual**: se a rede mudar, `./scripts/meepleboard.sh test restart` (no Windows, reiniciar o Metro com o IP novo). Um `npx expo start` manual aponta para a porta 5000, não para o DeviceTests.

**No iPhone:** na mesma rede, abrir `http://<IPv4>:5099/device-test/health` no Safari (deve mostrar `DeviceTests`) e depois `exp://<IPv4>:8082` no Expo Go. Depois de reiniciar a API, voltar a iniciar sessão (a chave JWT muda em cada arranque). Não usar `--tunnel` nem `CI=1` (desliga o recarregamento).

**Se o Metro mostrar «Unable to resolve module ./ExpoRoot»** depois de reinstalar dependências: parar o Metro e arrancar de novo com o script (usa `--clear`).

**Parar no Windows:** `scripts/stop-device-tests.ps1`. Em qualquer sistema, nunca parar processos globalmente (`pkill node`, `pkill dotnet`) nem remover o volume do SQL; o contentor SQL só se para à mão (`docker stop <contentor>`), sem perder dados.

## Testar

**App** (Node 22.14.0):

```sh
npx tsc --noEmit
npm test                                             # node --test tests/*.test.cjs
npx expo export --platform ios --output-dir .expo/ios-export   # confirma o bundle
```

**API:** ver `MeepleBoardApi/README.md` (projetos de testes, auditoria e verificadores).

**Pré-visualização visual:** `tools/visual-preview` desenha os ecrãs reais em WebKit com dados do DeviceTests (só pedidos GET). As capturas vão para `tools/visual-preview/out/`, ignorada pelo Git e regenerável. Não substitui o iPhone. Instruções em `tools/visual-preview/README.md`.

**No iPhone:** as validações por fazer e os conjuntos de pessoas preparados para cada uma estão em [pendencias-funcionais.md](pendencias-funcionais.md) («Por validar»). Contas e credenciais: `MeepleBoardApi/docs/devicetests.md`. As palavras-passe ficam só em `MeepleBoardApi/.device-tests/`; nunca as colar em documentos ou mensagens.

## Ferramentas nativas

Este Mac tem só as Command Line Tools: sem Xcode, sem simulador iOS. A validação nativa faz-se no iPhone com o Expo Go. Builds próprios (necessários para a publicação) fazem-se com o EAS (`eas.json`: perfis `development`, `preview` e `production`; projeto EAS do utilizador `rubenmpff`) ou com Xcode, por decidir na etapa 2.
