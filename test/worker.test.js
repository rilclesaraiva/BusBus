import { describe, it, expect, vi, beforeEach } from "vitest";

// O Worker fala com a origem por socket (worker-socket.js); aqui o cliente é simulado.
vi.mock("../worker-socket.js", () => ({ rawFetchText: vi.fn() }));

import worker, { matchAllowed, clearCache } from "../worker.js";
import { rawFetchText } from "../worker-socket.js";

const env = { UPSTREAM: "https://origem.example" };
const call = (path) => worker.fetch(new Request("https://w.example" + path), env);
const ok = (text = "[]") => ({ status: 200, contentType: "application/json", text });

beforeEach(() => {
  clearCache();
  rawFetchText.mockReset();
});

describe("worker: caminhos aceitos", () => {
  it.each([
    "/allLines/1224",
    "/allPoints/1224",
    "/pattern/2918/1224",
    "/departure/2918/1224",
    "/linesFromBusstop/165459/1224",
    "/forecast/lines/fromPoint/165459/1224",
    "/all/forecast/165459/8001/1224",
    "/busStop/-1.4558/-48.4902/1224",
    "/busStop/-1.4558123016357422/-48.49021234567891/1224",
  ])("aceita %s", (p) => expect(matchAllowed(p)).not.toBeNull());

  it.each([
    "/",
    "/admin",
    "/pattern/abc/1224",
    "/pattern/2918/1224/extra",
    "/pattern/../secret",
    "/busStop/x/y/1224",
    "//evil.example/allLines/1224",
  ])("recusa %s", (p) => expect(matchAllowed(p)).toBeNull());
});

describe("worker: repasse", () => {
  it("caminho fora da lista dá 404 e não chama a origem", async () => {
    const r = await call("/qualquer/coisa");
    expect(r.status).toBe(404);
    expect(rawFetchText).not.toHaveBeenCalled();
  });

  it("repassa só radiusInMeters e descarta outras queries", async () => {
    rawFetchText.mockResolvedValue(ok());
    const r = await call("/busStop/-1.4/-48.4/1224?radiusInMeters=500&x=1&y=2");
    expect(r.status).toBe(200);
    expect(rawFetchText.mock.calls[0][0]).toBe("https://origem.example/busStop/-1.4/-48.4/1224?radiusInMeters=500");
  });

  it("radiusInMeters inválido dá 400", async () => {
    const r = await call("/busStop/-1.4/-48.4/1224?radiusInMeters=1e9");
    expect(r.status).toBe(400);
    expect(rawFetchText).not.toHaveBeenCalled();
  });

  it("query em outro caminho é descartada", async () => {
    rawFetchText.mockResolvedValue(ok());
    await call("/allLines/1224?foo=bar");
    expect(rawFetchText.mock.calls[0][0]).toBe("https://origem.example/allLines/1224");
  });

  it("pede à origem só com o cabeçalho Accept (nada que identifique o BusBus ou a Cloudflare)", async () => {
    rawFetchText.mockResolvedValue(ok());
    await call("/allLines/1224");
    expect(rawFetchText.mock.calls[0][1]).toEqual({ Accept: "application/json" });
  });

  it("devolve o corpo, o tipo e o status da origem (inclusive erros)", async () => {
    rawFetchText.mockResolvedValue({ status: 403, contentType: "text/html", text: "nope" });
    const r = await call("/allLines/1224");
    expect(r.status).toBe(403);
    expect(r.headers.get("Content-Type")).toBe("text/html");
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await r.text()).toBe("nope");
  });

  it("falha de conexão com a origem dá 502", async () => {
    rawFetchText.mockRejectedValue(new Error("socket_timeout"));
    const r = await call("/allLines/1224");
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ error: "upstream_unreachable" });
  });

  it("método diferente de GET dá 405", async () => {
    const r = await worker.fetch(new Request("https://w.example/allLines/1224", { method: "POST" }), env);
    expect(r.status).toBe(405);
  });

  it("sem o Secret UPSTREAM dá 500", async () => {
    const r = await worker.fetch(new Request("https://w.example/allLines/1224"), {});
    expect(r.status).toBe(500);
  });
});

describe("worker: cache curto na memória", () => {
  it("repete a mesma consulta em até 5 s sem ir de novo à origem", async () => {
    rawFetchText.mockResolvedValue(ok('[{"id":1}]'));
    const a = await call("/allLines/1224");
    const b = await call("/allLines/1224");
    expect(await a.text()).toBe('[{"id":1}]');
    expect(await b.text()).toBe('[{"id":1}]');
    expect(rawFetchText).toHaveBeenCalledTimes(1);
  });

  it("não guarda resposta de erro", async () => {
    rawFetchText.mockResolvedValue({ status: 403, contentType: "text/html", text: "x" });
    await call("/allLines/1224");
    await call("/allLines/1224");
    expect(rawFetchText).toHaveBeenCalledTimes(2);
  });

  it("expira depois de 5 s", async () => {
    vi.useFakeTimers();
    try {
      rawFetchText.mockResolvedValue(ok());
      await call("/allLines/1224");
      vi.advanceTimersByTime(5001);
      await call("/allLines/1224");
      expect(rawFetchText).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("worker: páginas legais", () => {
  it.each([["/privacy", "privacy"], ["/privacy-policy", "privacy"], ["/terms", "terms"]])("%s redireciona", async (p, alvo) => {
    const r = await call(p);
    expect(r.status).toBe(301);
    expect(r.headers.get("Location")).toContain("/BusBus/" + alvo);
    expect(rawFetchText).not.toHaveBeenCalled();
  });
});

describe("worker: registro de erros", () => {
  it("erro da origem vira só um código no console, sem caminho nem posição", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    rawFetchText.mockResolvedValue({ status: 403, contentType: "text/html", text: "x" });
    await call("/busStop/-1.4558/-48.4902/1224?radiusInMeters=500");
    rawFetchText.mockRejectedValue(new Error("socket_timeout"));
    await call("/allPoints/1224");
    const saida = JSON.stringify(spy.mock.calls);
    expect(saida).toContain("upstream_status_403");
    expect(saida).toContain("socket_timeout");
    expect(saida).not.toMatch(/1\.4558|48\.4902|origem\.example|busStop|allPoints/);
    spy.mockRestore();
  });

  it("resposta boa não gera registro", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    rawFetchText.mockResolvedValue(ok());
    await call("/allLines/1224");
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
