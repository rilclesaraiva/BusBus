import { describe, it, expect, vi, afterEach } from "vitest";
import { state } from "../src/modules/state.js";
import { fetchStopsSilent } from "../src/modules/stops.js";
import { resetApiBackoff } from "../src/modules/api.js";

afterEach(() => { vi.restoreAllMocks(); resetApiBackoff(); });

describe("paradas próximas: posição enviada ao Worker", () => {
  it("arredonda a posição do GPS para 6 casas (o Worker não aceita número cru longo)", async () => {
    state.coord = { lat: -1.4558123016357422, lng: -48.49021234567891 };
    state.locSource = "GPS";
    const urls = [];
    globalThis.fetch = vi.fn(async (u) => { urls.push(String(u)); return { ok: true, status: 200, json: async () => [] }; });
    try{ await fetchStopsSilent(); }catch(e){}
    const u = urls.find(x => x.includes("/busStop/"));
    expect(u).toBeTruthy();
    expect(u).toContain("/busStop/-1.455812/-48.490212/");
  });
});
