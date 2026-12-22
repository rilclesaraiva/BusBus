// PONTO e LINHA guardam cada um o próprio texto: nada vaza de uma aba pra outra.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { state } from "../src/modules/state.js";
import * as search from "../src/modules/search.js";

describe("abas PONTO/LINHA da busca", () => {
  beforeEach(() => {
    state.searchType = "ponto"; state.searchQuery = ""; state.searchQueries = { ponto: "", linha: "" };
    document.getElementById("screens").innerHTML = "";
  });

  it("texto digitado em PONTO não aparece em LINHA, e volta ao retornar", () => {
    search.renderSearchScreen();
    state.searchQuery = "sideral"; // handleSearch faz isso ao digitar
    search.setSearchType("linha");
    expect(state.searchQuery).toBe("");
    expect(document.getElementById("searchInput").value).toBe("");
    state.searchQuery = "767";
    search.setSearchType("ponto");
    expect(document.getElementById("searchInput").value).toBe("sideral");
    search.setSearchType("linha");
    expect(document.getElementById("searchInput").value).toBe("767");
  });
});
