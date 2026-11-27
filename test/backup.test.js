import { describe, it, expect, beforeEach } from "vitest";
import { buildBackup, parseBackup, applyBackup, backupFileName, describeBackup, BACKUP_FORMAT } from "../src/modules/backup.js";

function memStorage(init = {}){
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

const FAV = [{ id: 11, name: "Gama Abreu", lat: -1.4, lng: -48.5 }, { id: "22", name: "Doca" }];

describe("backup", () => {
  let st;
  beforeEach(() => {
    st = memStorage({
      busbus_favorites: JSON.stringify(FAV),
      busbus_search_history_ponto: JSON.stringify(["doca", "ver-o-peso"]),
      busbus_search_history_linha: JSON.stringify(["Sideral"]),
      busbus_radar_radius: "900", busbus_theme: "dark", busbus_map_theme: "auto", busbus_rotation_enabled: "1",
      busbus_last_coord: JSON.stringify({ lat: 1, lng: 2 }),
      busbus_dev_photo: "data:xxx",
    });
  });

  it("ida e volta preserva os dados", () => {
    const b = buildBackup(st, "1.8.0", new Date("2026-11-27T10:00:00Z"));
    expect(b.app).toBe("busbus");
    expect(b.format).toBe(BACKUP_FORMAT);
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    expect(r.data.favorites).toEqual(FAV);
    expect(r.data.searchHistory).toEqual({ ponto: ["doca", "ver-o-peso"], linha: ["Sideral"] });
    expect(r.data.preferences).toEqual({ radarRadius: 900, theme: "dark", mapTheme: "auto", rotationEnabled: true });
    const st2 = memStorage();
    applyBackup(r.data, st2);
    expect(JSON.parse(st2.getItem("busbus_favorites"))).toEqual(FAV);
    expect(st2.getItem("busbus_radar_radius")).toBe("900");
    expect(st2.getItem("busbus_rotation_enabled")).toBe("1");
  });

  it("não leva localização nem caches", () => {
    const text = JSON.stringify(buildBackup(st, "1.8.0"));
    expect(text).not.toContain("last_coord");
    expect(text).not.toContain("data:xxx");
  });

  it("rejeita arquivo de outro app, formato novo e lixo", () => {
    expect(parseBackup("não é json").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: "boomlistener", format: 1, data: {} })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: "busbus", format: BACKUP_FORMAT + 1, data: {} })).error).toMatch(/mais nova/);
    expect(parseBackup(JSON.stringify({ app: "busbus", format: 1 })).ok).toBe(false);
    expect(parseBackup("null").ok).toBe(false);
  });

  it("descarta valores inválidos em vez de gravar", () => {
    const r = parseBackup(JSON.stringify({ app: "busbus", format: 1, data: {
      favorites: [{ id: 1, name: "ok" }, { id: 1, name: "duplicada" }, { name: "sem id" }, "x", null],
      searchHistory: { ponto: ["a", 5, "", "b"], linha: "nada", outro: ["x"] },
      preferences: { radarRadius: 99999, theme: "rosa", mapTheme: "dark", rotationEnabled: "sim" },
    } }));
    expect(r.ok).toBe(true);
    expect(r.data.favorites).toEqual([{ id: 1, name: "ok" }]);
    expect(r.data.searchHistory).toEqual({ ponto: ["a", "b"] });
    expect(r.data.preferences).toEqual({ mapTheme: "dark" });
  });

  it("restaurar sem preferência no arquivo não mexe nas atuais", () => {
    const r = parseBackup(JSON.stringify({ app: "busbus", format: 1, data: { favorites: [], searchHistory: {}, preferences: {} } }));
    applyBackup(r.data, st);
    expect(st.getItem("busbus_theme")).toBe("dark");
    expect(JSON.parse(st.getItem("busbus_favorites"))).toEqual([]);
  });

  it("nome do arquivo e descrição", () => {
    expect(backupFileName(new Date(2026, 10, 7))).toBe("busbus_backup_2026-11-07.json");
    expect(describeBackup({ favorites: FAV, searchHistory: { ponto: ["a"] }, preferences: { theme: "dark" } }))
      .toBe("2 paradas favoritas, 1 busca no histórico e 1 preferência");
  });
});
