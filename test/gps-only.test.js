// A posição vem só do GPS do aparelho: sem GPS não há "última conhecida", IP nem ponto padrão.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { state } from "../src/modules/state.js";
import * as gps from "../src/modules/gps.js";
import { weatherEmoji, weatherLabel } from "../src/modules/stops.js";

let watchCb, errCb;
beforeEach(() => {
  vi.useFakeTimers();
  state.coord = null; state.watchGpsId = null; state.view = "config"; state.stops = [{ id: "1" }];
  state.gpsStatus = "searching";
  localStorage.setItem("busbus_last_coord", JSON.stringify({ lat: -1.4, lng: -48.4, time: 1 }));
  globalThis.fetch = vi.fn(async () => { throw new Error("rede não deveria ser usada pela localização"); });
  Object.defineProperty(globalThis.navigator, "geolocation", { configurable: true, value: {
    watchPosition: (ok, err) => { watchCb = ok; errCb = err; return 7; },
    clearWatch: vi.fn(),
  } });
});
afterEach(() => { vi.useRealTimers(); });

describe("localização só pelo GPS", () => {
  it("GPS desligado: sem posição, sem IP, sem última conhecida, sem ponto padrão", () => {
    gps.startGpsTracking();
    errCb({ code: 2 });
    expect(state.coord).toBeNull();
    expect(state.gpsStatus).toBe("off");
    expect(state.stops).toEqual([]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(gps.gpsProblemMessage()).toMatch(/desligada/);
  });

  it("permissão negada e sem sinal têm mensagens próprias", () => {
    gps.startGpsTracking();
    errCb({ code: 1 });
    expect(state.gpsStatus).toBe("denied");
    expect(gps.gpsProblemMessage()).toMatch(/permissão/);
    state.watchGpsId = null;
    gps.startGpsTracking();
    errCb({ code: 3 });
    expect(state.gpsStatus).toBe("nosignal");
  });

  it("timeout isolado com posição boa não derruba a posição", () => {
    gps.startGpsTracking();
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    expect(state.coord).toEqual({ lat: -1.45, lng: -48.49 });
    errCb({ code: 3 });
    expect(state.coord).not.toBeNull();
    expect(state.gpsStatus).toBe("ok");
  });

  it("tenta de novo sozinho e, voltando o GPS, recupera a posição", () => {
    gps.startGpsTracking();
    errCb({ code: 2 });
    vi.advanceTimersByTime(gps.GPS_RETRY_MS + 10);
    expect(state.watchGpsId).toBe(7);
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    expect(state.gpsStatus).toBe("ok");
    expect(state.coord).not.toBeNull();
  });

  it("não guarda mais a posição no aparelho", () => {
    gps.setAndSaveCoord(-1.4, -48.4, "GPS Vivo");
    expect(localStorage.getItem("busbus_last_coord")).toBe(JSON.stringify({ lat: -1.4, lng: -48.4, time: 1 })); // o antigo não foi reescrito
  });
});

describe("ícones e textos da chuva", () => {
  it("separa chuva leve/rápida de chuva forte", () => {
    expect(weatherEmoji(80)).toBe("🌦️");
    expect(weatherEmoji(61)).toBe("🌦️");
    expect(weatherEmoji(82)).toBe("🌧️");
    expect(weatherLabel(80)).toBe("Pancada leve");
    expect(weatherLabel(82)).toBe("Pancada forte");
    expect(weatherLabel(65)).toBe("Chuva forte");
    expect(weatherLabel(95)).toBe("Trovoada");
  });
});
