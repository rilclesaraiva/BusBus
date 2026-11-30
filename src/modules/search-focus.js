// Foco do campo de busca: ele sai quando a pessoa toca fora ou quando o
// teclado fecha (no Android o botão voltar fecha o teclado e deixava o campo
// com cursor piscando, sem teclado). O toque nunca é consumido (sem
// preventDefault) e rolar a tela não tira o foco: só conta como "toque" o
// que se mexe menos que TAP_SLOP_PX entre apertar e soltar.
import { logDiag } from "./diag-log.js"; // DIAG-TEMP
const TAP_SLOP_PX = 10;

export function isTap(x0, y0, x1, y1){
  return Math.hypot(x1 - x0, y1 - y0) < TAP_SLOP_PX;
}

// Ao abrir, o teclado passa por alturas intermediárias (no log de um aparelho
// real: 949 → 229 → 589, onde 589 é a altura final com o teclado aberto), então
// "a altura cresceu" não quer dizer "fechou". O teclado só conta como fechado
// quando a altura volta perto da que havia ANTES de abrir (baseline, medida no
// focusin) e já se viu a altura cair de verdade (seenOpen).
const KEYBOARD_OPEN_DROP_PX = 150;
const KEYBOARD_CLOSED_TOLERANCE_PX = 80;

export function keyboardStep(baseline, height, seenOpen){
  if(height < baseline - KEYBOARD_OPEN_DROP_PX) return { seenOpen: true, closed: false };
  const closed = seenOpen && height >= baseline - KEYBOARD_CLOSED_TOLERANCE_PX;
  return { seenOpen: seenOpen && !closed, closed };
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
  let baseline = vv ? vv.height : 0;
  let seenOpen = false;
  doc.addEventListener("focusin", e => { if(e.target.id === "searchInput" && vv){ baseline = vv.height; seenOpen = false; } }, true);
  if(vv){
    vv.addEventListener("resize", () => {
      const i = input();
      if(!i || doc.activeElement !== i) return;
      const r = keyboardStep(baseline, vv.height, seenOpen);
      logDiag("foco", `vv.height=${Math.round(vv.height)} base=${Math.round(baseline)} aberto=${r.seenOpen} fechou=${r.closed}`); // DIAG-TEMP
      seenOpen = r.seenOpen;
      if(r.closed){ logDiag("foco", "blur por teclado fechando"); i.blur(); } // DIAG-TEMP
    });
  }
}
