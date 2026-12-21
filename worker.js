// BusBus API Proxy — Cloudflare Worker
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE
//
// O que isso faz: repassa (proxy) as chamadas que o app BusBus faz pra API
// real, sem que o endereço dessa API apareça em nenhum lugar do código
// HTML/JS que fica dentro do APK. Quem abrir o APK e inspecionar o arquivo
// só vai ver o endereço deste Worker, nunca o da API original.
//
// A URL real NÃO fica escrita aqui no código-fonte — ela vem de uma
// variável de ambiente (env.UPSTREAM), cadastrada como "Secret" direto no
// painel do Cloudflare. Isso é de propósito: este arquivo pode ficar num
// repositório público no GitHub sem revelar a URL real pra ninguém que ler
// o código, porque o valor do Secret nunca é salvo no repositório, só na
// sua conta Cloudflare.
//
// Como cadastrar o Secret (uma vez só):
//   Painel Cloudflare → Workers & Pages → seu Worker → Settings →
//   Variables and Secrets → Add → Type: Secret → Name: UPSTREAM →
//   Value: a URL real da API → Save and deploy.
//
// CORS liberado pra qualquer origem (Access-Control-Allow-Origin: *).
//
// Antes este Worker restringia por origem (só aceitava chamadas vindas de
// "https://appassets.androidplatform.net", a origem que a gente tinha
// observado uma vez nos logs de erro do APK). Isso quebrou o app na prática:
// a origem real que o AppMint usa no WebView, nessa versão/dispositivo,
// era diferente da observada antes — então o navegador bloqueava toda
// chamada, e paradas/linhas paravam de carregar.
//
// Essa restrição nunca foi uma proteção forte mesmo: CORS só impede OUTRO
// SITE de chamar este Worker através do navegador de alguém — não impede
// alguém de chamar direto por fora de um navegador (curl, script, Postman).
// O que de fato protege a API real é o Secret UPSTREAM (nunca aparece no
// código, nem no APK, nem no GitHub) — isso continua intacto.

// Como fala com a origem: por socket TCP (worker-socket.js), e não por fetch().
// O fetch() de um Worker leva sempre os cabeçalhos da Cloudflare (Cf-Worker,
// Cdn-Loop etc.), e a origem recusa (403) pedidos com eles; ver ACHADOS.md.
import { rawFetchText } from "./worker-socket.js";

// As páginas legais (política de privacidade e termos de uso) ficam em docs/
// e são publicadas no GitHub Pages. O Worker só redireciona, pra manter vivos
// os links de versões antigas do app.
const PRIVACY_URL = "https://rilclesaraiva.github.io/BusBus/privacy";
const TERMS_URL = "https://rilclesaraiva.github.io/BusBus/terms";

// Cache curto na memória do Worker (por instância), pra aliviar a carga na API de
// origem sem deixar os dados "velhos" (ônibus se move rápido). Só guarda resposta 200.
// Não existe cache de borda aqui: o socket não passa pela Cache API.
const CACHE_TTL_MS = 5000;

// Registro de erros do Worker (Cloudflare › Observability): só um código curto,
// sem URL, sem posição, sem endereço da origem. Pedidos que deram certo não
// geram registro nenhum.
function logErro(codigo) {
  console.error("busbus_worker", codigo);
}
const CACHE_MAX = 200;
const cache = new Map();
function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.exp < Date.now()) { cache.delete(key); return null; }
  return hit.val;
}
function cacheSet(key, val) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { exp: Date.now() + CACHE_TTL_MS, val });
}
export function clearCache() { cache.clear(); }

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

// Caminhos aceitos (a lista dos endpoints que o app chama; ver api.js e stops.js).
const ID = "\\d{1,9}";
const COORD = "-?\\d{1,3}(?:\\.\\d{1,15})?";
const ALLOWED_PATHS = [
  { re: new RegExp(`^/allLines/${ID}$`) },
  { re: new RegExp(`^/allPoints/${ID}$`) },
  { re: new RegExp(`^/pattern/${ID}/${ID}$`) },
  { re: new RegExp(`^/departure/${ID}/${ID}$`) },
  { re: new RegExp(`^/linesFromBusstop/${ID}/${ID}$`) },
  { re: new RegExp(`^/forecast/lines/fromPoint/${ID}/${ID}$`) },
  { re: new RegExp(`^/all/forecast/${ID}/${ID}/${ID}$`) },
  { re: new RegExp(`^/busStop/${COORD}/${COORD}/${ID}$`), radius: true },
];

export function matchAllowed(pathname) {
  return ALLOWED_PATHS.find((p) => p.re.test(pathname)) || null;
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders();

    // Preflight do navegador
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "method_not_allowed" }), {
        status: 405,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const url = new URL(request.url);

    // Caminho de teste rápido: abrir a URL do Worker direto no navegador
    // sem nenhum path extra mostra essa mensagem, em vez de tentar proxiar.
    if (url.pathname === "/" || url.pathname === "") {
      return new Response(
        JSON.stringify({ status: "ok", service: "busbus-api-proxy" }),
        { status: 200, headers: { ...cors, "Content-Type": "application/json" } }
      );
    }

    // Páginas legais: redireciona pro GitHub Pages. Não precisa de CORS nem do
    // Secret UPSTREAM, então fica antes dessa checagem.
    if (url.pathname === "/privacy" || url.pathname === "/privacy-policy") {
      return Response.redirect(PRIVACY_URL, 301);
    }
    if (url.pathname === "/terms") {
      return Response.redirect(TERMS_URL, 301);
    }

    if (!env.UPSTREAM) {
      logErro("upstream_not_configured");
      // O Secret UPSTREAM ainda não foi cadastrado no painel do Cloudflare.
      return new Response(
        JSON.stringify({ error: "upstream_not_configured" }),
        { status: 500, headers: { ...cors, "Content-Type": "application/json" } }
      );
    }

    // Só os caminhos que o app realmente usa (lista fechada, números e
    // coordenadas validados): qualquer outra coisa nunca chega à API de
    // origem. Antes, o Worker repassava qualquer caminho e query.
    const allowed = matchAllowed(url.pathname);
    if (!allowed) {
      return new Response(JSON.stringify({ error: "not_found" }), {
        status: 404,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    // Único parâmetro de query aceito: radiusInMeters (só em /busStop).
    let query = "";
    if (allowed.radius) {
      const r = url.searchParams.get("radiusInMeters");
      if (r !== null) {
        if (!/^\d{1,5}$/.test(r)) {
          return new Response(JSON.stringify({ error: "bad_request" }), {
            status: 400,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }
        query = "?radiusInMeters=" + r;
      }
    }
    const upstreamUrl = env.UPSTREAM + url.pathname + query;

    try {
      let res = cacheGet(upstreamUrl);
      if (!res) {
        res = await rawFetchText(upstreamUrl, { "Accept": "application/json" });
        if (res.status === 200) cacheSet(upstreamUrl, res);
      }
      // Só o código do problema vai pro registro do Cloudflare: nunca o
      // caminho, a query ou qualquer coisa que traga posição ou o endereço.
      if (res.status !== 200) logErro(`upstream_status_${res.status}`);
      return new Response(res.text, {
        status: res.status,
        headers: { ...cors, "Content-Type": res.contentType },
      });
    } catch (e) {
      logErro(/^[a-z_]{1,40}$/.test(e && e.message) ? e.message : "upstream_error");
      return new Response(JSON.stringify({ error: "upstream_unreachable" }), {
        status: 502,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
  },
};
