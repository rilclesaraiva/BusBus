import { describe, it, expect, vi } from "vitest";
import { enhanceClickables, initKeyboardActivation } from "../src/modules/a11y.js";

describe("a11y", () => {
  it("dá papel de botão e foco a elementos clicáveis que não são controles", () => {
    const host = document.createElement("div"); document.body.appendChild(host);
    host.innerHTML = `<div id="root">
      <div class="row" onclick="x()" title="Previsão do tempo">linha</div>
      <button id="b" onclick="x()" title="Voltar"></button>
      <a href="#" onclick="x()">link</a>
      <div class="modalOverlay" onclick="x()"></div>
    </div>`;
    enhanceClickables(host);
    const row = host.querySelector(".row");
    expect(row.getAttribute("role")).toBe("button");
    expect(row.getAttribute("tabindex")).toBe("0");
    expect(row.getAttribute("aria-label")).toBe("Previsão do tempo");
    expect(host.querySelector("#b").hasAttribute("role")).toBe(false);
    expect(host.querySelector("#b").getAttribute("aria-label")).toBe("Voltar");
    expect(host.querySelector("a").hasAttribute("role")).toBe(false);
    expect(host.querySelector(".modalOverlay").hasAttribute("role")).toBe(false);
  });

  it("Enter e Espaço ativam o botão de mentira; outras teclas não", () => {
    const host = document.createElement("div"); document.body.appendChild(host);
    host.innerHTML = `<div id="d" role="button" tabindex="0"></div>`;
    initKeyboardActivation(document);
    const d = host.querySelector("#d");
    const spy = vi.fn(); d.addEventListener("click", spy);
    d.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    d.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    d.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
