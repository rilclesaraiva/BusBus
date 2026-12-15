// Repasse da API de transporte, no Vercel (rota /api/p/..., ver rewrites em vercel.json) (região de São Paulo, ver vercel.json).
// Por que existe: a API de origem passou a recusar (403) os pedidos de Workers da Cloudflare (cabeçalhos Cf-Worker, Cdn-Loop etc.),
// mas aceita os do Vercel (teste de 2026-12-15). O Worker da Cloudflare continua sendo o endereço
// que o app conhece e agora repassa para esta função, que fala com a origem.
// Mesma lista fechada de caminhos do worker.js (matchAllowed); o endereço da origem vem da
// variável de ambiente UPSTREAM do Vercel (nunca fica no repositório).
import { matchAllowed } from "../worker.js";

const USER_AGENT = "BusBus/1.8 (+https://github.com/rilclesaraiva/BusBus)";

function json(res, status, obj) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.send(JSON.stringify(obj));
}

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });

  // Enquanto a variável UPSTREAM não existir, usa a do teste (UPSTREAM_TESTE).
  const base = process.env.UPSTREAM || process.env.UPSTREAM_TESTE;
  if (!base) return json(res, 500, { error: "upstream_not_configured" });

  // O vercel.json reescreve /api/p/<caminho> para /api/p?path=<caminho>.
  const url = new URL(req.url, "http://localhost");
  const pathname = "/" + (url.searchParams.get("path") || "");
  const allowed = matchAllowed(pathname);
  if (!allowed) return json(res, 404, { error: "not_found" });

  let query = "";
  if (allowed.radius) {
    const r = url.searchParams.get("radiusInMeters");
    if (r !== null) {
      if (!/^\d{1,5}$/.test(r)) return json(res, 400, { error: "bad_request" });
      query = "?radiusInMeters=" + r;
    }
  }

  try {
    const up = await fetch(base + pathname + query, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    const body = await up.text();
    res.status(up.status);
    res.setHeader("Content-Type", up.headers.get("content-type") || "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.send(body);
  } catch (e) {
    json(res, 502, { error: "upstream_unreachable" });
  }
}
