import { describe, it, expect, vi, afterEach } from "vitest";
import { api, ensureAllLines, getPatternSegments, fetchLinesAtStop } from "../src/modules/api.js";
import { BASE, CITY } from "../src/modules/state.js";

function mockFetch(handler){
  globalThis.fetch = vi.fn(async (url) => handler(String(url)));
}
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

afterEach(() => { vi.restoreAllMocks(); });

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
});
