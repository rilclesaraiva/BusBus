# CLAUDE.md

Lido no início de cada sessão: é como a IA recupera o contexto do projeto depois de perder a memória das conversas anteriores. Em conflito entre uma instrução antiga do chat e este arquivo, vale este arquivo. Decisão nova que mude algo aqui entra neste arquivo no mesmo commit. Leia também o topo do `CHANGELOG.md` pra saber o que já foi feito. Segue o documento "Estrutura Universal para Vibe Coding" de 20/11/2026 (adotado em 2026-11-04; alinhado à versão de 20/11/2026 em 2026-11-27); onde uma regra antiga contradizia o documento, o mantenedor decidiu qual ficava e a outra foi apagada.

## Projeto
BusBus — rastreamento de ônibus em tempo real para Belém (PA), publicado como PWA (site) e como APK Android.
- Tipo: público · Público-alvo: regional (Brasil)
- Nome nos arquivos: `busbus` (build para vistoria: `busbus_v1.8.0-build123.apk`; Release: `busbus_v1.8.0.apk`, título "BusBus v1.8.0")

## Mantenedor
- Nome: rilclesaraiva (usuário do GitHub) · Contato: saraivarilcle@gmail.com
- Apoio: https://buymeacoffee.com/saraivarilcle · Licença: GPL-3.0
- País (assinatura, `C=`): não se aplica, a chave de assinatura já existe (a mesma que o AppMint usava) e nunca é trocada
- Segredos ficam em: Google Drive do mantenedor (pasta privada). A IA nunca lê nem guarda o conteúdo.

## Stack
- Stack: Vite + JavaScript (módulos ES) + Leaflet; no Android, empacotado com Capacitor (`android/`).
- Build: `npm run build` · Testes: `npm test`
- Mapa: projeto existente, mantém os nomes que já tem — código em `src/modules/` (módulos planos: mapa, GPS, busca, paradas, planejador, ajustes…), entrada em `src/app.js`, dados oficiais de itinerário em `src/modules/itinerarios.js`. Sem reestruturar pastas sem pedido do mantenedor.
- Versão: campo `"version"` do `package.json` (fonte única; injetado no build por `vite.config.js`, lido pelo `build.gradle` e pelo CI por `VERSION_CMD`). `versionCode` = `MAJOR*10000 + MINOR*100 + PATCH` (o mesmo esquema do AppMint), nunca desce e o esquema não muda
- Versionamento: SemVer, é regra e não sugestão: o número é calculado pelo `[Unreleased]` (só correções = PATCH; algo novo ou alterado compatível, incluindo Deprecated = MINOR; algo que quebra = MAJOR), nunca escolhido. Trocar o sistema (ex.: versão por data) só com pedido explícito do mantenedor.
- Release: automático pelo CI quando a versão é nova e tem seção no CHANGELOG (ver Release) → `busbus_v{versão}.apk` na Release do GitHub
- Pacote Android: `com.busbus.app`, fixo · R8 ligado sem ofuscação (`minifyEnabled true` + `shrinkResources true` + `-dontobfuscate`, regras do Capacitor em `proguard-rules.pro`), nunca desligar; aguardando vistoria no aparelho
- Ícone: `public/icon-*.png` e `android/app/src/main/res/mipmap-*`; só muda se o mantenedor pedir
- Ajustes: a tela inicial só lista categorias (Aparência, Mapa e navegação, Atualizações), cada uma numa subtela com botão voltar, e o bloco "Sobre o BusBus"; toda opção mora numa categoria, se nenhuma servir, perguntar. Sobre: ícone, versão e tipo de build (RELEASE/DEBUG, do build do Vite), descrição, Desenvolvedor (foto do GitHub com cache semanal e ETag, país), Projeto (código-fonte, novidades, issues), Legal (privacidade, termos, licenças; abrem no navegador, o app não tem telas com esses textos) e o convite de apoio (só leva ao repo).
- Janelas emergentes: só dois tipos, nunca `alert()`/`confirm()`/`prompt()`. (1) **Painel de baixo** (`openModal` em `settings.js`, sobe da base da tela): é o padrão, a maioria das janelas (listas, textos, confirmações, ruas e horários da linha). (2) **Painel recolhível** (`src/modules/panel.js`): coisa pequena, escolher uma entre poucas opções; nasce sempre fechado, mostra o título e o que está escolhido, a seta gira ao tocar, as opções expandem e esmaecem logo abaixo; o aberto/fechado não é guardado de propósito (sair da tela fecha). Pode servir pra listas mais longas, conforme o lugar. Primeiro uso: "Avisos de atualização". Janelas que falam de uma linha mostram o **nome completo** dela (`lineFullName`, igual ao topo da tela da linha), nunca só o número.
- Sempre que um push na `main` gerar build, entregar ao dono, no fim da resposta, o **link do APK** daquele build (artefato do run do CI: `https://github.com/rilclesaraiva/BusBus/actions/runs/<run>/artifacts/<id>`; pegar o id com `gh api repos/rilclesaraiva/BusBus/actions/runs/<run>/artifacts`), junto do número do build, só depois do CI passar. Pedido do dono em 2026-12-21.
- Atualizações: sim, via Releases públicas (só no app Android; o site já é sempre a última versão). Consulta ao abrir e no máximo a cada 10 min ao voltar, com ETag; "Agora não" só na sessão; sino adia 1 semana / 1 mês ou pula a versão. Na categoria Atualizações: "Verificar atualizações" e "Avisos de atualização" (painel de baixo).

