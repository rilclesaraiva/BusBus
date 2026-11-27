import { describe, it, expect, vi, afterEach } from "vitest";
import worker, { matchAllowed } from "../worker.js";

const env = { UPSTREAM: "https://origem.example" };
const call = (path) => worker.fetch(new Request("https://w.example" + path), env);

afterEach(() => vi.restoreAllMocks());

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
    const f = vi.spyOn(globalThis, "fetch");
    const r = await call("/qualquer/coisa");
    expect(r.status).toBe(404);
    expect(f).not.toHaveBeenCalled();
  });

  it("repassa só radiusInMeters e descarta outras queries", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("[]", { status: 200 }));
    const r = await call("/busStop/-1.4/-48.4/1224?radiusInMeters=500&x=1&y=2");
    expect(r.status).toBe(200);
    expect(f.mock.calls[0][0]).toBe("https://origem.example/busStop/-1.4/-48.4/1224?radiusInMeters=500");
  });

  it("radiusInMeters inválido dá 400", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    const r = await call("/busStop/-1.4/-48.4/1224?radiusInMeters=1e9");
    expect(r.status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it("query em outro caminho é descartada", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("[]", { status: 200 }));
    await call("/allLines/1224?foo=bar");
    expect(f.mock.calls[0][0]).toBe("https://origem.example/allLines/1224");
  });

  it("método diferente de GET dá 405", async () => {
    const r = await worker.fetch(new Request("https://w.example/allLines/1224", { method: "POST" }), env);
    expect(r.status).toBe(405);
  });
});
