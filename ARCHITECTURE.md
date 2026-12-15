# Arquitetura do BusBus

Arquitetura e decisões do projeto. O `CLAUDE.md` guarda só as regras e o contexto; os detalhes ficam aqui.

## Visão geral

O build (`vite build`, com `vite-plugin-singlefile`) gera um único `dist/index.html` autocontido. Esse arquivo é o site (deploy automático no Vercel a cada push na `main`) e também o que o Capacitor empacota no APK Android.

`worker.js` / `worker-socket.js` / `wrangler.toml` são o proxy em Cloudflare Workers que esconde a API real de dados de transporte e redireciona `/privacy` e `/terms` pras páginas legais. O deploy do Worker é manual, feito pelo mantenedor.

Desde 2026-12-15 a API de origem recusa (403) os pedidos feitos com `fetch()` de um Worker da Cloudflare, por causa dos cabeçalhos que a Cloudflare acrescenta e que o código não consegue remover (`Cf-Worker`, `Cdn-Loop` etc., ver `ACHADOS.md`). Por isso o Worker não usa `fetch()` para falar com a origem: `worker-socket.js` abre um socket TCP (`connect()` de `cloudflare:sockets`) e escreve o pedido HTTP/1.1 à mão, só com o cabeçalho `Accept` (e `Host`). Cadeia: app → Worker → origem. O `UPSTREAM` do Worker é o endereço da origem (Secret), e o app e os APKs antigos continuam apontando para o Worker, sem mudança. O cache de 5 s é na memória do Worker (por instância), porque o socket não passa pelo cache da Cloudflare. Uma função do Vercel (`api/p.js`) fez esse papel de 2026-12-15 até ser removida; o Vercel só serve o site.

Linhas fora do acervo de `itinerarios.js` caem no modo antigo (geocodificação reversa ao vivo) em `trip-planner.js`.

## Código

Projeto existente: os módulos são planos, em `src/modules/`, com a entrada em `src/app.js`. A pasta não segue o desenho `core`/`data`/`features` do documento de estrutura, de propósito: reestruturar só com pedido do mantenedor.

| Módulo | Papel |
|---|---|
| `app.js` (entrada) | Monta o app, expõe as funções chamadas pelo HTML e dispara a checagem de atualização |
| `state.js` | Estado compartilhado e preferências |
| `api.js` | Chamadas ao Worker e caches de linhas e paradas |
| `utils.js` | Funções utilitárias |
| `icons.js` | Ícones SVG da interface |
| `nav.js` | Pilha de navegação e troca de telas |
| `map.js` | Mapa Leaflet: marcadores, seguimento do usuário e do ônibus |
| `gps.js` | Localização do aparelho |
| `stops.js` | Paradas, linhas, previsões e favoritas |
| `search.js` | Busca e histórico |
| `a11y.js` | Acessibilidade: papéis, foco por teclado e movimento reduzido |
| `search-focus.js` | Foco do campo de busca (toque fora e teclado fechando) |
| `trip-planner.js` | Planejador de rota |
| `itinerarios.js` | Dados oficiais de itinerário por linha |
| `settings.js` | Ajustes (categorias e subtelas), tela Sobre e modais |
| `developer.js` | Foto do desenvolvedor na tela Sobre (cache semanal, ETag) |
| `updates.js` | Aviso de atualização do app Android (painel, Release, ETag) |
| `messages.js` | Mensagens do sistema e o ponto de aviso no sino |
| `native.js` | Integrações com o Capacitor (barra de status, botão voltar, retorno ao app) |

## Release e build

O CI (`.github/workflows/ci.yml`) testa, builda e assina o APK em todo push na `main`. O job `release` publica quando a versão do `package.json` é nova e já tem seção no CHANGELOG. As regras estão no `CLAUDE.md`.

## Comportamentos em detalhe

Regras que moram no código e que quem mexer precisa conhecer (cada uma tem o motivo no comentário do arquivo citado).

