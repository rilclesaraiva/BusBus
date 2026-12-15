// BusBus API Proxy — cliente HTTP/1.1 sobre socket TCP (Cloudflare Workers)
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE
//
// Por que existe: o fetch() de um Worker sempre recebe da borda da Cloudflare
// os cabeçalhos Cf-Ray, Cf-Worker, Cdn-Loop, Cf-Ew-Via e Cf-Visitor, que não
// dá pra remover pelo código, e a API de origem recusa (403) pedidos com eles
// (ver ACHADOS.md). Com connect() (cloudflare:sockets) o pedido HTTP é escrito
// à mão: só vão os cabeçalhos que passamos aqui.
//
// Só faz GET, que é tudo que o Worker repassa. Lê a resposta inteira (Content-Length,
// chunked ou até o fechamento da conexão), recusa resposta cortada e sem fim
// claro, e limita o tempo e o tamanho.
import { connect as cfConnect } from "cloudflare:sockets";

const DEFAULT_TIMEOUT_MS = 8000; // abaixo dos 10 s que o app espera
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const enc = new TextEncoder();

function concat(parts, total) {
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

function latin1(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function indexOfCRLF(buf, from) {
  for (let i = from; i < buf.length - 1; i++) {
    if (buf[i] === 13 && buf[i + 1] === 10) return i;
  }
  return -1;
}

function indexOfHeaderEnd(buf) {
  for (let i = 0; i < buf.length - 3; i++) {
    if (buf[i] === 13 && buf[i + 1] === 10 && buf[i + 2] === 13 && buf[i + 3] === 10) return i;
  }
  return -1;
}

// Devolve { body, complete }: complete só é true quando o chunk final (tamanho 0) chegou.
export function decodeChunked(buf) {
  const parts = [];
  let total = 0;
  let pos = 0;
  while (pos < buf.length) {
    const eol = indexOfCRLF(buf, pos);
    if (eol < 0) return { body: concat(parts, total), complete: false };
    const size = parseInt(latin1(buf.subarray(pos, eol)).split(";")[0].trim(), 16);
    if (Number.isNaN(size) || size < 0) throw new Error("bad_chunk");
    pos = eol + 2;
    if (size === 0) return { body: concat(parts, total), complete: true };
    if (pos + size > buf.length) return { body: concat(parts, total), complete: false };
    parts.push(buf.subarray(pos, pos + size));
    total += size;
    pos += size + 2;
  }
  return { body: concat(parts, total), complete: false };
}

// Lê os bytes crus de uma resposta HTTP/1.x e devolve { status, headers (Map, minúsculas), body }.
export function parseHttpResponse(buf) {
  const end = indexOfHeaderEnd(buf);
  if (end < 0) throw new Error("bad_response");
  const lines = latin1(buf.subarray(0, end)).split("\r\n");
  const m = /^HTTP\/1\.[01] (\d{3})/.exec(lines[0]);
  if (!m) throw new Error("bad_status_line");
  const headers = new Map();
  for (let i = 1; i < lines.length; i++) {
    const idx = lines[i].indexOf(":");
    if (idx > 0) headers.set(lines[i].slice(0, idx).trim().toLowerCase(), lines[i].slice(idx + 1).trim());
  }
  const status = Number(m[1]);
  let body = buf.subarray(end + 4);
  const te = (headers.get("transfer-encoding") || "").toLowerCase();
  if (te.includes("chunked")) {
    const r = decodeChunked(body);
    if (!r.complete) throw new Error("truncated_response");
    body = r.body;
  } else if (headers.has("content-length")) {
    const n = parseInt(headers.get("content-length"), 10);
    if (Number.isNaN(n) || n < 0) throw new Error("bad_content_length");
    if (body.length < n) throw new Error("truncated_response");
    body = body.subarray(0, n);
  } else if (status < 200 || status === 204 || status === 304) {
    body = body.subarray(0, 0);
  }
  return { status, headers, body };
}

async function readAll(socket, deadline) {
  const reader = socket.readable.getReader();
  const parts = [];
  let total = 0;
  try {
    while (true) {
      const left = deadline - Date.now();
      if (left <= 0) throw new Error("socket_timeout");
      let timer;
      const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("socket_timeout")), left); });
      let r;
      try { r = await Promise.race([reader.read(), timeout]); } finally { clearTimeout(timer); }
      if (r.done) break;
      parts.push(r.value);
      total += r.value.length;
      if (total > MAX_BYTES) throw new Error("response_too_large");
    }
  } finally {
    try { reader.releaseLock(); } catch (_) { /* já solto */ }
  }
  return concat(parts, total);
}

function assertNoLineBreak(s) {
  if (/[\r\n]/.test(s)) throw new Error("invalid_request");
}

async function requestOnce(urlStr, headers, connect, timeoutMs) {
  const u = new URL(urlStr);
  const secure = u.protocol === "https:";
  if (!secure && u.protocol !== "http:") throw new Error("unsupported_protocol");
  const port = u.port ? Number(u.port) : secure ? 443 : 80;
  const target = u.pathname + u.search;
  assertNoLineBreak(target);
  let head = `GET ${target} HTTP/1.1\r\nHost: ${u.host}\r\n`;
  for (const [k, v] of Object.entries(headers || {})) {
    assertNoLineBreak(k); assertNoLineBreak(String(v));
    head += `${k}: ${v}\r\n`;
  }
  head += "Accept-Encoding: identity\r\nConnection: close\r\n\r\n";

  const deadline = Date.now() + timeoutMs;
  const socket = connect({ hostname: u.hostname, port }, { secureTransport: secure ? "on" : "off", allowHalfOpen: false });
  try {
    const writer = socket.writable.getWriter();
    await writer.write(enc.encode(head));
    writer.releaseLock();
    return { url: u, res: parseHttpResponse(await readAll(socket, deadline)) };
  } finally {
    try { await socket.close(); } catch (_) { /* já fechado */ }
  }
}

async function gunzipIfNeeded(res) {
  const ce = (res.headers.get("content-encoding") || "").toLowerCase();
  if (ce !== "gzip" && ce !== "deflate") return res.body;
  const ds = new DecompressionStream(ce);
  return new Uint8Array(await new Response(new Response(res.body).body.pipeThrough(ds)).arrayBuffer());
}

// GET sem cabeçalhos da Cloudflare. Devolve { status, contentType, text }.
// "options.connect" existe só pros testes; "options.timeoutMs" limita o pedido inteiro.
export async function rawFetchText(urlStr, headers, options = {}) {
  const connect = options.connect || cfConnect;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  let current = urlStr;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const { url, res } = await requestOnce(current, headers, connect, timeoutMs);
    const loc = res.headers.get("location");
    if ([301, 302, 303, 307, 308].includes(res.status) && loc) {
      const next = new URL(loc, url);
      // Só segue redirecionamento dentro do mesmo servidor.
      if (next.origin !== url.origin) throw new Error("redirect_other_origin");
      current = next.toString();
      continue;
    }
    const bytes = await gunzipIfNeeded(res);
    return {
      status: res.status,
      contentType: res.headers.get("content-type") || "application/json",
      text: new TextDecoder().decode(bytes),
    };
  }
  throw new Error("too_many_redirects");
}
