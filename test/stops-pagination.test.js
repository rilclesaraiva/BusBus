// Lista de paradas próximas: 10 por vez, "Ver mais", "Mostrar menos" e título que volta aos 10 iniciais.
import { describe, it, expect, beforeEach } from "vitest";
import { state } from "../src/modules/state.js";
import * as stops from "../src/modules/stops.js";

function fill(n){
  state.stops = Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: "Parada " + (i + 1), lat: -1.4, lng: -48.4 }));
}
const count = () => document.querySelectorAll("#stopList .stopCard").length;
const btn = () => document.getElementById("stopsMoreBtn");
const title = () => document.getElementById("stopsTitle");

describe("paradas próximas em páginas de 10", () => {
  beforeEach(() => {
    document.getElementById("screens").innerHTML = '<section id="stopList"></section>';
    stops.resetStopsList();
  });

  it("mostra só 10 e oferece 'Ver mais' com 25 paradas; título ainda não é clicável", () => {
    fill(25);
    stops.renderStopsListOnly();
    expect(count()).toBe(10);
    expect(btn().textContent).toMatch(/Ver mais/);
    expect(title().getAttribute("onclick")).toBeNull();
  });

  it("abre de 10 em 10 até o fim e o último botão volta ao mínimo de 10", () => {
    fill(25);
    stops.renderStopsListOnly();
    stops.showMoreStops();
    expect(count()).toBe(20);
    stops.showMoreStops();
    expect(count()).toBe(25);
    expect(btn().textContent).toBe("Mostrar menos");
    stops.collapseStopsList();
    expect(count()).toBe(10);
    expect(btn().textContent).toMatch(/Ver mais/);
  });

  it("com mais de 10 abertas o título volta aos 10; com 10 não faz nada", () => {
    fill(25);
    stops.renderStopsListOnly();
    stops.showMoreStops();
    expect(title().getAttribute("onclick")).toBe("collapseStopsList()");
    stops.collapseStopsList();
    expect(count()).toBe(10);
    stops.collapseStopsList();
    expect(count()).toBe(10);
  });

  it("com 10 ou menos paradas não há botão", () => {
    fill(7);
    stops.renderStopsListOnly();
    expect(count()).toBe(7);
    expect(btn()).toBeNull();
  });

  it("stopsListControls: textos do botão", () => {
    expect(stops.stopsListControls(10, 10).button).toBeNull();
    expect(stops.stopsListControls(25, 10).button.label).toBe("Ver mais (10 de 15 restantes)");
    expect(stops.stopsListControls(25, 20).button.label).toBe("Ver mais (5 de 5 restantes)");
    expect(stops.stopsListControls(25, 25).button.action).toBe("collapseStopsList()");
  });
});

describe("previsão por hora", () => {
  it("parseHourly transforma as colunas do Open-Meteo em horas", () => {
    const h = stops.parseHourly({
      time: ["2026-12-22T13:00", "2026-12-22T14:00"],
      temperature_2m: [34.6, 35.2], weather_code: [95, 80], precipitation_probability: [56, null],
    });
    expect(h).toEqual([
      { hora: "13:00", code: 95, temp: 35, prob: 56 },
      { hora: "14:00", code: 80, temp: 35, prob: null },
    ]);
    expect(stops.parseHourly(undefined)).toEqual([]);
  });

  it("hourlyHTML mostra hora, temperatura e chance de chuva; sem dados mostra aviso", () => {
    const html = stops.hourlyHTML([{ hora: "13:00", code: 95, temp: 35, prob: 56 }]);
    expect(html).toContain("Previsão por hora");
    expect(html).toContain("13:00");
    expect(html).toContain("35°");
    expect(html).toContain("56%");
    expect(stops.hourlyHTML([])).toContain("indisponível");
  });
});
