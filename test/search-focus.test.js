import { describe, it, expect } from "vitest";
import { isTap, keyboardClosed } from "../src/modules/search-focus.js";

describe("foco da busca", () => {
  it("toque parado conta como toque; arrastar (rolagem) não", () => {
    expect(isTap(100, 100, 103, 104)).toBe(true);
    expect(isTap(100, 100, 100, 160)).toBe(false);
  });
  it("detecta o teclado fechando só com mudança grande de altura", () => {
    expect(keyboardClosed(400, 420)).toBe(false);
    expect(keyboardClosed(400, 700)).toBe(true);
  });
});
