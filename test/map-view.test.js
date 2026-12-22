// Sem GPS o mapa abre onde a pessoa o deixou; só a vista é guardada, nunca a posição.
import { describe, it, expect, beforeEach } from "vitest";
import { loadSavedMapView } from "../src/modules/map.js";

describe("vista do mapa lembrada", () => {
  beforeEach(() => localStorage.removeItem("busbus_map_view"));

  it("sem nada guardado devolve null (cai no centro de Belém)", () => {
    expect(loadSavedMapView()).toBeNull();
  });

  it("devolve a vista guardada e ignora lixo", () => {
    localStorage.setItem("busbus_map_view", JSON.stringify({ lat: -1.3, lng: -48.3, zoom: 14 }));
    expect(loadSavedMapView()).toEqual({ center: [-1.3, -48.3], zoom: 14 });
    localStorage.setItem("busbus_map_view", "{ruim");
    expect(loadSavedMapView()).toBeNull();
  });
});
