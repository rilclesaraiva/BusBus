import { describe, it, expect } from "vitest";
import { redact, formatEntry, appendEntry, MAX_ENTRIES } from "../src/modules/diag-log.js"; // DIAG-TEMP

describe("diag-log (temporário)", () => {
  it("troca coordenadas e tira query de URL", () => {
    expect(redact("GET https://x.dev/a?lat=-1.4551234&lng=-48.5012345 falhou")).toBe("GET https://x.dev/a?<query> falhou");
    expect(redact("posição -1.4551234, -48.5012345")).toBe("posição <coord>, <coord>");
    expect(redact("versão 1.8.0 ok")).toBe("versão 1.8.0 ok");
  });
  it("limita o tamanho da linha e o número de linhas", () => {
    expect(formatEntry("erro", "x".repeat(1000)).length).toBeLessThanOrEqual(401);
    let l = [];
    for(let i = 0; i < MAX_ENTRIES + 20; i++) l = appendEntry(l, "l" + i);
    expect(l).toHaveLength(MAX_ENTRIES);
    expect(l[l.length - 1]).toBe("l" + (MAX_ENTRIES + 19));
  });
});
