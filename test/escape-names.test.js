import { describe, it, expect } from "vitest";
import { trace, planTrace, renderDiagnosticBlock } from "../src/modules/trip-planner.js";

describe("textos da API no HTML", () => {
  it("o diagnóstico técnico do planejador escapa nomes de parada e de linha", () => {
    planTrace.length = 0;
    trace('Parada "<img src=x onerror=alert(1)>": linesFromBusstop devolveu 1 linha.');
    const html = renderDiagnosticBlock();
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    planTrace.length = 0;
  });
});
