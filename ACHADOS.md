# Achados

Achados de revisão e hipóteses ainda não provadas. Não agir sobre eles sem o mantenedor pedir. Ao provar, anotar ao lado (provado / refutado / corrigido, data e commit), sem apagar.

## Hipóteses

- **Download da atualização sem checar `https`** (2026-11-27, hipótese, não provada): `updates.js` abre a URL da Release com `window.open(pendingUrl)`. A URL vem da API de Releases do GitHub e `parseRelease` só aceita o que a API devolve, mas não há checagem explícita de que o endereço começa com `https://github.com/rilclesaraiva/BusBus/`. Se a resposta fosse adulterada, o app abriria outro endereço. Risco baixo (a consulta é HTTPS direto ao GitHub); validar o prefixo custaria uma linha. Falta decidir com o mantenedor.
- **Versões de actions não conferidas** (2026-11-27, não verificável daqui): `actions/setup-node@v4`, `actions/download-artifact@v4` e `gradle/actions/setup-gradle@v6` não constam do modelo do documento ou não deu pra conferir se há versão mais nova (os repositórios das actions são bloqueados pra sessão). O CI é a prova de que funcionam; conferir pela página de cada action quando der.

- **Pedidos repetidos à origem quando ela recusa** (2026-12-15, observado nos logs do Worker, não corrigido): com a origem devolvendo 403, a tela de paradas mandou ~8 pedidos iguais em menos de 2 s (parte foi o mantenedor tocando em "Tentar de novo"; não se sabe se parte vem de laço de tentativas no código). Se houver laço, convém limitar (espera crescente ou parar após falha). Sem ação até o mantenedor pedir.
- **Origem recusa pedidos de Worker da Cloudflare** (2026-12-15, provado em teste, tratado com `api/p.js` no commit c4c0586): a API de origem devolve 403 (nginx puro) a pedidos feitos com `fetch` de um Worker, com ou sem `User-Agent`, mas aceita o mesmo pedido vindo do Vercel e o mesmo pedido vindo de socket cru saindo da Cloudflare, sem os cabeçalhos que a Cloudflare acrescenta (`Cf-Worker`, `Cdn-Loop`, `Cf-Ew-Via`, `Cf-Ray`, `Cf-Visitor`). Logo o bloqueio é por cabeçalho (ou conjunto deles), não por IP nem por região; qual deles não foi isolado. Não se sabe se a regra é recente, acidental ou permanente. Situação: o app roda pela cadeia Worker → Vercel. Voltar a só Cloudflare está em aberto; decisão do mantenedor. Ideia discutida e ainda não aprovada: Worker tenta a origem direto e cai para o Vercel em 403, com memória de ~5 min.

## Observações de estrutura (sem ação até o mantenedor pedir)

- **Ciclos de importação** (2026-11-27, medido): `npx madge --circular --extensions js src/app.js` lista 17 caminhos, em volta de `nav.js` e entre `settings.js` e `updates.js`. Funcionam hoje; ver `ARCHITECTURE.md`.
- **Arquivos acima de 300 linhas** (2026-11-27, medido): `stops.js` (~740), `trip-planner.js` (~670), `settings.js` (~510). `itinerarios.js` (~8500) é dados.
- **Aviso de atualização**: o BoomListener (mesmo mantenedor) mostra o aviso como item recolhível dentro dos Ajustes; o BusBus segue o `CLAUDE.md` (painel de baixo, ver "Atualizações"). Decisão do mantenedor se quer alinhar os dois.
- **Ícone da notificação de chegada** (removido junto com o aviso de chegada, 2026-11-27, a pedido do mantenedor; mantido só como histórico): sem ícone próprio, o Android usa o ícone padrão do sistema (`ic_dialog_info`). Ícone próprio exige mexer em recursos do app (o `CLAUDE.md` diz que o ícone só muda a pedido).
- **Alarme inexato** (removido junto com o aviso de chegada, 2026-11-27; mantido só como histórico): o aviso de chegada usa agendamento inexato (`allowWhileIdle`); em modo de economia de bateria o Android pode atrasar alguns minutos. Alarme exato exigiria a permissão `SCHEDULE_EXACT_ALARM` com autorização da pessoa nas configurações. Só vale mexer depois de a vistoria no aparelho mostrar atraso real.
