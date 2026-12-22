// Localização nativa (APK): abrir com o GPS desligado e ligar depois tem que funcionar.
import { describe, it, expect, beforeEach, vi } from "vitest";

const fake = vi.hoisted(() => ({
  enabled: false, granted: true,
  GpsState: {
    checkLocationPermission: vi.fn(async () => ({ granted: fake.granted })),
    requestLocationPermission: vi.fn(async () => ({ granted: fake.granted })),
    startWatch: vi.fn(async () => {}),
    restartWatch: vi.fn(async () => {}),
    isEnabled: vi.fn(async () => ({ enabled: fake.enabled })),
  },
}));
vi.mock("../src/modules/gps-native.js", () => ({ GpsState: fake.GpsState, isNative: () => true }));

import { state } from "../src/modules/state.js";
import * as gps from "../src/modules/gps.js";

const tick = () => new Promise(r => setTimeout(r, 0));

describe("localização nativa", () => {
  beforeEach(async () => {
    gps.resetNativeGps();
    fake.enabled = false; fake.granted = true;
    Object.values(fake.GpsState).forEach(f => f.mockClear());
    state.coord = null; state.gpsStatus = "searching"; state.view = "config"; state.stops = [];
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
    document.getElementById("activeModal")?.remove();
  });

  it("abre com o GPS desligado: avisa; ao ligar basta o Android entregar a posição", async () => {
    gps.startGpsTracking();
    await tick(); await tick();
    expect(fake.GpsState.startWatch).toHaveBeenCalledTimes(1);
    expect(state.gpsStatus).toBe("off");
    fake.enabled = true;
    gps.nativeGpsOn();
    expect(state.gpsStatus).toBe("searching");
    await tick();
    expect(fake.GpsState.startWatch).toHaveBeenCalledTimes(1);
    expect(fake.GpsState.restartWatch).toHaveBeenCalledTimes(1); // registro refeito no Android ao ligar
    gps.onNativePosition({ lat: -1.45, lng: -48.49, provider: "gps", accuracy: 8 });
    expect(state.gpsStatus).toBe("ok");
    expect(state.coord).toEqual({ lat: -1.45, lng: -48.49 });
    expect(state.locSource).toBe("GPS Vivo");
  });

  it("posição de rede vale como primeiro ponto, mas não sobrescreve o GPS", async () => {
    fake.enabled = true;
    gps.startGpsTracking(); await tick(); await tick();
    gps.onNativePosition({ lat: -1.46, lng: -48.5, provider: "network", accuracy: 40 });
    expect(state.locSource).toBe("Wi-Fi/rede");
    gps.onNativePosition({ lat: -1.45, lng: -48.49, provider: "gps", accuracy: 8 });
    expect(state.locSource).toBe("GPS Vivo");
    gps.onNativePosition({ lat: -1.9, lng: -48.9, provider: "network", accuracy: 40 });
    expect(state.coord).toEqual({ lat: -1.45, lng: -48.49 });
  });

  it("sem permissão: avisa e não começa a busca", async () => {
    fake.granted = false;
    gps.startGpsTracking(); await tick(); await tick();
    expect(state.gpsStatus).toBe("denied");
    expect(fake.GpsState.startWatch).not.toHaveBeenCalled();
  });
});