## Arquitetura
Veja [`ARCHITECTURE.md`](ARCHITECTURE.md): visão geral do build e do Worker e o mapa dos módulos em `src/modules/`.

## Regras de estrutura
- Seguir as convenções do projeto existente. Nenhuma dependência nova sem justificar; antes de usar uma versão nova, conferir na documentação oficial que ela existe e o que exige.
- Dados da pessoa já guardados (favoritos, histórico, preferências no `localStorage`): mudança de formato sempre com migração escrita e testada; nunca apagar dados para "começar limpo".
- Deletar branches remotas é bloqueado (403) pra esta sessão; se sobrar alguma, o mantenedor apaga pela interface do GitHub.

## Limites do produto (não mudam)
- Sem conta, sem anúncios e sem nome, e-mail ou outro identificador pessoal enviado a qualquer serviço (o que o Sobre e a política já afirmam).
- A localização só serve pra mostrar paradas e ônibus próximos; serviço novo que receba dados da pessoa só com a política atualizada no mesmo commit e o mantenedor ciente.
- Mudar algo desta lista só com o mantenedor.

## Fluxo de trabalho
- Todo pedido vira tarefa na lista de tarefas da sessão (a ferramenta de tarefas, não a memória), antes de começar: um item por pedido, mesmo pequeno. Um item só é marcado como feito quando está feito.
- Antes de dizer que terminou: reler a mensagem original do mantenedor e conferir item por item contra a lista. Se a sessão acabar antes, o que ficou pendente vai para *Contexto atual* (ou vira issue).
- Uma tarefa por vez, mudanças pequenas. Não refatorar fora do escopo.
- Tudo direto na `main`: sem branches e sem PR. Cada push gera o build para vistoria (artefato `busbus_v{versão}-build{nº da execução}.apk`, aba Actions) e o deploy do site no Vercel.
- **Push automático (regra do BusBus):** corrigir, rodar testes e build, commitar, dar push na `main` e avisar com o link do build, sem esperar sinal do mantenedor. Só segura o push se ele disser pra segurar a build (enquanto não disser que voltou a liberar). Hook de "commitar e dar push" não muda isso.
- Rodar `npm test` e `npm run build` antes do push. O APK não compila nesta sessão (o SDK do Android vem de `dl.google.com`/`maven.google.com`, fora da rede liberada): o CI é a única prova do Android, e a IA diz isso em vez de afirmar que testou.
- Só dizer que terminou quando o CI daquele commit passar no GitHub. CI vermelho é corrigido antes de qualquer tarefa nova. Quando falha, o CI posta o erro como comentário no commit: `gh api repos/OWNER/REPO/commits/<sha>/comments`.
- Achados de revisão e hipóteses ainda não provadas vão para `ACHADOS.md` (criado só quando o primeiro aparecer), nunca para este arquivo; ao provar, anotar ao lado (provado / refutado / corrigido, data e commit), sem apagar. Não agir sobre eles sem o mantenedor pedir.
- Registrar toda mudança em `[Unreleased]` no CHANGELOG. Toda mudança que a pessoa percebe ganha também uma frase curta, em português simples e sem termos técnicos (sem arquivos, siglas ou nomes de módulo), na seção `### Para quem usa`, que fica sempre como primeira seção (o aviso de atualização mostra a seção da versão inteira, e é isso que a pessoa lê primeiro; `test/changelog.test.js` confere). Ler só o topo dele (até a primeira versão publicada); se passar de 300 linhas, fecha no commit de release (ver Release). Sem bump de versão fora de release.
- Preferir remover a acumular: o que não é usado sai.
- Na dúvida, perguntar. Nunca inventar API.
- Bug que a IA não consegue reproduzir: log primeiro, correção depois. Pedir o registro antes de mexer no código; só chamar de causa o que o log sustentar, o resto é hipótese e é dito como hipótese. Vale perguntar se outro app tem o mesmo sintoma (pode ser do sistema, não do app).
- Bloqueio de segurança do ambiente (proxy, permissão, leitura de credencial) nunca é contornado: o passo vai para o CI ou para o mantenedor.
- Entrega de arquivo buildado: `dist/index.html` vai pro mantenedor como `busbus_v{versão}.html`, nunca como `index.html` solto.

