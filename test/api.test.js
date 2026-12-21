import { describe, it, expect, vi, afterEach } from "vitest";
import { api, resetApiBackoff, BACKOFF_BASE_MS, ensureAllLines, getPatternSegments, fetchLinesAtStop } from "../src/modules/api.js";
import { BASE, CITY } from "../src/modules/state.js";

function mockFetch(handler){
  globalThis.fetch = vi.fn(async (url) => handler(String(url)));
}
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); resetApiBackoff(); });

describe("camada de API", () => {
  it("api() chama BASE + caminho e devolve o JSON", async () => {
    mockFetch(url => { expect(url).toBe(`${BASE}/x/1`); return json({ a: 1 }); });
    expect(await api("/x/1")).toEqual({ a: 1 });
  });

  it("api() vira erro 'HTTP n' quando o servidor responde com falha", async () => {
    mockFetch(() => json({}, 502));
    await expect(api("/x")).rejects.toThrow("HTTP 502");
  });

  it("getPatternSegments devolve [] se a chamada falha, sem lançar", async () => {
    mockFetch(() => json({}, 500));
    expect(await getPatternSegments(987654)).toEqual([]);
  });

  it("fetchLinesAtStop usa o endpoint da parada e descarta item sem linha ou padrão", async () => {
    mockFetch(url => {
      expect(url).toBe(`${BASE}/forecast/lines/fromPoint/55/${CITY}`);
      return json([
        { busServiceId: 1, patternId: 2, busServiceNumber: "A1", nameLine: "Centro", destination: "Doca" },
        { busServiceId: 3 },
        { patternId: 4 },
      ]);
    });
    expect(await fetchLinesAtStop(55)).toEqual([{ busServiceId: 1, patternId: 2, numero: "A1", name: "Centro", dest: "Doca" }]);
  });

  it("ensureAllLines normaliza o formato e guarda em cache (uma só chamada)", async () => {
    mockFetch(() => json([{ id: 9, numero: "100", name: "Sideral", trajetos: [{ id_migracao: 7, nome: "Ida", _id: "z" }] }, { id: 10 }]));
    const a = await ensureAllLines();
    expect(a[0]).toEqual({ id: 9, numero: "100", name: "Sideral", trajetos: [{ id: 7, nome: "Ida", _id: "z" }] });
    expect(a[1]).toEqual({ id: 10, numero: "", name: "Linha", trajetos: [] });
    await ensureAllLines();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("depois de 403 o app espera: o segundo pedido nem vai à rede", async () => {
    vi.useFakeTimers();
    mockFetch(() => json({}, 403));
    await expect(api("/a")).rejects.toMatchObject({ status: 403 });
    await expect(api("/b")).rejects.toMatchObject({ status: 403 });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("a espera dobra a cada falha seguida e acaba sozinha", async () => {
    vi.useFakeTimers();
    mockFetch(() => json({}, 403));
    await expect(api("/a")).rejects.toThrow();
    vi.advanceTimersByTime(BACKOFF_BASE_MS - 1);
    await expect(api("/a")).rejects.toThrow();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await expect(api("/a")).rejects.toThrow();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(BACKOFF_BASE_MS * 2 - 1);
    await expect(api("/a")).rejects.toThrow();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    await expect(api("/a")).rejects.toThrow();
    expect(globalThis.fetch).toHaveBeenCalledTimes(3);
  });

  it("uma resposta boa zera a espera", async () => {
    vi.useFakeTimers();
    let ok = false;
    mockFetch(() => ok ? json([1]) : json({}, 429));
    await expect(api("/a")).rejects.toThrow();
    vi.advanceTimersByTime(BACKOFF_BASE_MS);
    ok = true;
    expect(await api("/a")).toEqual([1]);
    expect(await api("/b")).toEqual([1]);
    expect(globalThis.fetch).toHaveBeenCalledTimes(3);
  });

  it("erro de uma rota só (404, 500) não pausa as outras", async () => {
    mockFetch(url => url.endsWith("/ruim") ? json({}, 500) : json({ ok: 1 }));
    await expect(api("/ruim")).rejects.toThrow("HTTP 500");
    expect(await api("/boa")).toEqual({ ok: 1 });
  });

  it("pedidos iguais ao mesmo tempo viram um só", async () => {
    mockFetch(() => json({ n: 1 }));
    const [a, b, c] = await Promise.all([api("/x"), api("/x"), api("/x")]);
    expect(a).toEqual({ n: 1 }); expect(b).toEqual({ n: 1 }); expect(c).toEqual({ n: 1 });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("rajada de falhas em paralelo conta como uma só: a espera continua 5 s", async () => {
    vi.useFakeTimers();
    mockFetch(() => json({}, 403));
    await Promise.allSettled([api("/a"), api("/b"), api("/c")]);
    expect(globalThis.fetch).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(BACKOFF_BASE_MS);
    await expect(api("/d")).rejects.toThrow();
    expect(globalThis.fetch).toHaveBeenCalledTimes(4);
  });
});
