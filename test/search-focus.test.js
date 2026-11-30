import { describe, it, expect } from "vitest";
import { isTap, keyboardStep } from "../src/modules/search-focus.js";

describe("foco da busca", () => {
  it("toque parado conta como toque; arrastar (rolagem) não", () => {
    expect(isTap(100, 100, 103, 104)).toBe(true);
    expect(isTap(100, 100, 100, 160)).toBe(false);
  });
  it("abrir o teclado nunca conta como fechar (sequência real: 949 → 229 → 589)", () => {
    let st = { seenOpen: false };
    for(const h of [229, 589]){
      st = keyboardStep(949, h, st.seenOpen);
      expect(st.closed).toBe(false);
    }
    expect(st.seenOpen).toBe(true);
  });
  it("fechar o teclado (altura volta perto da original) conta como fechado", () => {
    expect(keyboardStep(949, 949, true).closed).toBe(true);
    expect(keyboardStep(949, 900, true).closed).toBe(true);
  });
  it("altura perto da original sem ter visto o teclado abrir não conta", () => {
    expect(keyboardStep(949, 949, false).closed).toBe(false);
  });
});
