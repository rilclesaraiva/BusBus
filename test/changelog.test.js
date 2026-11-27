import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Regra do CLAUDE.md: o [Unreleased] (e depois cada versão) abre com "Para quem
// usa", frases curtas sobre o que muda pra quem usa o app; é o que a pessoa lê
// no aviso de atualização, antes do detalhe técnico.
describe("CHANGELOG", () => {
  const md = readFileSync(resolve(process.cwd(), "CHANGELOG.md"), "utf8");
  const start = md.indexOf("## [Unreleased]");
  const end = md.indexOf("\n## [", start + 5);
  const unreleased = md.slice(start, end);
  it("[Unreleased] com mudanças abre com a seção 'Para quem usa'", () => {
    const hasEntries = /^- /m.test(unreleased);
    if(!hasEntries) return;
    const firstHeading = unreleased.match(/^### (.*)$/m);
    expect(firstHeading && firstHeading[1]).toBe("Para quem usa");
  });
  it("frases de 'Para quem usa' não citam arquivos, módulos nem siglas técnicas", () => {
    const m = unreleased.match(/### Para quem usa\n([\s\S]*?)(\n### |$)/);
    if(!m) return;
    expect(m[1]).not.toMatch(/\.(js|md|yml|json)\b|`|CI\b|APK\b|Worker\b/);
  });
});
