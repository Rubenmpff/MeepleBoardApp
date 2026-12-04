# MeepleBoard

App para registar partidas de jogos de tabuleiro, gerir a coleção, combinar sessões e campanhas com amigos e consultar estatísticas. A API está no repositório `MeepleBoardApi`; os dois devem ficar lado a lado na mesma pasta.

Expo com React Native e TypeScript, Expo Router, Redux Toolkit e i18next (PT e EN). `integracao/2026-10` está no Expo SDK 57; a migração para o SDK 58 está no ramo `chore/expo-sdk-58`.

## Começar

Requisitos: Node 22.14.0 com npm 10.9.2 e o Expo Go no iPhone. A API de testes (DeviceTests) tem de estar a correr.

```sh
npm ci
./scripts/start-device-test-expo.sh <IPv4-do-Mac>     # Metro na porta 8082, ligado à API de testes
```

No Windows: `scripts/start-device-test-expo.ps1 -ApiHost <IPv4>`. Instalação completa, ambientes (desenvolvimento, DeviceTests, QA, produção), arranque e paragem: [docs/ambientes.md](docs/ambientes.md).

## Testes

```sh
npx tsc --noEmit
npm test
```

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [docs/ambientes.md](docs/ambientes.md) | Ambientes, instalação em macOS e Windows, arrancar, parar e testar |
| [docs/ordem-de-trabalho.md](docs/ordem-de-trabalho.md) | Plano único, regras de trabalho, ramos e pontos de recuperação |
| [docs/pendencias-funcionais.md](docs/pendencias-funcionais.md) | Inventário único: obrigatórias, por validar, aprovadas, propostas, decisões e defeitos |
| [docs/funcionalidades.md](docs/funcionalidades.md) | O que a app faz hoje |
| [docs/decisoes.md](docs/decisoes.md) | Decisões aprovadas, incluindo a direção visual |
| [docs/arquitetura.md](docs/arquitetura.md) | Organização do código, navegação, estado e testes |
| [docs/lancamento-lojas.md](docs/lancamento-lojas.md) | Requisitos da App Store e do Google Play |
| `tools/visual-preview/README.md` | Pré-visualização dos ecrãs em WebKit |

Na API: regras de negócio, arquitetura, DeviceTests (contas de teste) e publicação, em `MeepleBoardApi/docs/`.

## Regras do repositório

- Nenhuma credencial ou segredo no Git. As variáveis `EXPO_PUBLIC_*` vão no bundle e nunca contêm segredos. As credenciais de teste ficam em `MeepleBoardApi/.device-tests/`.
- Maquetas, capturas e ficheiros temporários ficam fora do repositório.
- Commits sem atribuição automática a ferramentas de IA.
- Design, funcionalidades, segurança e atualizações do SDK em ramos e commits separados.
