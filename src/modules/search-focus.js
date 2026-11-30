// Foco do campo de busca: ele sai quando a pessoa toca fora ou quando o
// teclado fecha (no Android o botão voltar fecha o teclado e deixava o campo
// com cursor piscando, sem teclado). O toque nunca é consumido (sem
// preventDefault) e rolar a tela não tira o foco: só conta como "toque" o
// que se mexe menos que TAP_SLOP_PX entre apertar e soltar.
import { logDiag } from "./diag-log.js"; // DIAG-TEMP
const TAP_SLOP_PX = 10;
const KEYBOARD_MIN_PX = 100;

export function isTap(x0, y0, x1, y1){
  return Math.hypot(x1 - x0, y1 - y0) < TAP_SLOP_PX;
}

// O teclado fechou quando a área visível cresce bastante em relação à menor
// altura vista enquanto o campo estava focado.
export function keyboardClosed(minHeight, height){
  return height - minHeight >= KEYBOARD_MIN_PX;
}

export function initSearchFocus(doc = document, vv = window.visualViewport){
  let start = null;
  const input = () => doc.getElementById("searchInput");
  const onDown = e => {
    const p = e.touches ? e.touches[0] : e;
    start = { x: p.clientX, y: p.clientY };
  };
  const onUp = e => {
    const i = input();
    if(!start || !i || doc.activeElement !== i){ start = null; return; }
    const p = e.changedTouches ? e.changedTouches[0] : e;
    const tap = isTap(start.x, start.y, p.clientX, p.clientY);
    start = null;
    if(tap && !i.contains(e.target)){ logDiag("foco", `blur por toque fora em <${e.target.tagName}> #${e.target.id}`); i.blur(); } // DIAG-TEMP
    else if(!tap) logDiag("foco", "toque virou rolagem, sem blur"); // DIAG-TEMP
  };
  doc.addEventListener("pointerdown", onDown, { capture: true, passive: true });
  doc.addEventListener("pointerup", onUp, { capture: true, passive: true });
  // Rolar cancela o toque: o navegador manda pointercancel quando assume o gesto.
  doc.addEventListener("pointercancel", () => { start = null; }, { capture: true, passive: true });

  doc.addEventListener("focusin", e => { if(e.target.id === "searchInput") logDiag("foco", `focusin vv=${vv ? Math.round(vv.height) : "-"}`); }, true); // DIAG-TEMP
  doc.addEventListener("focusout", e => { if(e.target.id === "searchInput") logDiag("foco", "focusout"); }, true); // DIAG-TEMP
  if(vv){
    let minH = vv.height;
    vv.addEventListener("resize", () => {
      const i = input();
      if(!i || doc.activeElement !== i){ minH = vv.height; return; }
      logDiag("foco", `vv.height=${Math.round(vv.height)} minH=${Math.round(minH)} inner=${window.innerHeight}`); // DIAG-TEMP
      if(keyboardClosed(minH, vv.height)){ logDiag("foco", "blur por teclado fechando"); i.blur(); } // DIAG-TEMP
      minH = Math.min(minH, vv.height);
    });
  }
}