- **Seguir o usuário (Home, `map.js`)**: a cada fix de GPS ("GPS Vivo") o mapa faz `panTo` sem mexer no zoom, ignorando deslocamentos de até 3 m (ruído). Arrastar o mapa desliga; só o botão de localização liga de novo (`recenterMap`).
- **Seguir o ônibus (telas de linha ao vivo)**: mesma lógica, com o botão "Seguir ônibus". Ligar de novo zera a chave de enquadramento (`resetBusFit`).
- **Pinça que arrasta (`watchPinchPan`)**: o Leaflet não dispara `dragstart` quando dois dedos fazem zoom e movem o mapa ao mesmo tempo; o app acompanha o ponto médio dos dedos e, se ele andar mais de 12 px, desliga o seguimento. Zoom parado no lugar não conta.
- **Enquadramento ônibus + parada (`fitMapToBusAndStop`)**: o zoom máximo depende da menor distância entre a parada e um ônibus (<250 m: 18; <800 m: 17; senão 15,5). A chave `zoom|parada|posições dos ônibus` evita refazer o `flyToBounds` quando nada mudou (o mapa tremia à toa).
- **Foco num ônibus (`stops.js`, `state.focusBusPlate`)**: tocar num veículo da lista segue só ele (enquadramento parada + esse ônibus, os outros marcadores ficam apagados); tocar em outro troca; tocar de novo no mesmo volta à visão geral. Só vale pra veículo com placa. Se o ônibus escolhido sai da leitura, volta à visão geral sozinho.
- **Grade de horários**: o relógio ao lado do "i" (lista de veículos e resultados da busca) abre a grade de partidas da linha (`getDepartureSchedule`), mesmo com ônibus ao vivo. O relógio no cabeçalho da parada (`showStopSchedulesModal`) lista TODAS as linhas cadastradas pra parada (`fetchScheduledLinesAtStop`, mais as ao vivo que o cadastro não trouxe), com ou sem ônibus rodando; cada linha abre a grade dela. São horários de saída da linha, não a hora de passagem na parada (a fonte não traz).
- **Token de navegação (`nav.js`, `bumpNavToken`)**: toda tela que busca dados pega um token antes e descarta o resultado se o token mudou (a pessoa voltou ou abriu outra tela durante a espera).
- **Erros de rede (`utils.js`)**: toda chamada tem tempo limite (`withTimeout` / `fetchWithTimeout`); falha de conexão e demora têm mensagem própria, e as telas de erro oferecem "Tentar de novo" (`statusHTML` com a função de nova tentativa).
- **Atualização do app (`updates.js`, só Android)**: consulta as Releases públicas ao abrir e, ao voltar ao app, no máximo a cada 10 min (com ETag). "Agora não" vale só na sessão; o sino adia uma semana ou um mês, ou pula a versão. Se o relógio do aparelho voltar no tempo, um adiamento maior que o possível é ignorado e a checagem acontece.
- **Foto do desenvolvedor (`developer.js`)**: cache semanal com ETag; sem foto guardada, tenta de novo em 10 min; relógio que voltou força nova consulta.

## Pontos de atenção conhecidos

Sem reestruturar pastas sem pedido do mantenedor (ver `CLAUDE.md`); estes itens estão registrados em `ACHADOS.md`.

- Há ciclos de importação, quase todos em volta de `nav.js` (com `stops.js`, `search.js`, `trip-planner.js`, `settings.js`, `messages.js`, `map.js`) e um entre `settings.js` e `updates.js` (`npx madge --circular --extensions js src/app.js` listou 17 caminhos em 27/11/2026). Funcionam porque os imports são usados dentro de funções, não na carga do módulo; um import novo usado na carga do módulo pode quebrar isso.
- `stops.js` e `trip-planner.js` passam de 600 linhas (o limite sugerido pelo documento de estrutura é 300). `itinerarios.js` é um arquivo de dados.