## Release (regra absoluta)
- Só com confirmação explícita do mantenedor citando a versão ("confirmo release v1.8.0"), na conversa. "Ok", "beleza" ou silêncio não contam.
- A versão é calculada pelo `[Unreleased]`: só correções → PATCH; algo novo ou alterado compatível (inclui Deprecated) → MINOR; quebra de compatibilidade → MAJOR; subir um número zera os seguintes (1.8.0 → 1.8.1 / 1.9.0 / 2.0.0). Número pedido fora da regra: a IA não usa; explica o número certo e o motivo, e o release só sai quando a confirmação citar o número certo.
- Sem confirmação: nada de bump de versão nem de mover `[Unreleased]`.
- A IA nunca cria tag nem Release: o commit `chore(release): vX.Y.Z` na `main` basta, e o CI (`.github/workflows/ci.yml`, job `release`) cria a tag e publica quando vê versão nova com seção no CHANGELOG. Não existe mais disparo manual do workflow.
- Toda atualização vai para os artefatos do Actions (build para vistoria) e a IA avisa com o link da execução do workflow `CI` **daquele commit** (conferir o nome e o commit; nunca a do "pages build and deployment", que também aparece quando `docs/` muda). O mantenedor vistoria e só então pede o release público.
- Ferramenta temporária de teste ou diagnóstico (registro de log, botão de teste) nunca sai em release pública: antes do commit de release ela é removida por inteiro, o que gera nova build e nova vistoria.
- Entre a vistoria e o commit de release, só mudam versão e CHANGELOG; mudou código, nova vistoria.
- Passo a passo depois do "confirmo release vX.Y.Z":
  0. Revisão com contexto limpo: um subagente (ou sessão nova) lê só este arquivo e o diff desde o último release e procura falhas de segurança, quebra de regras e itens do CHANGELOG que não estão no código; os achados vão pro mantenedor, que decide entre lançar assim ou corrigir antes (o que exige nova vistoria). O que ficar sem correção e sem prova vai para `ACHADOS.md`. Antes, conferir que nenhuma ferramenta temporária de teste ou diagnóstico ficou no código (todo código temporário leva o marcador `DIAG-TEMP`; `grep -rn DIAG-TEMP src test worker.js worker-socket.js index.html README.md docs` precisa dar vazio, e o job `release` do CI recusa publicar se não der).
  1. Mover `[Unreleased]` para `## [X.Y.Z] — AAAA-MM-DD` e deixar um `[Unreleased]` vazio. Se o `CHANGELOG.md` passar de 300 linhas, mover as versões anteriores (menos a nova) para `changelog/vA-vB.md`, que nunca mais muda, e terminar o `CHANGELOG.md` com `## [Earlier versions]` e o link para `changelog/` (o título com colchetes impede o link de entrar nas notas da Release).
  2. Subir `"version"` no `package.json` (SemVer: bugfix = PATCH, novidade compatível = MINOR, quebra = MAJOR). `versionName`/`versionCode` do Android vêm dele sozinhos (`MAJOR*10000 + MINOR*100 + PATCH`); nunca editar no `build.gradle`.
  3. Commit `chore(release): vX.Y.Z` e push na `main`.
  4. O CI cria a tag, anexa o mesmo APK que acabou de buildar e usa a seção do CHANGELOG como nota.

