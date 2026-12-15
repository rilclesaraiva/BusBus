import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import handler from "../api/p.js";

function fakeRes() {
  const r = { code: 200, headers: {}, body: null };
  r.status = (c) => ((r.code = c), r);
  r.setHeader = (k, v) => ((r.headers[k] = v), r);
  r.send = (b) => ((r.body = b), r);
  return r;
}
// Imita o que o rewrite do vercel.json entrega à função: /api/p/<caminho>?x=1 vira /api/p?path=<caminho>&x=1
const call = (url, method = "GET") => {
  const [pathPart, qs] = url.replace(/^\/api\/p\//, "").split("?");
  url = "/api/p?path=" + pathPart + (qs ? "&" + qs : "");
  const res = fakeRes();
  return handler({ method, url }, res).then(() => res);
};

describe("função do Vercel que repassa para a origem", () => {
  beforeEach(() => {
    process.env.UPSTREAM = "https://origem.exemplo/api";
    vi.stubGlobal("fetch", vi.fn(async () => new Response('[{"id":1}]', { status: 200, headers: { "content-type": "application/json" } })));
  });
  afterEach(() => {
    delete process.env.UPSTREAM;
    delete process.env.UPSTREAM_TESTE;
    vi.unstubAllGlobals();
  });

  it("repassa um caminho permitido, sem identificar o BusBus, e devolve o corpo e o status da origem", async () => {
    const res = await call("/api/p/allLines/1224");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://origem.exemplo/api/allLines/1224");
    expect(init.headers["User-Agent"]).toBeUndefined();
    expect(res.code).toBe(200);
    expect(res.body).toBe('[{"id":1}]');
  });

  it("passa o raio na parada e recusa raio inválido", async () => {
    await call("/api/p/busStop/-1.45/-48.49/1224?radiusInMeters=600");
    expect(fetch.mock.calls[0][0]).toBe("https://origem.exemplo/api/busStop/-1.45/-48.49/1224?radiusInMeters=600");
    const bad = await call("/api/p/busStop/-1.45/-48.49/1224?radiusInMeters=abc");
    expect(bad.code).toBe(400);
  });

  it("não repassa caminho fora da lista nem método diferente de GET", async () => {
    expect((await call("/api/p/qualquer/coisa")).code).toBe(404);
    expect((await call("/api/p/allLines/1224", "POST")).code).toBe(405);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("devolve 403 da origem como está e 502 se a origem não responde", async () => {
    fetch.mockResolvedValueOnce(new Response("nope", { status: 403 }));
    expect((await call("/api/p/allLines/1224")).code).toBe(403);
    fetch.mockRejectedValueOnce(new Error("x"));
    expect((await call("/api/p/allLines/1224")).code).toBe(502);
  });

  it("usa UPSTREAM_TESTE enquanto UPSTREAM não existe e dá 500 sem nenhuma", async () => {
    delete process.env.UPSTREAM;
    process.env.UPSTREAM_TESTE = "https://teste.exemplo/api";
    await call("/api/p/allLines/1224");
    expect(fetch.mock.calls[0][0]).toBe("https://teste.exemplo/api/allLines/1224");
    delete process.env.UPSTREAM_TESTE;
    expect((await call("/api/p/allLines/1224")).code).toBe(500);
  });
});
