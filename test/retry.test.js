import { describe, it, expect, vi } from "vitest";
import { statusHTML, retryLast } from "../src/modules/utils.js";

describe("statusHTML com botão Tentar de novo", () => {
  it("sem retry não mostra botão", () => {
    expect(statusHTML("Erro", false, true)).not.toContain("Tentar de novo");
  });
  it("com retry mostra o botão e retryLast roda a função", () => {
    const f = vi.fn();
    expect(statusHTML("Erro", false, true, f)).toContain("Tentar de novo");
    retryLast();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("sem mensagem não renderiza nada", () => {
    expect(statusHTML("", false, true, () => {})).toBe("");
  });
});