## Segredos
- Nunca commitar chaves, keystores, senhas ou `.env`.
- A chave de assinatura já existe (a mesma que o AppMint usava) e **nunca deve ser trocada**: trocar a chave impede que quem já tem o app instalado receba atualização. Se um dia for preciso gerar outra, parar e perguntar.
- Secrets de assinatura: a IA nunca lê nem exibe o conteúdo. Cadastrar secrets no GitHub é sempre tarefa manual do mantenedor (a API de Secrets também é bloqueada, 403, pra esta sessão).

## Idioma
- README e CHANGELOG em português.
- O app é só em português (público regional) e os textos ficam no código, sem arquivos de idioma: decisão mantida (ver abaixo).
- O README sempre tem a seção de transparência sobre IA. Nunca remover.

## Projeto público
- Política de privacidade e termos de uso: `docs/privacy.md` e `docs/terms.md`, publicados no GitHub Pages (`https://rilclesaraiva.github.io/BusBus/privacy` e `/terms`; Settings → Pages → branch `main`, pasta `/docs`). Linkados no README e no bloco Legal de Sobre, nos Ajustes do app (`settings.js`, constantes `PRIVACY_URL`/`TERMS_URL`), que abrem a página do GitHub Pages direto, sem modal de política dentro do app. O Worker só redireciona `/privacy` e `/terms` pra lá (links de versões antigas do app); esse redirect só vale depois do deploy manual do Worker.
- Licenças e atribuições: `docs/licenses.md` (`https://rilclesaraiva.github.io/BusBus/licenses`, constante `LICENSES_URL` em `settings.js`), no bloco Legal de Sobre; abre no navegador, o app não tem modal de licenças. Biblioteca ou serviço novo → `docs/licenses.md` no mesmo commit.
- Coleta nova (SDK, permissão, chamada de rede, cookie) → atualizar a política (`docs/privacy.md`) e o README no mesmo commit (o app só linka a página, não tem resumo próprio).
- Nenhuma afirmação sem respaldo: o que README, política e loja dizem precisa ser verdade no código. Antes de reescrever a política, fazer o inventário a partir do código (permissões, bibliotecas de terceiros, chamadas de rede, armazenamento local). Na dúvida, não afirmar.

## Apoio e contato
- O README termina com a seção de apoio e contato, usando os dados de *Mantenedor*.
- No app: nunca citar doação ou pagamento. Só "Quer apoiar o projeto? Entre no repositório do projeto." com link pro repositório (o modal do Pix e o Buy Me a Coffee saíram do app, inclusive do site, em `[Unreleased]`).

