// BusBus Experimental Modular (B.E.M.) — módulo "panel.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE
//
// Painel recolhível: a janela pequena do app. Duas janelas emergentes existem
// no BusBus e cada uma tem seu uso (regra completa no CLAUDE.md):
//   - painel de baixo (openModal em settings.js): a janela comum, pra qualquer
//     coisa que precise de espaço (listas, textos, confirmações);
//   - painel recolhível (este arquivo): coisas pequenas, como escolher uma entre
//     poucas opções. Nasce SEMPRE fechado, mostra o título e o que está
//     escolhido, gira a seta ao tocar e abre as opções logo abaixo, expandindo
//     e esmaecendo. O estado de aberto/fechado não é guardado de propósito:
//     sair da tela e voltar encontra o painel fechado.
// Nunca usar alert()/confirm()/prompt() do navegador.

import { el } from "./utils.js";

const chevronDown = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;

// id: só letras e números (entra em ids do DOM).
// summary: texto do que está escolhido agora (vai na linha do título).
// options: [{ key, label, selected }]; onPick: nome da função global que
// recebe a chave da opção escolhida.
export function panelHTML({ id, icon, tone, title, summary, options, onPick }){
  const opts = options.map(o => `
<div class="panelOpt${o.selected ? " selected" : ""}" role="radio" aria-checked="${o.selected ? "true" : "false"}" tabindex="0" data-key="${o.key}" onclick="${onPick}('${o.key}')">
<span class="panelOptLabel">${o.label}</span><span class="panelRadio" aria-hidden="true"></span>
</div>`).join("");
  return `<div class="settingsPanel" id="panel-${id}">
<div class="settingsRow link panelHead" role="button" tabindex="0" aria-expanded="false" aria-controls="panelBody-${id}" onclick="togglePanel('${id}')">
<div class="settingsIcon tone-${tone}">${icon}</div>
<div class="rowBody">
<div class="rowTitle">${title}</div>
<div class="rowDesc" id="panelSummary-${id}">${summary}</div>
</div>
<div class="chev panelChev">${chevronDown}</div>
</div>
<div class="panelBody" id="panelBody-${id}" inert>
<div class="panelInner" role="radiogroup" aria-label="${title}">${opts}</div>
</div>
</div>`;
}

export function togglePanel(id){
  const box = el(`panel-${id}`);
  if(!box) return;
  const open = !box.classList.contains("open");
  box.classList.toggle("open", open);
  const head = box.querySelector(".panelHead");
  if(head) head.setAttribute("aria-expanded", String(open));
  const body = el(`panelBody-${id}`);
  if(body){ if(open) body.removeAttribute("inert"); else body.setAttribute("inert", ""); }
}

// Atualiza qual opção aparece marcada e o texto do resumo, sem fechar o painel.
export function setPanelChoice(id, selectedKey, summary){
  const body = el(`panelBody-${id}`);
  if(body){
    body.querySelectorAll(".panelOpt").forEach(n => {
      const on = n.getAttribute("data-key") === selectedKey;
      n.classList.toggle("selected", on);
      n.setAttribute("aria-checked", String(on));
    });
  }
  const s = el(`panelSummary-${id}`);
  if(s) s.textContent = summary;
}
