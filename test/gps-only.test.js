// A posição vem só do GPS do aparelho: sem GPS não há "última conhecida", IP nem ponto padrão.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { state } from "../src/modules/state.js";
import * as gps from "../src/modules/gps.js";
import { weatherEmoji, weatherLabel } from "../src/modules/stops.js";

let watchCb, errCb, netCb, clearSpy;
beforeEach(() => {
  vi.useFakeTimers();
  state.coord = null; state.watchGpsId = null; state.view = "config"; state.stops = [{ id: "1" }];
  state.gpsStatus = "searching";
  gps.closeGpsModal();
  document.getElementById("activeModal")?.remove();
  localStorage.setItem("busbus_last_coord", JSON.stringify({ lat: -1.4, lng: -48.4, time: 1 }));
  globalThis.fetch = vi.fn(async () => { throw new Error("rede não deveria ser usada pela localização"); });
  Object.defineProperty(globalThis.navigator, "geolocation", { configurable: true, value: {
    watchPosition: (ok, err) => { watchCb = ok; errCb = err; return 7; },
    getCurrentPosition: (ok) => { netCb = ok; },
    clearWatch: (clearSpy = vi.fn()),
  } });
});
afterEach(() => { vi.useRealTimers(); });

describe("localização só pelo GPS", () => {
  it("GPS desligado sem nenhuma posição anterior: sem posição, sem IP, sem ponto padrão", () => {
    gps.startGpsTracking();
    errCb({ code: 2 });
    expect(state.coord).toBeNull();
    expect(state.gpsStatus).toBe("off");
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(gps.gpsProblemMessage()).toMatch(/desligada/);
  });

  it("GPS desligado depois de uma posição boa: some posição, paradas e clima", () => {
    gps.startGpsTracking();
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    state.stops = [{ id: "1", name: "X", lat: -1.45, lng: -48.49 }];
    state.weather = { temp: 30 };
    errCb({ code: 2 });
    expect(state.coord).toBeNull();
    expect(state.stops).toEqual([]);
    expect(state.weather).toBeNull();
    expect(state.gpsStatus).toBe("off");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("nunca guarda posição no aparelho (só a vista do mapa é lembrada)", () => {
    localStorage.removeItem("busbus_last_coord");
    gps.setAndSaveCoord(-1.5, -48.5, "GPS Vivo");
    expect(localStorage.getItem("busbus_last_coord")).toBeNull();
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
    // sem sinal não derruba a busca: o GPS segue procurando
    expect(state.watchGpsId).toBe(7);
  });

  it("primeiro ponto rápido por Wi-Fi/rede e depois o GPS assume", () => {
    gps.startGpsTracking();
    netCb({ coords: { latitude: -1.46, longitude: -48.5 } });
    expect(state.coord).toEqual({ lat: -1.46, lng: -48.5 });
    expect(state.locSource).toBe("Wi-Fi/rede");
    expect(state.gpsStatus).toBe("ok");
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    expect(state.locSource).toBe("GPS Vivo");
    netCb({ coords: { latitude: -1.9, longitude: -48.9 } }); // resposta atrasada da rede não sobrescreve o GPS
    expect(state.coord).toEqual({ lat: -1.45, lng: -48.49 });
  });

  it("timeout isolado com posição boa não derruba nada", () => {
    gps.startGpsTracking();
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    errCb({ code: 3 });
    expect(state.gpsStatus).toBe("ok");
  });

  it("aviso emergente aparece ao desligar e some sozinho quando o GPS volta", async () => {
    vi.useRealTimers();
    document.body.insertAdjacentHTML("beforeend", "");
    gps.startGpsTracking();
    errCb({ code: 2 });
    await new Promise(r => setTimeout(r, 30));
    expect(document.getElementById("gpsModalMark")).not.toBeNull();
    expect(document.getElementById("activeModal").textContent).toMatch(/GPS do aparelho precisa estar ligado/);
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    await new Promise(r => setTimeout(r, 30));
    expect(document.getElementById("gpsModalMark")).toBeNull();
  });

  it("ligar o GPS (aviso do sistema) procura na hora; avisos repetidos em seguida valem como um só", async () => {
    const st = await import("../src/modules/gps-state.js");
    gps.startGpsTracking();
    errCb({ code: 2 });
    expect(state.watchGpsId).toBeNull();
    st.applyGpsEnabled(true);
    expect(state.watchGpsId).toBe(7);
    clearSpy.mockClear();
    st.applyGpsEnabled(true);
    st.applyGpsEnabled(true);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(state.watchGpsId).toBe(7);
  });

  it("desligar e ligar: a busca velha é descartada e nasce outra", async () => {
    const st = await import("../src/modules/gps-state.js");
    gps.startGpsTracking(); // busca pendente
    st.applyGpsEnabled(false);
    expect(clearSpy).toHaveBeenCalledWith(7);
    expect(state.watchGpsId).toBeNull();
    vi.advanceTimersByTime(2000);
    st.applyGpsEnabled(true);
    expect(state.watchGpsId).toBe(7);
    watchCb({ coords: { latitude: -1.45, longitude: -48.49 } });
    expect(state.gpsStatus).toBe("ok");
  });

  it("GPS já ligado e só sem sinal: a busca que roda não é reiniciada", async () => {
    const st = await import("../src/modules/gps-state.js");
    st.applyGpsEnabled(true);
    gps.startGpsTracking();
    errCb({ code: 3 }); // sem sinal: o watch continua
    clearSpy.mockClear();
    vi.advanceTimersByTime(5000);
    st.applyGpsEnabled(true);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(state.watchGpsId).toBe(7);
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
