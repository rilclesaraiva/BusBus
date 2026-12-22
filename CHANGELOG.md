# Changelog

Todas as mudanças notáveis do BusBus (B.E.M.) ficam registradas aqui, por versão — tanto pra quem acompanha o projeto quanto pra mim (Claude) continuar de onde parei em sessões futuras, já que não guardo memória entre conversas.

Formato livremente inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/). Versionamento: [SemVer](https://semver.org/lang/pt-BR/) — `MAJOR.MINOR.PATCH`, onde incompatibilidades/mudanças grandes de comportamento sobem o `MAJOR`, funcionalidades novas sem quebrar nada sobem o `MINOR`, e correções sobem o `PATCH`. O que ainda não virou versão fica em `[Unreleased]`; a versão só sobe (e a seção vira `## [X.Y.Z]`) quando o mantenedor confirma um release.

## [Unreleased]

### Para quem usa

- Tela inicial reestruturada: a barra de navegação inferior saiu. No topo ficam o sino de mensagens, o botão **Rota** e o botão **Ajustes** (canto direito), e acima do mapa há uma busca em formato de pílula que abre a tela de busca. As outras telas (busca, rota, ajustes) agora têm o botão de voltar no topo.
- Lista de "paradas próximas": mostra 10 por vez. O botão "Ver mais" abre mais 10 a cada toque; ao chegar ao fim, o botão vira "Mostrar menos" e volta ao mínimo de 10 do início. Tocar no título (com mais de 10 abertas) faz o mesmo.
- Ao tocar na busca da tela inicial, o teclado já abre pronto para digitar.
- Na busca, o texto de PONTO e o de LINHA são separados: o que você escreve numa aba não aparece na outra.
- Ao tocar no clima do mapa, agora aparece a **previsão por hora** (próximas 12 horas, com temperatura e chance de chuva) no lugar do texto antigo.

- A localização vem **só do aparelho** (GPS, Wi-Fi e rede móvel pelo Android; sem estimativa por IP, sem "última posição" e sem ponto padrão em Belém; o ipapi.co deixou de ser usado). Se o GPS for desligado, somem a bolinha azul, a lista de paradas e o clima, e aparece um aviso; o mapa fica onde você o deixou da última vez (mesmo depois de fechar o app), e o app tenta de novo sozinho. Quem não quiser ser localizado é só desligar a localização do aparelho.
- A localização ficou mais rápida: o app pega um primeiro ponto pela localização do aparelho via Wi-Fi e rede móvel (não é por IP) e o GPS refina assim que responde; "sem sinal" não reinicia mais a busca do GPS, que continua procurando, e ligar o GPS não reinicia uma busca que já está rodando.
- A localização no app Android agora é nativa, sem passar pelo navegador interno, que travava quando o app abria com o GPS desligado e não se recuperava ao ligar. O app registra GPS e rede uma vez e o Android volta a entregar a posição assim que a "Localização" liga; com o app em segundo plano o GPS fica parado para poupar bateria.
- Corrigido (Android): ao ligar a Localização com o app já aberto, o app agora refaz o registro das posições no Android, porque em alguns aparelhos o pedido feito com a Localização desligada não voltava a entregar posições.
- Corrigido: às vezes o aviso de GPS desligado continuava na tela mesmo depois de ligar o GPS. Agora, ao ligar, o app descarta a busca antiga e procura de novo na hora, e enquanto o GPS está desligado ele só pergunta ao Android a cada 2,5 segundos se já ligou.
- O app agora percebe o GPS do aparelho **na hora**: ao desligar a "Localização" do Android aparece um aviso emergente dizendo que o GPS precisa estar ligado, com o botão "Ligar GPS" que abre as configurações; ao ligar, o aviso some e o app já procura a sua posição. Também confere de novo ao voltar das configurações. Sem permissão de localização, o aviso pede a permissão.
- Na previsão por hora, cada hora mostra o tipo de chuva por extenso (garoa, chuva fraca, pancada leve, chuva forte, pancada forte, trovoada). Chuva leve/rápida usa o sol com gotas e chuva moderada/forte usa a nuvem com chuva.

### Para quem mantém

- `index.html`/`styles.css`/`nav.js`: removidos `.bottomNav` e `.navBtn`; novos `.headActions`/`.headBtn` e `.searchPill`. `updateHeaderAndNav` agora só alterna voltar × botões do topo.
- `stops.js`: `stopsShown`, `showMoreStops`, `collapseStopsList`, `resetStopsList`, `stopsListControls`, `parseHourly`, `hourlyHTML`; `search.js`: `searchQueries`, `openSearchFromHome`; `gps.js`: sem `fallbackToIpOrStorage`; novos `handleGpsError`, `restartGps`, `showGpsModal`, `gpsProblemMessage`, `state.gpsStatus`; `busbus_last_coord` apagada (posição nunca é guardada); `map.js` guarda só a vista do mapa em `busbus_map_view` (`loadSavedMapView`); novo `gps-state.js`/`gps-native.js` + plugin Android próprio `GpsStatePlugin.java` (receiver de `PROVIDERS_CHANGED_ACTION` + `LocationManager` GPS/rede sem Google Play Services, pausa em segundo plano), registrado em `MainActivity`; no APK `gps.js` não usa mais `navigator.geolocation` (só o navegador/PWA usa); teste em `test/stops-pagination.test.js`.

## [1.9.0] — 2026-12-21

### Para quem usa

- O app deixou de passar pelo Vercel: agora só o Worker da Cloudflare fica entre o app e o serviço de dados, e a política de privacidade foi atualizada com isso (o Worker guarda a resposta na memória por até 5 segundos e registra só códigos de erro, sem posição).
- As janelas "Ruas da linha" e "Horários da linha" agora mostram o nome completo da linha, e os "Avisos de atualização" nos Ajustes abrem num painel que expande na própria tela.
- Se uma lista não carregar, agora aparece o botão "Tentar de novo" e o aviso diz se foi falta de internet ou demora.
- O campo de busca deixa de ficar com o cursor piscando depois que o teclado fecha ou quando você toca fora dele.
- Os ícones dos Ajustes ficaram coloridos por categoria, e os textos de "nada encontrado" agora dizem o que fazer.
- Melhorias de acessibilidade: leitores de tela agora leem os botões só com ícone, dá pra usar o app pelo teclado e as animações diminuem se o celular estiver com "reduzir movimento".
- Na tela de uma linha com mais de um ônibus, toque num veículo da lista pra acompanhar só ele no mapa; toque em outro pra trocar, ou no mesmo de novo pra voltar a ver todos.
- Novo botão de relógio ao lado do "i" mostra a grade de horários da linha, mesmo quando há ônibus rodando.
- Na tela de uma parada, o botão de relógio mostra todas as linhas que passam ali, mesmo as sem ônibus rodando agora, e os horários de saída de cada uma.
- A bolinha azul da sua localização não pula mais para a parada que você estava olhando quando volta para o mapa.
- Paradas, linhas e ônibus voltaram a carregar: o serviço de dados deixou de aceitar um dos caminhos que o app usava, e o app passou a buscar por outro.
- Quando o sistema de ônibus de Belém fica fora do ar, o app agora explica isso em vez de mostrar um número de erro.
- Quando o sistema de ônibus recusa os pedidos, o app espera um pouco antes de tentar de novo (5 s, depois 10 s, 20 s, até 1 min), em vez de insistir várias vezes por segundo.

### Adicionado

- **`ARCHITECTURE.md`**: visão geral do build e do Worker e mapa dos módulos, tirados do `CLAUDE.md` (o projeto passou de 5 funcionalidades, gatilho do documento de estrutura). O `CLAUDE.md` e o README apontam pra ele.

- **`docs/licenses.md`** (página "Licenças e atribuições" no GitHub Pages): a licença GPL-3.0 do BusBus, as bibliotecas incluídas no app e os serviços e dados de terceiros usados.
- **Passo "Postar o erro no commit" no CI**: se o build falhar, o workflow comenta o erro no commit (a sessão da IA não consegue ler os logs do Actions).
- Botão "Tentar de novo" nas telas de erro (paradas, linhas, rota, busca e planejador); mensagens de erro agora dizem quando foi falta de conexão ou demora.
- Seção "Para quem usa" no CHANGELOG (frases simples sobre o que muda pra quem usa o app, sempre no topo) e teste que confere; regra no CLAUDE.md.
- Acessibilidade: `a11y.js` (papel de botão, foco e Enter/Espaço em elementos clicáveis que não são <button>, aria-label a partir do title), aria-current na navegação, role de diálogo nos painéis, aria-live nos avisos, `prefers-reduced-motion` (CSS, rolagem e animações do Leaflet) e foco visível.
- `ACHADOS.md` (hipóteses e observações de estrutura, sem agir sobre elas), seção "Comportamentos em detalhe" e "Pontos de atenção" no `ARCHITECTURE.md`, testes da camada de API e da deduplicação de linhas, e o passo `gradle/actions/setup-gradle@v6` no CI.
- Foco por ônibus na lista de veículos (segue só o escolhido) e botão de grade de horários (modal) na lista de veículos e nos resultados da busca.
- Botão de horários no cabeçalho da parada: lista todas as linhas cadastradas pra parada (ao vivo ou não) e abre a grade de partidas de cada uma; substitui os relógios por linha.

### Alterado

- **Posição enviada pro Worker arredondada a 6 casas** (`stops.js`) e o Worker passou a aceitar até 17 casas na coordenada de `/busStop`: a posição crua do GPS tem até 16 casas e a regra antiga (15) recusava a maioria, o que dava 404 nas paradas próximas. Nomes, números e destinos de linha e de parada, rótulos de lugares do planejador, placa do veículo e o diagnóstico técnico do planejador agora passam por `escapeHTML` em todas as telas (busca, paradas, favoritas, linha, planejador e janela de horários); os `onclick` com nome usam `jsStr`. A espera crescente de `api()` passou a contar uma rajada de falhas em paralelo como uma só. Testes em `test/stops-coord.test.js`, `test/worker.test.js` e `test/api.test.js`.
- **Janelas emergentes**: "Avisos de atualização" (Ajustes › Atualizações) deixou de ser um painel de baixo e virou um **painel recolhível** (`src/modules/panel.js`): nasce fechado, mostra a opção escolhida, a seta gira e as opções expandem; o estado não é guardado. `noticeChoice()` em `updates.js` diz qual opção está valendo. A regra dos dois tipos de janela está no `CLAUDE.md`. Testes em `test/panel.test.js`.
- **Nome completo da linha nas janelas** "Ruas da linha" e "Horários da linha": o título agora é o mesmo do topo da tela da linha (ex.: "767 - SIDERAL PRES. VARGAS (TERMINAL : AV SAO PEDRO)"), com "Ruas da linha" em letras pequenas acima, em vez de só o número.
- **Registro de erros do Worker**: `wrangler.toml` liga a observabilidade só com logs de erro (`invocation_logs = false`); `worker.js` escreve apenas um código curto (`upstream_status_403`, `socket_timeout`…), sem caminho, posição ou endereço. `docs/privacy.md` atualizado. Testado em `test/worker.test.js`.
- **Espera entre tentativas** (`src/modules/api.js`): depois de uma resposta 403, 429, 502, 503 ou 504, `api()` pausa 5 s, dobrando a cada falha seguida até 60 s, e devolve o mesmo erro sem ir à rede durante a pausa; resposta boa zera a espera; erros de uma rota só (404, 500) não pausam as outras. Pedidos iguais em andamento viram um só. Antes, a origem recusando gerava cerca de 8 pedidos iguais em 2 s. Testes em `test/api.test.js`.
- **Tela inicial de Ajustes só com categorias** (Aparência, Mapa e navegação, Atualizações) e o bloco "Sobre o BusBus"; cada categoria abre numa subtela com botão voltar. Nada mudou nas opções em si.
- **Sobre**: o Desenvolvedor ganhou a foto do perfil do GitHub e o país (Brasil). A foto guardada aparece na hora; o GitHub é consultado no máximo uma vez por semana, com ETag, e, sem foto guardada, uma nova tentativa vem em 10 minutos. A etiqueta de plataforma ("Android"/"Site") virou o tipo de build (RELEASE/DEBUG). A política de privacidade foi atualizada (consulta ao perfil e à foto).
- **"Licenças e atribuições" agora abre no navegador** (`docs/licenses.md`), no bloco Legal da tela Sobre, junto com Privacidade e Termos. O modal de dentro do app saiu, e com ele a consulta de ícones ao serviço do Google; a política de privacidade foi atualizada (sem a linha do Google) e a captura de tela do modal saiu do README.
- **CI atualizado ao modelo do documento de 20/11/2026**: `setup-java@v6`, `upload-artifact@v7` (com erro se não houver arquivo), `action-gh-release@v3`, checagem da tag por `git ls-remote` e comparação literal do número da versão no CHANGELOG.
- **`-dontobfuscate` virou a primeira linha de `proguard-rules.pro`**, como manda o documento (sem mudar o comportamento do R8).
- **CLAUDE.md alinhado à versão de 20/11/2026 do documento**: limites do produto, decisões mantidas e recusadas, regras de achados (`ACHADOS.md`), de bug sem reprodução (log primeiro) e de ferramenta temporária, fechamento do CHANGELOG acima de 300 linhas, `versionCode` que nunca desce, Ajustes/Sobre/Atualizações descritos.
- **`updates.js` ganhou o cabeçalho de licença** que os outros módulos já tinham (só comentário, sem mudança de comportamento).
- **Build para vistoria agora leva o número da execução no nome** (`busbus_v1.8.0-build123.apk`), pra dois builds da mesma versão não se confundirem. A Release continua publicando `busbus_v{versão}.apk`, que é o mesmo APK do build vistoriado, só renomeado.
- **R8 também remove recursos sem uso** (`shrinkResources true`), como manda a estrutura do projeto.
- **CLAUDE.md alinhado à versão atual do documento de estrutura**: tipo do projeto e nome dos arquivos registrados, e a regra de versionamento (número calculado, nunca escolhido; número fora da regra não é usado).

- **"Verificar atualizações" e "Avisos de atualização" saíram de Sobre e foram pro fim da lista de Ajustes**, no grupo "Atualizações", logo acima de "Sobre".
- **O proxy (Worker) só repassa os endereços que o app usa** (linhas, paradas, previsões, itinerários, paradas próximas), com números e coordenadas validados; qualquer outro caminho dá 404 e query extra é descartada. Antes ele repassava qualquer caminho à API de origem. **Precisa de deploy manual do Worker pra valer.**
- Textos de lista vazia (busca, paradas, linhas, ônibus) passam a dizer o que fazer em seguida.
- Ícones dos Ajustes ganham uma cor por categoria (roxo, azul, verde-água, rosa), com par próprio para tema claro e escuro.
- **Proxy sem Vercel no meio**: o Worker da Cloudflare agora fala com a API de origem por socket TCP (`worker-socket.js`, `connect()` de `cloudflare:sockets`), escrevendo o pedido HTTP à mão só com `Accept`, porque a origem recusa (403) `fetch()` de Worker (cabeçalhos `Cf-*` e `Cdn-Loop` que a Cloudflare acrescenta e o código não remove). A função do Vercel (`api/p.js`), a de teste (`api/teste-origem.js`), o `vercel.json` e o teste `api-proxy` foram removidos; o Vercel só serve o site. O cache de 5 s passou a ser na memória do Worker (o socket não passa pelo cache da Cloudflare). `docs/privacy.md`, README e ARCHITECTURE atualizados no mesmo commit. **Precisa de deploy manual do Worker e da troca do Secret `UPSTREAM` para valer (ordem no CLAUDE.md, seção Deploy).**
- Erros 403, 429 e 5xx da API viram a mensagem "O sistema de ônibus de Belém não está respondendo agora" nas telas de paradas, linhas, rota e planejador; o código HTTP continua só no erro interno.

### Corrigido

- **README dizia que dava pra salvar e restaurar backup em "Ajustes › Seus dados"**, mas essa função foi removida em 2026-11-27; a frase saiu.
- **Telas não ficam mais "carregando" pra sempre com rede ruim**: toda consulta à rede (dados de ônibus, busca de endereço, clima, localização aproximada, atualização e foto do desenvolvedor) agora tem tempo limite de 10 segundos e mostra "A conexão demorou demais. Tente de novo." em vez de esperar sem fim.
- Campo de busca perde o foco ao tocar fora dele ou quando o teclado fecha; rolar a tela não tira o foco e o toque não é consumido.
- Se o relógio do aparelho voltar no tempo, a foto do desenvolvedor e a checagem de atualização não ficam mais travadas esperando um horário que já passou.
- Teclado da busca abria e fechava na hora e depois não abria mais: a detecção de teclado fechando confundia as alturas intermediárias da abertura com um fechamento (achado pelo registro de diagnóstico).
- Ao recriar o mapa com o enquadramento anterior restaurado, a bolinha de localização nascia no centro restaurado (uma parada distante) e só voltava ao lugar certo no próximo sinal de GPS; agora nasce na posição real.
- README: tirada a menção a backup (recurso que já saiu do app) e o detalhe de como a origem trata pedidos de Worker; acrescentado aviso de que os dados de ônibus vêm de terceiro sem vínculo.

## [1.8.0] — 2026-11-06

### Corrigido
- **Zoom com dois dedos que também move o mapa não desligava o seguimento automático** (Home e "Seguir ônibus"): só o arrasto com um dedo desligava. Agora, se o ponto médio dos dois dedos se desloca durante a pinça, o seguimento desliga; dar zoom parado no lugar continua não desligando.
- **Mapa tremia com o ônibus parado**: a cada leitura (10 s) o acompanhamento reenquadrava o mapa mesmo sem nada ter mudado. Agora só reenquadra quando a posição de algum ônibus, a parada ou o zoom ideal mudam (e ao ligar "Seguir ônibus" de novo).
- **Arrastar favoritos falhava se o dedo saísse da alça**: o cartão trocava de lugar no DOM durante o arrasto e o toque se soltava. Agora nada muda de lugar até soltar (só deslocamento visual), e o arrasto acompanha o dedo mesmo fora das barrinhas.
- **Ônibus repetido na lista**: quando a fonte de dados devolvia o mesmo ônibus duas vezes (mesma linha, mesmo veículo, mesma previsão), o app mostrava como se fossem dois. Agora a lista de linhas da parada e a de veículos da linha tiram os repetidos (pela placa/veículo quando a resposta traz; senão, por linha + previsão idênticas). Dois ônibus diferentes da mesma linha continuam aparecendo (previsões diferentes).
- **Tela Sobre**: abre sempre no topo (antes herdava a rolagem dos Ajustes); sem o espaço vazio no fim da página (reservado à barra de baixo, que ali fica escondida); e a linha "Licença" saiu, porque duplicava "Licenças & Atribuições" — a licença GPL v3 do BusBus agora é o primeiro item desse modal.
- **Tela dava um "pulo" ao abrir o app pela primeira vez**: o `SystemBars` do Capacitor começava sem saber que a página usa `viewport-fit=cover` (descobria só depois de carregar) e reajustava a janela. Agora `initialViewportFitValueHint: "cover"` no `capacitor.config.json` já entrega isso desde o início. (Uma primeira tentativa, `StatusBar.overlaysWebView`, não resolveu; fica como reforço.)
- **Setinhas de sentido não cobrem mais paradas, ônibus nem a bolinha de localização**: ficam num painel próprio do Leaflet, abaixo de todos os marcadores.
- **Bolinha azul sobre uma parada**: o toque passa pra parada (que agora dá pra abrir) e a bolinha fica levemente transparente (70%) enquanto está sobre ela.

### Adicionado
- **Aviso de atualização no modelo do BoomListener** (só no app Android): painel em tela cheia com as notas da Release (o texto do CHANGELOG), botão "Baixar", "Agora não" (vale só até abrir o app de novo, não grava nada) e um sino com "Não avisar por uma semana", "Não avisar por um mês" e "Pular esta versão". Depois de a pessoa responder, o aviso não volta na mesma sessão. A checagem roda ao abrir o app e ao voltar pra ele (no máximo a cada 10 min); a última Release fica guardada e aparece na hora, antes da consulta, e o ETag guardado faz o GitHub responder 304, que não gasta o limite da API. Em Sobre → Atualizações, "Avisos de atualização" mostra se estão pausados ou pulando uma versão e permite voltar ao normal. "Verificar atualizações" continua, ignora pausa e pulo e abre o mesmo painel.
- **"Seguir ônibus" também desliga ao arrastar o mapa** (GPS ao vivo de uma linha e acompanhar um trecho da rota), como o seguimento da Home; só o botão liga de novo (ele fica aceso enquanto está seguindo).
- **Mapa da Home acompanha você enquanto anda**, como o Google Maps: a cada novo GPS o mapa se move junto, sem mexer no zoom. Ao arrastar o mapa com o dedo, o seguimento desliga; ele só volta ao apertar o botão de localização (que fica aceso enquanto está seguindo). Ver uma parada no mapa também desliga o seguimento.
- **Reordenar as paradas favoritas**: três barrinhas no fim de cada favorito; segure a alça por um instante (cerca de 0,3 s) e arraste para mudar a ordem; só passar o dedo por cima não move nada e a rolagem da página continua funcionando. A ordem fica salva no aparelho e continua depois de fechar o app.
- **Termos de Uso** (`docs/terms.md`, no GitHub Pages), linkados no README e na seção Legal dos Ajustes do app. Informações de terceiros podem estar erradas, sem garantia, independente da Prefeitura/SEGBEL.
- `docs/` com `_config.yml` e `index.md` pro GitHub Pages (branch `main`, pasta `/docs`).

### Removido
- **Ajuste "Avisar sobre atualização" (Nunca/1 dia/3 dias/1 semana)**: substituído pelo "Agora não" e pelo sino do novo painel.
- **"Apoie o projeto" (Pix e Buy Me a Coffee) saiu do app também no site/PWA**, não só do Android: modal, QR e código Pix, seção "Sobre as doações" na tela de privacidade e crédito do Buy Me a Coffee em "Licenças & Atribuições". O apoio financeiro fica só na seção "Apoie o projeto" do README, no GitHub. Saiu junto o `apoie.png` (print do modal do Pix).

### Alterado
- A lista da Home agora diz "X parada(s) próximas encontradas" (antes: "X parada(s) encontradas").
- **Aba "Sobre" nos Ajustes, inspirada no BoomListener**: os Ajustes ficam só com Aparência, Mapa e navegação e uma linha "Sobre o BusBus". Ao tocar nela abre a tela Sobre (com botão voltar): ícone, nome, versão, descrição, Atualizações, Desenvolvedor, Projeto (código-fonte, novidades, reportar problema, licença, licenças e atribuições), Legal (política de privacidade e termos de uso, que abrem direto a página do GitHub Pages) e o cartão de apoio ao repositório. O modal de política e o texto de "promessa/evolução/IA" saíram do app (a descrição do cabeçalho mantém a menção à IA).
- **R8 ligado no APK** (`minifyEnabled true`), sem ofuscação (`-dontobfuscate`), com regras pro Capacitor em `proguard-rules.pro`. O APK não compila nesta sessão: a prova é o CI, e a vistoria no aparelho precisa conferir mapa, GPS, busca, atualização e barra de status.
- **Política de privacidade reescrita a partir do código** (`docs/privacy.md`, README). O texto anterior dizia que a localização "não é enviada a nenhum servidor nosso", mas a posição vai ao proxy do BusBus e ao Open-Meteo (e o IP ao ipapi.co quando o GPS falha). Agora cada serviço aparece com o que recebe: proxy/Cloudflare, Open-Meteo, ipapi.co, OpenStreetMap (mapa, Photon e Nominatim), ícones do Google nas licenças e API do GitHub (só Android). A política agora é uma página em `docs/`, publicada no GitHub Pages (`https://rilclesaraiva.github.io/BusBus/privacy`); o app e o README apontam pra ela, sem modal de política dentro do app. O Worker passa só a redirecionar `/privacy` pra lá (mantém vivos os links de versões antigas), o que só vale depois de um novo deploy do Worker. Até lá, o texto antigo continua no ar no endereço do Worker.
- Linha do GitHub nos Ajustes (site e Android): "Quer apoiar o projeto? Entre no repositório do projeto."
- **CI**: `android.yml` virou `ci.yml`, no modelo do documento de estrutura. Todo push continua testando, buildando e assinando o APK (artefato do build para vistoria); a Release pública agora sai sozinha só quando o `package.json` traz uma versão sem tag e com seção no CHANGELOG, e o APK publicado é o mesmo do build. O disparo manual (`workflow_dispatch`) deixou de existir. `actions/checkout` foi pro v6 e `actions/setup-java` pro v5.
- **README** reordenado (capturas de tela, funcionalidades, privacidade, IA, instalação, licença, apoio e contato por último), com a seção de IA padronizada e as afirmações conferidas contra o código (163 linhas com itinerário oficial; Android empacotado pelo Capacitor, não mais pelo AppMint).
- **CLAUDE.md** reescrito pelo template do documento de estrutura. Saíram as regras que o contradiziam (bump de versão a cada push, Release por disparo manual); o push na `main` passou a ser automático, só segurado se o mantenedor pedir.

### Segurança
- `.gitignore` agora barra `*.p12`, `*.jks`, `*.keystore`, `keystore.properties` e `*-github-secrets.txt`.

## [1.7.0] — 2026-10-18

### ✨ Novidades
- **Aviso de atualização automático** (Android): ao abrir o app, ele confere sozinho se tem uma versão nova, sem precisar tocar em "Verificar atualizações". Em Ajustes, nova opção "Avisar sobre atualização" (Nunca / 1 dia / 3 dias / 1 semana) controla por quanto tempo ele fica quieto depois que você toca "Agora não" nesse aviso automático.
- **Botão "Apoie o projeto" (Pix e Buy Me a Coffee) saiu do build Android**, ficando só no site/PWA: a política de pagamentos da Play Store não permite link pra pagamento fora do Google Play Billing num app distribuído por lá, e nem Pix nem Buy Me a Coffee se encaixam na exceção de "doação isenta de impostos" (que exige entidade reconhecida tipo 501(c)(3) — casos recentes como WireGuard e AnkiDroid confirmam que não é só teoria). A linha do GitHub nos Ajustes agora convida a conhecer e ajudar o projeto por lá; o apoio financeiro (Buy Me a Coffee) ficou só no README do GitHub, fora do alcance da política da loja.

### 🔧 Infraestrutura
- **A Action do Android para de publicar Release sozinha a cada push**: continua testando, buildando e assinando o APK normalmente a cada push na `main` (artefato baixável direto da página da execução), mas só cria/atualiza a Release pública do GitHub quando o workflow é disparado manualmente.

## [1.6.2] — 2026-10-16

### 🐛 Correções
- **Setinhas ainda travando de perto, mesmo sem soltar o zoom pra visão geral**: elas continuavam todas criadas (só escondidas) assim que o zoom passava do limite — numa linha longa, isso significava centenas de setinhas existindo ao mesmo tempo, inclusive fora da área visível. Agora só as que estão dentro da área visível do mapa no momento são de fato desenhadas, recalculado a cada movimento/zoom — bem mais leve navegando de perto.

### 🎨 Ajustes visuais
- **Ícone do app pequeno demais dentro do quadrado/círculo**, tanto no atalho do PWA quanto no ícone instalado do Android (inclusive na tela "Informações do app"): a arte (ônibus + "BUSBUS") tinha margem sobrando demais ao redor. Aumentada em todos os tamanhos — o ícone adaptativo do Android (o que aparece na tela inicial) foi aumentado até perto do limite seguro recomendado, pra não arriscar cortar pontas em formatos de máscara mais agressivos de alguns fabricantes.

## [1.6.1] — 2026-10-16

### 🐛 Correções
- **Setinhas de sentido poluindo e travando a tela em visão geral do traçado**: na v1.6.0 elas apareciam sempre, no zoom que fosse — com a linha inteira pequena na tela, ficavam densas demais e pesavam no desempenho. Agora só aparecem a partir de um certo zoom (de perto), que é justamente quando ajudam de verdade a indicar o sentido.
- **Setinhas só apareciam no sentido selecionado**: faziam parte do traçado em si (a ordem dos pontos já vem certa da API), não deveriam depender de qual sentido estava em destaque nem de qual parada foi escolhida. Agora aparecem nos dois sentidos da linha, igual ao resto do desenho do traçado.

## [1.6.0] — 2026-10-16

### ✨ Novidades
- **Setinhas de sentido no traçado da linha**, inspiradas nas setas que a 99 desenha na rota da moto: ao longo do trajeto em destaque (não nos outros sentidos da linha, em cinza), pequenas setinhas marcam pra onde a linha segue. Diferente da seta que existia no ícone do ônibus (removida na v1.5.0), aqui o sentido não é um chute: os pontos do traçado já vêm na ordem certa (início ao fim) direto da API, então é só geometria — bem mais confiável.

### 🐛 Correções
- **Pontos do mapa descentralizados voltou a acontecer mesmo depois da correção da v1.4.0**: o disparo único de reconferência de tamanho do mapa, feito direto na hora do app voltar de segundo plano, podia ler o tamanho do WebView antes dele terminar de redimensionar de verdade de volta, "confirmando" um tamanho errado que não se autocorrigia depois. Agora a reconferência é repetida (logo no retorno, e de novo em 300ms e 800ms), cobrindo a demora variável do redimensionamento real.

## [1.5.0] — 2026-10-15

### ✨ Novidades
- **Ônibus desliza no mapa em vez de "piscar"**: antes, cada atualização (a cada 10s) apagava e redesenhava o marcador do ônibus direto na posição nova, dando a impressão de um salto seco de ponto em ponto. Agora o marcador desliza suavemente até a posição nova, com uma leve desaceleração no final.
- **Abas de Pesquisa e Rota com persistência total**: o temporizador que apagava a busca ou a rota traçada sozinha depois de 90s fora da aba foi removido — nenhuma das 4 abas (Pesquisa, Paradas, Rota, Ajustes) perde mais conteúdo por tempo, só por ação explícita (limpar, apagar um campo, traçar rota nova).

### 🐛 Correções
- **Seta de direção do ônibus removida**: calculada a partir do ponto mais próximo no traçado da linha, a seta errava perto de cruzamentos, retornos e trechos onde a linha passa duas vezes colada (ida e volta) — sem um jeito confiável de corrigir isso com uma leitura pontual. Melhor não mostrar do que mostrar errado; com o deslizamento suave do marcador (acima), dá pra perceber o sentido pelo próprio movimento.

## [1.4.0] — 2026-10-15

Quarta leva de correções do APK por Capacitor, a partir de mais testes reais no aparelho — e a volta de uma funcionalidade que não era viável até agora.

### ✨ Novidades
- **Confirmação ao sair do app está de volta**: removida na v1.3.1 por bugs decorrentes do AppMint (não dava pra interceptar o botão voltar de fato, só reagir ao histórico de navegação — e isso perdia a corrida contra um toque duplo rápido, fechando o app sem perguntar nada). Com o Capacitor, o evento nativo de voltar chega antes de qualquer navegação acontecer, sem essa corrida — então a confirmação volta, só no app: na tela inicial, voltar mostra "Sair do BusBus?" com Cancelar/Sair; voltar de novo sem escolher nada só fecha o aviso, nunca sai sozinho.

### 🐛 Correções
- **Pontos do mapa desalinhados da posição real** depois de o app voltar de repouso: o Leaflet guarda o tamanho do mapa em cache e só recalcula a posição dos marcadores quando alguém manda ele reconferir — como isso não acontecia ao voltar de segundo plano, os pontos (localização, paradas, ônibus) ficavam "grudados" na posição de antes de apagar a tela até um toque manual no mapa corrigir. Agora o mapa sempre reconfere o próprio tamanho ao voltar.
- **Painel pop-up (Licenças & Atribuições, Ruas da linha etc.) não fechava com o voltar do navegador na versão site/PWA**, só no app — o app consegue interceptar o botão voltar nativo antes dele navegar; o navegador não tem esse gancho prévio, então o voltar já tinha trocado de aba por baixo antes do nosso código conseguir reagir. Corrigido desfazendo essa navegação e só então fechando o painel, com o mesmo resultado do app.
- **Rolagem da aba de Ajustes não era lembrada** ao trocar de aba e voltar (e, com menos frequência, o mesmo também podia acontecer nas outras abas): o navegador tentava restaurar a posição sozinho, numa corrida imprevisível contra o nosso próprio código reconstruindo a tela — às vezes os dois batiam por acaso, na maioria das vezes a reconstrução vencia e a posição se perdia. Desligada a restauração automática do navegador, e as 4 abas (Pesquisa, Paradas, Rota, Ajustes) agora salvam e restauram a própria posição de forma confiável, tanto trocando de aba quanto pelo botão voltar.

## [1.3.5] — 2026-10-15

Terceira leva de correções do APK por Capacitor, a partir de mais testes reais no aparelho.

### 🐛 Correções
- **Auto-update com dado velho depois do celular voltar de repouso**: ao apagar a tela (ou o app ir pra segundo plano) e voltar, o GPS do ônibus e a lista de linhas de uma parada continuavam mostrando a informação de antes de apagar por até 10s, até o próximo ciclo normal do auto-update — dava a impressão de "não atualizou ainda" bem na hora de ir atrás do ônibus. Agora, ao voltar de segundo plano, a tela força uma busca imediata em vez de só esperar o próximo ciclo.
- **Botão de reorientar ao norte só existia no mapa da Home**: com a rotação do mapa ativada nos Ajustes, só o mapa da Home ganhava o botão de bússola — o mapa de GPS ao vivo de uma linha (a partir de uma parada ou do planejador de rota) e o mapa de visão geral da rota traçada ficavam sem jeito de voltar a apontar pro norte. Agora os três mapas ganham o botão quando a rotação está ativada.

### 🎨 Ajustes visuais
- **Destaque azul ao tocar em qualquer botão/aba/card**: o WebView do Android desenha por padrão um flash/contorno de destaque (geralmente azul) sempre que algo clicável é tocado — um comportamento de navegador, não algo que o app já controlava. Desligado via CSS (`-webkit-tap-highlight-color`), junto com a seleção de texto por toque longo nos elementos de interface (abas, botões, cards), que também disparava esse tipo de destaque indesejado fora de campos de texto.

## [1.3.4] — 2026-10-15

Segunda leva de correções do APK por Capacitor, a partir de testes reais no aparelho.

### 🐛 Correções
- **Voltar com um painel pop-up aberto** (Licenças & Atribuições, Ruas da linha, Verificar atualizações) **navegava a aba de baixo em vez de fechar o painel**: o botão voltar nativo agora sempre fecha o painel primeiro, se houver um aberto — só depois disso volta a mexer na navegação por trás dele.
- **Barra de rolagem cinza nativa do Android ainda aparecia**: a v1.3.3 só tinha escondido a barra de rolagem do CSS (`::-webkit-scrollbar`), mas o WebView do Android desenha a dele própria por cima, numa camada separada que o CSS não alcança — desligada agora direto na configuração nativa do WebView.
- **Ícone mal recortado**: o ícone novo da v1.3.3 usava a arte "de ponta a ponta" (sem margem), e a máscara adaptativa que o Android aplica em cima dos ícones (círculo, quadrado arredondado etc., dependendo do aparelho/launcher) cortava pedaços do ônibus e do texto "BUSBUS". Reduzido e centralizado dentro da "zona segura" (~58% do raio) que o Android garante não cortar, em todos os tamanhos — o mesmo arquivo-fonte também corrige o ícone "maskable" da versão web/PWA quando adicionada à tela inicial no Android.

## [1.3.3] — 2026-10-15

Primeira leva de correções do APK gerado por Capacitor (v1.3.2) — o AppMint escondia tudo isso por trás do WebView-wrapper dele; agora que o projeto Android é de verdade, cada uma dessas integrações precisa ser ligada explicitamente, e na v1.3.2 nenhuma tinha sido ainda.

### 🐛 Correções
- **Botão/gesto de voltar fechava o app em qualquer tela**: sair de uma parada e voltar pra Home, por exemplo, fechava o BusBus direto em vez de voltar pra tela anterior. Faltava o app avisar o Android de que o WebView ainda tinha navegação pra desfazer — corrigido ligando o botão voltar nativo à navegação que o app já controla internamente (`navStack`).
- **Localização não funcionava** (GPS "jogando" pra um lugar que a pessoa não estava, ou preso na última posição conhecida): faltavam as permissões de localização (`ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION`) declaradas no app — sem isso o WebView nem chega a pedir a localização de verdade.
- **Título colado na barra de notificação**: a partir do Android 15 os apps passaram a ser desenhados por baixo da status bar por padrão — corrigido avisando o Android que o conteúdo não deve ficar sob a barra, com um reforço por CSS como garantia extra.
- **Efeito "elástico"/gelatina ao puxar a tela além do limite**: o WebView nativo tem, por padrão, um efeito de esticar o conteúdo que o site/PWA nunca teve — desligado tanto por CSS quanto direto na configuração do WebView.

### 🎨 Ajustes visuais
- **Ícone do APK**: trocado o placeholder genérico do Capacitor (o robozinho padrão) pelo logo oficial do BusBus (ônibus vermelho com a estrela azul), em todos os tamanhos/densidades.

## [1.3.2] — 2026-10-15

Sem mudanças de comportamento pra quem usa o app — essa versão existe só pra marcar a troca de como o APK é gerado.

### 🔧 Infraestrutura
- **O APK deixou de ser gerado manualmente no AppMint**: o projeto agora tem um projeto Android de verdade (Capacitor, pasta `android/`) e uma Action do GitHub que builda e assina o APK sozinha a cada push na `main`, com a MESMA chave de assinatura que o AppMint já usava (exportada do próprio painel do AppMint) — então quem já tem o app instalado continua recebendo atualização normal, sem precisar reinstalar nada. Detalhes técnicos no `CLAUDE.md`.

## [1.3.1] — 2026-10-14

### 🐛 Correções
- **Removida a confirmação ao sair do app (volta a fechar direto)**: a confirmação "Sair do BusBus?" adicionada na v1.3.0 saiu com dois problemas sérios — (1) apertar voltar duas vezes rápido ainda fechava o app sem perguntar nada, por causa de uma corrida entre o app nativo e o JavaScript (o WebView não dá pra interceptar o botão voltar diretamente, só reagir ao histórico de navegação do navegador, e isso é lento demais pra correr contra dois toques rápidos); (2) trocar de aba e voltar pra Home às vezes disparava o aviso à toa, achando que era um voltar na Home quando na verdade era só troca de aba. Como não existe (até onde fomos capazes de confirmar) uma função JS documentada do AppMint pra interceptar o botão voltar de verdade — o que resolveria os dois problemas na raiz —, a funcionalidade foi removida por completo até isso mudar. Voltar na Home volta a fechar o app direto, do jeito que era antes da v1.3.0.

## [1.3.0] — 2026-10-14

### ✨ Novidades
- **Confirmação ao sair do app**: antes, apertar voltar (gesto ou botão do Android) estando na Home fechava o BusBus na hora, sem avisar nada. Agora aparece um aviso perguntando "Sair do BusBus?" com Cancelar/Sair. Se a pessoa apertar voltar de novo sem tocar em nenhum dos dois, o aviso só fecha (como se fosse Cancelar) — o app nunca fecha sozinho só por voltares repetidos, só mesmo tocando em "Sair".
- **Aviso de atualização, não download automático**: o botão "Verificar atualizações" dos Ajustes agora mostra um aviso perguntando se quer baixar a nova versão, com Cancelar/Baixar, em vez de já abrir o download sozinho assim que encontrava uma versão nova.

## [1.2.0] — 2026-10-14

### ✨ Novidades
- **Verificar atualizações nos Ajustes**: novo botão em Ajustes → Sobre que consulta a última release publicada no GitHub e, se houver uma versão mais nova que a instalada, já abre o download do APK (o Android cuida do resto — abrir o instalador e apagar o arquivo depois ficam por conta da pessoa, tocando no arquivo baixado). Ficou nesse formato "manual, mas funcional" porque o gerador usado pra empacotar o app em APK (AppMint) não documenta nenhuma ponte JavaScript pra automatizar download/instalação/exclusão de arquivo a partir do código do app — só expõe isso como permissão do Android, sem função JS associada, então automatizar o fluxo inteiro está fora do alcance por enquanto.

### 🐛 Correções
- **Lista de linhas de uma parada sem auto-update**: a tela que mostra as linhas (com previsão de chegada) de uma parada escolhida não se atualizava sozinha — um ônibus que passava da parada continuava aparecendo na lista até a pessoa sair da tela e voltar pra ela. Agora essa tela atualiza a previsão a cada 10s automaticamente, igual já acontecia no mapa de GPS de uma linha, parando o auto-update ao sair da tela (ou quando o app vai pra segundo plano) pra não gastar bateria/dados à toa.

## [1.1.2] — 2026-10-14

### 🐛 Correções
- **Carregamento "fantasma" ao voltar rápido demais**: a correção da v1.1.1 resolveu o histórico de navegação, mas expôs um problema relacionado: se a pessoa saísse de uma tela (voltar, ou abrir outra parada/linha) antes da API responder, o resultado atrasado ainda era desenhado — só que agora em cima de QUALQUER tela aberta na hora, inclusive a Home, misturando o conteúdo de "linhas"/"GPS da linha" com a tela errada por baixo. Corrigido com um sistema de token: cada chamada a `selectStop`, `selectLine`, `searchSelectLine` e `openLegLive` marca a navegação como "atual"; se outra navegação acontecer antes da resposta chegar, o resultado atrasado é silenciosamente descartado em vez de ser renderizado.

## [1.1.1] — 2026-10-14

### 🐛 Correções
- **App fechando ao voltar durante carregamento**: em quatro telas (linhas de uma parada, GPS de uma linha a partir da lista, a partir da busca, e a partir do planejador de rota), a troca de tela acontecia visualmente antes da entrada correspondente ser registrada no histórico de navegação. Resultado: se a pessoa apertasse voltar (gesto/botão do Android, ou o botão de voltar do próprio app) enquanto a tela ainda estava carregando ("Buscando linhas...", "Buscando veículos..."), o app fechava inteiro em vez de voltar pra tela anterior — e o botão de voltar do app ficava travado e parava de funcionar daquele ponto em diante, mesmo depois do carregamento terminar. Corrigido registrando a navegação (`pushNav`) assim que a tela muda, antes do carregamento assíncrono começar, não depois.

## [1.1.0] — 2026-10-14

### ✨ Novidades
- **Itinerário oficial das linhas**: mais de 160 linhas já têm o trajeto oficial da Prefeitura de Belém / SEGBEL cadastrado (`src/modules/itinerarios.js`), extraído de um PDF fornecido pelo rilclesaraiva + do site da SEGBEL pras linhas do BRT. O botão "Ver ruas desta linha" mostra essas ruas na hora, sem precisar estimar o caminho por geocodificação ponto a ponto. Linhas fora desse acervo continuam no modo antigo (mais lento, por geocodificação reversa), com aviso na tela.
- **Tela de carregamento do mapa**: a tela inicial agora mostra um indicador de carregamento enquanto o mapa ainda está sendo baixado, em vez de aparecer vazia.
- **Posição de rolagem lembrada**: as telas de Home e Linhas voltam pra onde você estava rolando, em vez de voltar pro topo sempre.
- **Versão web**: o app passou a ser publicado também como site (Vercel), pra poder ser testado e instalado (via "Adicionar à Tela de Início") em qualquer navegador, iPhone incluído.

### 🐛 Correções
- **Botão "Ver ruas desta linha"**: corrigido um erro silencioso (`state` não exposto em `window`) que fazia o botão não reagir ao toque em alguns casos.
- **Navegação ao voltar**: corrigido um caso em que apertar voltar duas vezes rápido pulava direto pra tela inicial, ignorando telas intermediárias.
- **Busca de endereço no planejador de rotas**: quando o serviço principal de busca (Photon) falha, o app agora tenta um serviço alternativo (Nominatim) automaticamente, então encontrar um endereço completo voltou a funcionar de forma mais confiável.
- **Aviso de sem conexão**: se a internet cair, as telas que buscam dados (paradas próximas, busca de endereço) agora mostram "Você está sem conexão!" em vez de uma mensagem de erro técnica crua.

### 🎨 Ajustes visuais
- **Ícone novo**: o ícone do app foi trocado para o logo oficial do BusBus — o ônibus vermelho com a estrela azul (antes era um placeholder de ônibus verde).
- **Carregamento padronizado**: a caixa de carregamento do mapa e os cards "fantasma" (skeleton) agora são iguais em todas as telas que abrem uma linha (Pesquisar, Paradas, Rota).
- **Toque na aba ativa**: tocar numa aba que já está selecionada agora rola rapidamente pro topo da tela.
- **Dica na busca de endereço**: adicionado um aviso explicando que, por enquanto, a busca por aproximação funciona melhor com o nome completo do lugar (nas linhas sem itinerário oficial).

## [1.0.35] e anteriores

Histórico anterior à reconstrução modular (B.E.M.) não documentado neste changelog — ver as [releases do GitHub](https://github.com/rilclesaraiva/BusBus/releases) pra notas publicadas junto com os APKs dessa fase.

## [1.0.0] — base da reconstrução modular (B.E.M.)

Primeira versão do código-fonte reorganizado em módulos (`src/`) com Vite + `vite-plugin-singlefile`, mantendo a saída como um único arquivo HTML (pro AppMint e pro PWA).
