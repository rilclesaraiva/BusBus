// Lista de paradas próximas: 10 por vez, "Ver mais", "Fechar lista" e título que só fecha.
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

  it("mostra só 10 e oferece 'Ver mais' com 25 paradas", () => {
    fill(25);
    stops.renderStopsListOnly();
    expect(count()).toBe(10);
    expect(btn().textContent).toMatch(/Ver mais/);
  });

  it("abre de 10 em 10 até o fim e o último botão fecha a lista", () => {
    fill(25);
    stops.renderStopsListOnly();
    expect(count()).toBe(10);
    stops.showMoreStops();
    expect(count()).toBe(20);
    stops.showMoreStops();
    expect(count()).toBe(25);
    expect(btn().textContent).toBe("Fechar lista");
    stops.closeStopsList();
    expect(count()).toBe(0);
  });

  it("fechada, a lista só reabre pelo botão; o título não abre", () => {
    fill(25);
    stops.renderStopsListOnly();
    stops.closeStopsList();
    expect(title().getAttribute("onclick")).toBeNull();
    stops.closeStopsList(); // tocar no título de novo não abre
    expect(count()).toBe(0);
    expect(btn().textContent).toMatch(/Mostrar paradas/);
    stops.showMoreStops();
    expect(count()).toBe(10);
    expect(title().getAttribute("onclick")).toBe("closeStopsList()");
  });

  it("com 10 ou menos paradas não há botão enquanto aberta", () => {
    fill(7);
    stops.renderStopsListOnly();
    expect(count()).toBe(7);
    expect(btn()).toBeNull();
  });

  it("stopsListControls: textos do botão", () => {
    expect(stops.stopsListControls(0, 10).button).toBeNull();
    expect(stops.stopsListControls(25, 10).button.label).toBe("Ver mais (10 de 15 restantes)");
    expect(stops.stopsListControls(25, 20).button.label).toBe("Ver mais (5 de 5 restantes)");
    expect(stops.stopsListControls(25, 25).button.action).toBe("closeStopsList()");
  });
});
