import { describe, it, expect, beforeEach } from "vitest";
import { panelHTML, togglePanel, setPanelChoice } from "../src/modules/panel.js";
import { noticeChoice, setNoticePause, clearNotices, PAUSE_WEEK_MS, PAUSE_MONTH_MS } from "../src/modules/updates.js";
import { lineFullName, escapeHTML } from "../src/modules/utils.js";

const mount = () => {
  document.body.insertAdjacentHTML("beforeend", `<div id="host">${panelHTML({
    id: "demo", icon: "", tone: "teal", title: "Avisos", summary: "Normais",
    onPick: "pick",
    options: [{ key: "a", label: "A", selected: true }, { key: "b", label: "B", selected: false }],
  })}</div>`);
};

beforeEach(() => { document.getElementById("host")?.remove(); localStorage.clear(); mount(); });

describe("painel recolhível", () => {
  it("nasce fechado: sem classe open, aria-expanded falso e opções inertes", () => {
    expect(document.getElementById("panel-demo").classList.contains("open")).toBe(false);
    expect(document.querySelector(".panelHead").getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById("panelBody-demo").hasAttribute("inert")).toBe(true);
  });

  it("tocar abre, tocar de novo fecha", () => {
    togglePanel("demo");
    expect(document.getElementById("panel-demo").classList.contains("open")).toBe(true);
    expect(document.querySelector(".panelHead").getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("panelBody-demo").hasAttribute("inert")).toBe(false);
    togglePanel("demo");
    expect(document.getElementById("panel-demo").classList.contains("open")).toBe(false);
    expect(document.getElementById("panelBody-demo").hasAttribute("inert")).toBe(true);
  });

  it("escolher uma opção troca a marcada e o resumo sem fechar o painel", () => {
    togglePanel("demo");
    setPanelChoice("demo", "b", "Pausados");
    const [a, b] = document.querySelectorAll(".panelOpt");
    expect(a.classList.contains("selected")).toBe(false);
    expect(b.classList.contains("selected")).toBe(true);
    expect(b.getAttribute("aria-checked")).toBe("true");
    expect(document.getElementById("panelSummary-demo").textContent).toBe("Pausados");
    expect(document.getElementById("panel-demo").classList.contains("open")).toBe(true);
  });

  it("id desconhecido não quebra", () => {
    expect(() => { togglePanel("nao-existe"); setPanelChoice("nao-existe", "a", "x"); }).not.toThrow();
  });
});

describe("avisos de atualização: opção marcada", () => {
  it("sem pausa é 'normal'; pausa de uma semana é 'week'; de um mês é 'month'", () => {
    expect(noticeChoice()).toBe("normal");
    setNoticePause(PAUSE_WEEK_MS);
    expect(noticeChoice()).toBe("week");
    setNoticePause(PAUSE_MONTH_MS);
    expect(noticeChoice()).toBe("month");
    clearNotices();
    expect(noticeChoice()).toBe("normal");
  });
});

describe("nome da linha nas janelas", () => {
  it("junta nome e destino como no topo da tela da linha", () => {
    expect(lineFullName("767 - SIDERAL PRES. VARGAS", "TERMINAL : AV SAO PEDRO")).toBe("767 - SIDERAL PRES. VARGAS (TERMINAL : AV SAO PEDRO)");
    expect(lineFullName("767 - SIDERAL PRES. VARGAS", "")).toBe("767 - SIDERAL PRES. VARGAS");
    expect(lineFullName(null, undefined)).toBe("");
  });
  it("escapeHTML neutraliza marcação", () => {
    expect(escapeHTML(`<b onclick="x">&'`)).toBe("&lt;b onclick=&quot;x&quot;&gt;&amp;&#39;");
  });
});