## Notas do build do Android (Capacitor)
- **applicationId**: `com.busbus.app` — o mesmo do APK que o AppMint já publicava, de propósito, pra não quebrar a identidade do app.
- **Assinatura**: a mesma chave do AppMint, confirmada contra o certificado do APK publicado (SHA-256 `5E:18:2D:AE:6F:F3:A9:EF:B2:99:87:29:A6:78:C0:CB:FE:C9:FA:6F:9B:89:5E:25:8C:DC:06:B9:E7:B7:83:75`, alias `release_key`). Vive só como 4 Secrets do repositório (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).
- **O `.p12` do Secret precisa ser o reexportado**, não o original do painel do AppMint: o original usa criptografia legada (RC2-40-CBC) que o JDK 21 não abre (`KeytoolException: Tag number over 30 is not supported`, no `:app:packageRelease`). A correção foi reexportar a MESMA chave com `openssl pkcs12 -legacy` (leitura) e `openssl pkcs12 -export` sem `-legacy` (gravação, AES-256-CBC/PBKDF2); o fingerprint do certificado não muda.
- **Logs completos de uma execução da Action não dá pra ler daqui** (ficam em blob storage da Azure, fora da rede liberada: `gh run view --log` falha com 403). Por isso o workflow tem um passo permanente, "Postar o erro no commit", que posta a saída do build (`build.log`) como comentário no commit quando algo falha; a IA lê com `gh api repos/.../commits/$SHA/comments`.
- **Versões das actions** do workflow vêm do modelo do documento de 20/11/2026 (`setup-java@v6`, `upload-artifact@v7`, `action-gh-release@v3`; `gradle/actions/setup-gradle@v6` é o mesmo que o BoomListener já usa); `setup-node@v4` e `download-artifact@v4` não constam do modelo e não deu pra conferir se há mais novas (repositórios das actions bloqueados pra sessão). O CI é a prova.
- **Armadilhas que já pegaram a Action (histórico, pra não repetir)**: Node precisa ser 22+ (Capacitor CLI 8); o `capacitor.config` tem que ser `.json`, não `.ts`; a action `android-actions/setup-android` é desnecessária e quebrava o build (o runner `ubuntu-latest` já traz o SDK com `android-36`/`build-tools;36.0.0`); o Java tem que ser JDK 21 (o 17 não compila o `capacitor-android` do Capacitor 8).
- O build antigo manual (`busbus.html` pro AppMint) continua como fallback, caso a esteira pare por algum motivo.

## Deploy
- Site: `https://bus-bus-qdmb.vercel.app` (projeto Vercel `bus-bus-qdmb`, time `saraivainspaces-projects`), deploy automático a cada push na `main`.
- Worker: deploy manual pelo mantenedor (painel da Cloudflare ou `wrangler`). O Worker fala com a origem por socket TCP (`worker-socket.js`), porque a origem recusa (403) `fetch()` de Worker da Cloudflare; o Secret `UPSTREAM` do Worker é o endereço da origem. Ordem ao publicar a versão com socket (a ordem importa: o push na `main` apaga a função do Vercel): (1) publicar o Worker, que funciona também com o `UPSTREAM` antigo; (2) trocar o Secret `UPSTREAM` para o endereço da origem; (3) conferir `/allLines/<id>` pelo Worker; (4) só então dar push na `main`; (5) por fim, apagar do Vercel as variáveis `UPSTREAM` e `UPSTREAM_TESTE`. O Vercel só serve o site. Ver ARCHITECTURE.md.

## Decisões mantidas (não propor mudar sem o mantenedor pedir)
- Linhas que o sistema de dados de Belém não liga à parada (ex.: Sideral na Gama Abreu) não aparecem na parada nem no Vem Busão (2026-11-09): é falha da fonte; o BusBus mostra o que a fonte devolve.
- Atualizações ficam numa categoria própria dos Ajustes, "Atualizações", não dentro de "Sistema" (2026-11-27): o BusBus não tem essa categoria.
- Textos do app no código, em português, sem arquivos de idioma (2026-11-27): público regional, só português; refatorar só com pedido.
- R8 com `proguard-android.txt` (só encolhe), não `-optimize` (2026-11-27): o Capacitor usa reflexão e o R8 ainda não foi vistoriado no aparelho.

## Decisões recusadas (não propor de novo sem o mantenedor pedir)
- Backup e restauração de favoritos, histórico e preferências (2026-11-27): foi implementado e removido a pedido ("inútil ou raramente usado"); ficou fora.
- Aviso de ônibus chegando por notificação (sininho na linha da parada) (2026-11-27): foi implementado e removido a pedido; o mantenedor não quer modo de notificação de ônibus.
- Previsão estimada para linhas sem ligação à parada (2026-11-09): foi implementada e removida a pedido; ficou fora.
- Doação ou pagamento dentro do app, inclusive modal do Pix e Buy Me a Coffee (2026-11-04): só o convite ao repositório.
- Modal de licenças dentro do app (2026-11-27): licenças abrem no navegador, em `docs/licenses.md`.
- App falando direto com a API de origem (2026-12-15): o endereço da origem não pode aparecer no código aberto (GPL-3.0) nem no APK; o mantenedor corre risco jurídico se expuser, e por isso o proxy é obrigatório. Fica fora, mesmo que a origem aceite apps nativos.
- Contato com a M2M Control (2026-12-15): o mantenedor não quer procurar a empresa da API de origem.

