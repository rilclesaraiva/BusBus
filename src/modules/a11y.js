// Acessibilidade: o app monta quase tudo com innerHTML e onclick="", então
// elementos clicáveis que não são <button> (linhas, cartões, chips) ficariam
// invisíveis pra leitor de tela e sem teclado. Aqui eles ganham papel de botão,
// foco por teclado (Enter/Espaço) e nome (a partir do title).

export function prefersReducedMotion(){
  try{ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  catch(e){ return false; }
}

const NATIVE = new Set(["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"]);

// Aplica papel/foco/nome nos elementos com onclick que não são controles nativos.
export function enhanceClickables(root){
  if(!root || !root.querySelectorAll) return;
  root.querySelectorAll("[onclick]").forEach(n => {
    if(NATIVE.has(n.tagName) || n.classList.contains("modalOverlay")) return;
    if(!n.hasAttribute("role")) n.setAttribute("role", "button");
    if(!n.hasAttribute("tabindex")) n.setAttribute("tabindex", "0");
  });
  root.querySelectorAll("button[title]:not([aria-label]), [role=button][title]:not([aria-label])").forEach(n => {
    n.setAttribute("aria-label", n.getAttribute("title"));
  });
}

// Enter/Espaço ativam o que tem papel de botão e não é <button>.
export function initKeyboardActivation(doc = document){
  doc.addEventListener("keydown", e => {
    const t = e.target;
    if(!t || NATIVE.has(t.tagName) || t.getAttribute("role") !== "button") return;
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); t.click(); }
  });
}