## Contexto atual
- Foco: alinhamento à versão de 20/11/2026 do documento de estrutura (feito em `[Unreleased]`, sem versão nova; a foto do desenvolvedor fica no armazenamento do app e entra no backup do Android, o que o documento pede para evitar: sem solução simples, aceito; a próxima versão só com "confirmo release vX.Y.Z"; pelo `[Unreleased]` atual seria MINOR).
- Ida à Play Store: pausada por tempo indeterminado (talvez cancelada). Existe app criado no Play Console, sem ficha completa.
- Pendências do documento: vistoria do R8 no aparelho (CI só prova que compila). AAB fora do escopo enquanto a Play estiver pausada.
- Nenhuma ferramenta temporária ativa (o registro de diagnóstico `DIAG-TEMP` foi removido em 2026-12-21).
- A ferramenta temporária `api/teste-origem.js` e a função `api/p.js` foram removidas do código (2026-12-15); falta só apagar as variáveis do Vercel (`UPSTREAM`, `UPSTREAM_TESTE`) depois que o Worker novo estiver no ar.
- Estado do proxy: no ar (até o Worker novo ser publicado) é app → Worker (`fetch` para o Secret `UPSTREAM`, que aponta para a função do Vercel `api/p.js`) → Vercel → origem. No código (ainda não publicado): app → Worker (socket TCP em `worker-socket.js`) → origem, sem Vercel no meio. Pedidos à origem não levam `User-Agent` do BusBus; ele existiu em pedidos do Worker e da função de teste entre ~04:24 e ~05:51 UTC de 2026-12-15 e está no histórico do git.
- Erro do app (2026-12-15): 403, 429 e 5xx da API aparecem como "O sistema de ônibus de Belém não está respondendo agora…" (`SOURCE_DOWN_MSG`, `utils.js`); o número fica só na mensagem do erro/console.
- Pendências do proxy: (1) publicar o Worker novo e trocar o Secret `UPSTREAM` (ordem em *Deploy*); (2) apagar as variáveis do Vercel; (3) logs do Worker desligados pela última troca de Secret; (4) a tela de paradas mandou ~8 pedidos iguais em 2 s quando a origem recusava (`ACHADOS.md`).
- Decidido pelo mantenedor (2026-12-15): voltar a só Cloudflare, sem o Vercel como proxy, com o Worker falando com a origem por socket cru. Fora: o plano combinado (cair para o Vercel em 403).
- Plano B guardado, não implantado (2026-12-15): se a origem bloquear o socket do Worker (ou as faixas de IP da Cloudflare), restaurar `api/p.js` e `vercel.json` do commit `9ef2415`, o último que os tinha, já sem `User-Agent` (`git checkout 9ef2415 -- api/p.js vercel.json`; não usar o `c4c0586`, que ainda identificava o BusBus), recriar a variável `UPSTREAM` no Vercel, apontar o Secret `UPSTREAM` do Worker para o Vercel de novo e atualizar `docs/privacy.md` no mesmo commit (o Vercel volta a receber a posição). Antes, criar a `PROXY_KEY`: a função restaurada não tem chave. Fallback automático (tentar a origem e cair para o Vercel em 403) só se os logs do Worker mostrarem bloqueios repetidos por alguns dias.
- Registro: em 2026-12-15 houve publicações no Worker de produção vindas de mais de uma sessão (via API, via `wrangler`), e uma sobrescreveu a outra. O que está no ar é o `worker.js` do repositório (conferido pelo código implantado às ~05:51 UTC).
- Problemas conhecidos: nenhum registrado.
