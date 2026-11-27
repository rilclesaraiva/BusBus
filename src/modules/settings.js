// BusBus Experimental Modular (B.E.M.) — módulo "settings.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import { state, ALLOWED_RADII, applyTheme, APP_VERSION } from "./state.js";
import { el, render, isOfflineError } from "./utils.js";
import { enhanceClickables } from "./a11y.js";
import { updateHeaderAndNav } from "./nav.js";
import {
  paletteIcon, locIcon, rotateSettingIcon, mapThemeIcon, githubIcon,
  licenseIcon, shieldIcon, heartIcon, updateIcon, bugIcon, docIcon,
} from "./icons.js";
import { destroyLeafletMap, leafletMap } from "./map.js";
import { initLeafletMapOnce } from "./map.js";
import { fetchStopsSilent } from "./stops.js";
import { storedDeveloperPhoto, refreshDeveloperPhoto } from "./developer.js";
import { isDiagOn, setDiagOn, diagCount, clearDiag, shareDiag } from "./diag-log.js"; // DIAG-TEMP
import { buildBackup, parseBackup, applyBackup, describeBackup, saveBackupFile } from "./backup.js";
import { noticesStatusText, clearNotices, setNoticePause, PAUSE_WEEK_MS, PAUSE_MONTH_MS } from "./updates.js";
// Usado pra decidir se a checagem automática de atualização roda ao abrir o
// app (ver IS_NATIVE e checkForUpdateOnStartup, mais abaixo) — no site/PWA a
// atualização já é automática via Vercel, não faz sentido avisar sobre baixar
// um APK lá.
import { Capacitor } from "@capacitor/core";

export const IS_NATIVE = Capacitor.isNativePlatform();

// Tipo de build, lido do build do Vite: o site e o APK publicados são sempre
// RELEASE; DEBUG só no servidor de desenvolvimento.
export const BUILD_TYPE = import.meta.env.DEV ? "DEBUG" : "RELEASE";

// Posição de rolagem da aba de Ajustes — guardada ao sair dela (ver
// saveConfigScroll/navTo/handlePopState em nav.js) e restaurada ao
// voltar. IMPORTANTE: a restauração NÃO fica aqui dentro de
// renderConfigScreen(), porque esta função é chamada toda vez que um
// ajuste muda (setRadius, setTheme, setMapTheme…) pra redesenhar a tela
// com o novo valor — se a restauração estivesse aqui, trocar um ajuste no
// meio da tela faria a posição saltar de volta pro valor salvo antigo. A
// restauração só acontece nos pontos de entrada de navegação (nav.js).
export let savedConfigScrollY = 0;

export function saveConfigScroll(){ if(state.view === "config") savedConfigScrollY = window.scrollY; }

// Categorias da tela inicial de Ajustes: a tela inicial só lista categorias
// (e o bloco Sobre); toda opção mora dentro de uma delas.
export const CONFIG_CATEGORIES = [
{ id: "appearance", title: "Aparência", desc: "Tema do app.", icon: paletteIcon, tone: "purple" },
{ id: "map", title: "Mapa e navegação", desc: "Raio do radar, rotação e tema do mapa.", icon: locIcon, tone: "blue" },
{ id: "data", title: "Seus dados", desc: "Salvar e restaurar favoritos, histórico e preferências.", icon: docIcon, tone: "orange" },
{ id: "updates", title: "Atualizações", desc: "Verificar versão nova e avisos de atualização.", icon: updateIcon, tone: "teal" },
];

export function renderConfigScreen(){
destroyLeafletMap();
state.view = "config";
updateHeaderAndNav("config");
el("subtitle").textContent = "Ajustes do Radar";
const rows = CONFIG_CATEGORIES.map(c => `
<div class="settingsRow link" onclick="navTo('cfg-${c.id}')">
<div class="settingsIcon tone-${c.tone}">${c.icon}</div>
<div class="rowBody">
<div class="rowTitle">${c.title}</div>
<div class="rowDesc">${c.desc}</div>
</div>
<div class="chev">›</div>
</div>`).join("");
render(`
<section>
<div class="settingsTitle">Ajustes</div>
<div class="sectionLabel">Geral</div>
<div class="settingsGroup">${rows}
</div>
<div class="sectionLabel">Sobre</div>
<div class="settingsGroup">
<div class="settingsRow link" onclick="navTo('about')">
<div class="settingsIcon tone-pink">${shieldIcon}</div>
<div class="rowBody">
<div class="rowTitle">Sobre o BusBus</div>
<div class="rowDesc">v${APP_VERSION} · código-fonte, licenças e informações legais.</div>
</div>
<div class="chev">›</div>
</div>
</div>
</section>
`);
}

// Subtela de uma categoria (abre a partir da tela inicial de Ajustes, com
// botão voltar). id: "appearance" | "map" | "updates".
export function renderConfigCategory(id){
const cat = CONFIG_CATEGORIES.find(c => c.id === id);
if(!cat){ renderConfigScreen(); return; }
destroyLeafletMap();
state.view = "configCat";
state.configCategory = id;
updateHeaderAndNav("configCat");
el("subtitle").textContent = cat.title;

const radioBtns = ALLOWED_RADII.map(r => `
<button class="radioBtn ${state.radarRadius === r ? 'selected' : ''}" onclick="setRadius(${r})">
${r >= 1000 ? (r/1000)+' km' : r+' m'}
</button>
`).join("");
const themeOptions = [
{ id: "system", label: "Padrão do sistema" },
{ id: "light", label: "Claro" },
{ id: "dark", label: "Escuro" },
{ id: "amoled", label: "Preto AMOLED" },
];
const themeBtns = themeOptions.map(t => `
<button class="radioBtn ${state.theme === t.id ? 'selected' : ''}" onclick="setTheme('${t.id}')">${t.label}</button>
`).join("");
const mapThemeOptions = [
{ id: "auto", label: "Padrão do sistema" },
{ id: "light", label: "Claro" },
{ id: "dark", label: "Escuro" },
];
const mapThemeBtns = mapThemeOptions.map(t => `
<button class="radioBtn ${state.mapTheme === t.id ? 'selected' : ''}" onclick="setMapTheme('${t.id}')">${t.label}</button>
`).join("");
const groups = {
appearance: `<div class="settingsGroup">
<div class="settingsRow">
<div class="settingsIcon tone-purple">${paletteIcon}</div>
<div class="rowBody">
<div class="rowTitle">Tema</div>
<div class="rowDesc">"Padrão do sistema" segue o modo claro/escuro do seu celular. AMOLED deixa o fundo 100% preto, bom pra economizar bateria em tela OLED.</div>
<div class="rowControl radioGroup">${themeBtns}</div>
</div>
</div>
</div>
`,
map: `<div class="settingsGroup">
<div class="settingsRow">
<div class="settingsIcon tone-blue">${locIcon}</div>
<div class="rowBody">
<div class="rowTitle">Raio do radar de paradas</div>
<div class="rowDesc">Distâncias pensadas pra quem vai a pé até a parada.</div>
<div class="rowControl radioGroup">${radioBtns}</div>
</div>
</div>
<div class="settingsRow">
<div class="settingsIcon tone-blue">${rotateSettingIcon}</div>
<div class="rowBody">
<div class="rowTitle">Rotação do mapa</div>
<div class="rowDesc">Gira o mapa com dois dedos e mostra um botão pra reorientar ao norte. Ativar pode deixar o traçado da rota e a posição do ônibus levemente desalinhados durante o zoom — nada que impeça de usar, só um efeito visual passageiro até a animação terminar.</div>
<label class="rowControl toggleRow">
<span class="toggleSwitch">
<input type="checkbox" id="rotationToggle" ${state.rotationEnabled ? "checked" : ""} onchange="saveRotationEnabled(this.checked)">
<span class="toggleSlider"></span>
</span>
Ativar rotação do mapa (padrão: desligado)
</label>
</div>
</div>
<div class="settingsRow">
<div class="settingsIcon tone-blue">${mapThemeIcon}</div>
<div class="rowBody">
<div class="rowTitle">Modo claro/escuro do mapa</div>
<div class="rowDesc">Independente do tema do app: dá pra manter o mapa sempre claro (mais fácil de ler sob sol forte) mesmo usando o app no tema escuro, por exemplo.</div>
<div class="rowControl radioGroup">${mapThemeBtns}</div>
</div>
</div>
</div>
`,
data: `<div class="settingsGroup">
<div class="settingsRow link" onclick="exportBackup()">
<div class="settingsIcon tone-orange">${docIcon}</div>
<div class="rowBody">
<div class="rowTitle">Salvar backup</div>
<div class="rowDesc">Gera um arquivo com suas paradas favoritas, histórico de busca e preferências.</div>
</div>
<div class="chev">›</div>
</div>
<div class="settingsRow link" onclick="chooseBackupFile()">
<div class="settingsIcon tone-orange">${updateIcon}</div>
<div class="rowBody">
<div class="rowTitle">Restaurar backup</div>
<div class="rowDesc">Escolha um arquivo de backup do BusBus. Substitui seus favoritos e histórico atuais.</div>
</div>
<div class="chev">›</div>
</div>
</div>
<!-- DIAG-TEMP: grupo temporário, removido antes do release -->
<div class="sectionLabel">Diagnóstico (temporário)</div>
<div class="settingsGroup">
<div class="settingsRow">
<div class="settingsIcon tone-orange">${bugIcon}</div>
<div class="rowBody">
<div class="rowTitle">Registro de diagnóstico</div>
<div class="rowDesc">Guarda erros do app neste aparelho pra ajudar a achar defeitos. Posições não são gravadas. Nada é enviado sozinho.</div>
<div class="rowControl radioGroup">
<button class="radioBtn ${isDiagOn() ? 'selected' : ''}" onclick="toggleDiag(true)">Ligado</button>
<button class="radioBtn ${isDiagOn() ? '' : 'selected'}" onclick="toggleDiag(false)">Desligado</button>
</div>
</div>
</div>
<div class="settingsRow link" onclick="shareDiagLog()">
<div class="settingsIcon tone-orange">${docIcon}</div>
<div class="rowBody">
<div class="rowTitle">Compartilhar registro</div>
<div class="rowDesc" id="diagStatus">${diagCount()} linhas guardadas.</div>
</div>
<div class="chev">›</div>
</div>
<div class="settingsRow link" onclick="clearDiagLog()">
<div class="settingsIcon tone-orange">${bugIcon}</div>
<div class="rowBody"><div class="rowTitle">Limpar registro</div></div>
</div>
</div>
<input type="file" id="backupFile" accept="application/json,.json" hidden onchange="restoreBackupFile(this)">
<div class="status" id="backupStatus" role="status" aria-live="polite">O arquivo fica só com você: o BusBus não envia seus dados a nenhum servidor.</div>
`,
updates: `<div class="settingsGroup">
<div class="settingsRow link" onclick="checkForUpdate()">
<div class="settingsIcon tone-teal">${updateIcon}</div>
<div class="rowBody">
<div class="rowTitle">Verificar atualizações</div>
<div class="rowDesc" id="updateStatus">Você está na versão v${APP_VERSION}. Toque para ver se já tem uma mais nova.</div>
</div>
<div class="chev">›</div>
</div>
${IS_NATIVE ? `
<div class="settingsRow link" onclick="openNoticesDialog()">
<div class="settingsIcon tone-teal">${updateIcon}</div>
<div class="rowBody">
<div class="rowTitle">Avisos de atualização</div>
<div class="rowDesc" id="noticesStatus">${noticesStatusText()}</div>
</div>
<div class="chev">›</div>
</div>` : ``}
</div>
`,
};
render(`
<section>
<div class="settingsTitle">${cat.title}</div>
${groups[id]}
</section>
`);
}

// DIAG-TEMP
export function toggleDiag(on){ setDiagOn(on); rerenderConfig(); }
export function clearDiagLog(){ clearDiag(); rerenderConfig(); }
export async function shareDiagLog(){
const s = el("diagStatus");
try{ await shareDiag(); if(s) s.textContent = "Registro compartilhado (ou copiado)."; }
catch(e){ if(s) s.textContent = "Não consegui compartilhar o registro."; }
}
// /DIAG-TEMP

function setBackupStatus(msg, err){
const s = el("backupStatus");
if(!s) return;
s.textContent = msg;
s.classList.toggle("err", !!err);
}

export async function exportBackup(){
try{
await saveBackupFile(buildBackup(localStorage, APP_VERSION));
setBackupStatus("Backup gerado.");
}catch(e){
// Cancelar a folha de compartilhamento também cai aqui; não é erro de verdade.
const cancelled = e && /cancel/i.test(String(e.message || e));
setBackupStatus(cancelled ? "Backup cancelado." : "Não consegui salvar o backup. Tente de novo.", !cancelled);
console.error("[BusBus] backup falhou:", e);
}
}

export function chooseBackupFile(){
const i = el("backupFile");
if(i){ i.value = ""; i.click(); }
}

export async function restoreBackupFile(input){
const file = input && input.files && input.files[0];
if(!file) return;
if(file.size > 2 * 1024 * 1024){ setBackupStatus("Esse arquivo é grande demais pra ser um backup do BusBus.", true); return; }
let text;
try{ text = await file.text(); }catch(e){ setBackupStatus("Não consegui ler o arquivo.", true); return; }
const r = parseBackup(text);
if(!r.ok){ setBackupStatus(r.error, true); return; }
if(!window.confirm(`Restaurar o backup (${describeBackup(r.data)})? Seus favoritos e histórico atuais serão substituídos.`)) return;
try{
applyBackup(r.data, localStorage);
}catch(e){
setBackupStatus("Não consegui gravar os dados no aparelho.", true);
return;
}
// Recarrega pra que tudo (tema, raio, favoritos) seja lido do zero.
location.reload();
}

// Redesenha o que estiver aberto em Ajustes (tela inicial ou categoria).
function rerenderConfig(){
if(state.view === "configCat") renderConfigCategory(state.configCategory);
else renderConfigScreen();
}

export function renderAboutScreen(){
const devPhoto = storedDeveloperPhoto();
destroyLeafletMap();
state.view = "about";
updateHeaderAndNav("about");
el("subtitle").textContent = "Sobre";
render(`
<section class="aboutScreen">
<div class="aboutHero">
<img class="aboutHeroIcon" src="./icon-192.png" alt="" onerror="this.style.display='none'">
<div class="aboutHeroName">BusBus</div>
<div class="aboutBadges"><span class="aboutBadge">v${APP_VERSION}</span><span class="aboutBadge">${BUILD_TYPE}</span></div>
<div class="aboutHeroDesc">Rastreamento de ônibus em tempo real para Belém. Gratuito, sem anúncios e sem conta. Feito no Brasil, com auxílio de IA, sob direção e revisão do autor.</div>
</div>
<div class="sectionLabel">Desenvolvedor</div>
<div class="settingsGroup">
<div class="settingsRow link" onclick="window.open('${GITHUB_PROFILE_URL}', '_blank')">
<div class="settingsIcon tone-pink devPhotoBox">${devPhoto ? `<img id="devPhoto" class="devPhoto" src="${devPhoto}" alt="">` : `<img id="devPhoto" class="devPhoto" alt="" hidden>${heartIcon}`}</div>
<div class="rowBody">
<div class="rowTitle">rilclesaraiva</div>
<div class="rowDesc">Brasil · github.com/rilclesaraiva</div>
</div>
<div class="chev">›</div>
</div>
</div>
<div class="sectionLabel">Projeto</div>
<div class="settingsGroup">
<div class="settingsRow link" onclick="window.open('${GITHUB_URL}', '_blank')">
<div class="settingsIcon tone-pink">${githubIcon}</div>
<div class="rowBody">
<div class="rowTitle">Código-fonte</div>
<div class="rowDesc">github.com/rilclesaraiva/BusBus</div>
</div>
<div class="chev">›</div>
</div>
<div class="settingsRow link" onclick="window.open('${RELEASES_PAGE_URL}', '_blank')">
<div class="settingsIcon tone-pink">${updateIcon}</div>
<div class="rowBody">
<div class="rowTitle">Novidades</div>
<div class="rowDesc">Cada versão e o que mudou nela</div>
</div>
<div class="chev">›</div>
</div>
<div class="settingsRow link" onclick="window.open('${GITHUB_URL}/issues', '_blank')">
<div class="settingsIcon tone-pink">${bugIcon}</div>
<div class="rowBody">
<div class="rowTitle">Reportar um problema</div>
<div class="rowDesc">Achou um erro ou teve uma ideia? Abra uma issue</div>
</div>
<div class="chev">›</div>
</div>
</div>
<div class="sectionLabel">Legal</div>
<div class="settingsGroup">
<div class="settingsRow link" onclick="window.open('${PRIVACY_URL}', '_blank')">
<div class="settingsIcon tone-pink">${shieldIcon}</div>
<div class="rowBody">
<div class="rowTitle">Política de privacidade</div>
<div class="rowDesc">O que o app faz com as informações, por completo</div>
</div>
<div class="chev">›</div>
</div>
<div class="settingsRow link" onclick="window.open('${TERMS_URL}', '_blank')">
<div class="settingsIcon tone-pink">${docIcon}</div>
<div class="rowBody">
<div class="rowTitle">Termos de uso</div>
<div class="rowDesc">As regras para usar o app</div>
</div>
<div class="chev">›</div>
</div>
<div class="settingsRow link" onclick="window.open('${LICENSES_URL}', '_blank')">
<div class="settingsIcon tone-pink">${licenseIcon}</div>
<div class="rowBody">
<div class="rowTitle">Licenças e atribuições</div>
<div class="rowDesc">A licença do app e as bibliotecas e serviços de terceiros usados</div>
</div>
<div class="chev">›</div>
</div>
</div>
<div class="settingsGroup">
<div class="settingsRow link" onclick="window.open('${GITHUB_URL}', '_blank')">
<div class="settingsIcon tone-pink">${heartIcon}</div>
<div class="rowBody">
<div class="rowTitle">Quer apoiar o projeto?</div>
<div class="rowDesc">Entre no repositório do projeto.</div>
</div>
<div class="chev">›</div>
</div>
</div>
</section>
`);
refreshDeveloperPhoto(src => {
const img = el("devPhoto");
if(!img) return;
img.src = src; img.hidden = false;
const svg = img.parentElement && img.parentElement.querySelector("svg");
if(svg) svg.style.display = "none";
});
}

// Diálogo "Avisos de atualização" (Sobre → Atualizações).
export function openNoticesDialog(){
openModal(`
<div class="modalHead"><h3>Avisos de atualização</h3><button class="modalClose" onclick="closeModal()">✕</button></div>
<div class="noticeOpts">
<button onclick="setNotices('normal')">Avisar normalmente</button>
<button onclick="setNotices('week')">Não avisar por uma semana</button>
<button onclick="setNotices('month')">Não avisar por um mês</button>
<button class="cancel" onclick="closeModal()">Cancelar</button>
</div>
`);
}

export function setNotices(kind){
if(kind === "normal") clearNotices();
else if(kind === "week") setNoticePause(PAUSE_WEEK_MS);
else if(kind === "month") setNoticePause(PAUSE_MONTH_MS);
closeModal();
const s = el("noticesStatus");
if(s) s.textContent = noticesStatusText();
}

export function setRadius(r){
if(!ALLOWED_RADII.includes(r)) return;
state.radarRadius = r;
try{ localStorage.setItem("busbus_radar_radius", String(r)); }catch(e){}
rerenderConfig();
if(state.coord) fetchStopsSilent(); // atualiza a busca de paradas já com o novo raio
}

export function setTheme(theme){
state.theme = theme;
applyTheme(theme);
try{ localStorage.setItem("busbus_theme", theme); }catch(e){}
rerenderConfig();
}

export function setMapTheme(theme){
state.mapTheme = theme;
try{ localStorage.setItem("busbus_map_theme", theme); }catch(e){}
rerenderConfig();
// Se o mapa da tela de paradas já estiver aberto, recarrega ele agora com
// o visual novo. Os outros mapas (linha em tempo real, planejar rota)
// pegam o tema atualizado da próxima vez que forem abertos — refazê-los na
// hora atrapalharia o acompanhamento do ônibus que já estiver rolando.
if(leafletMap && state.view === "stops"){
destroyLeafletMap();
try{ initLeafletMapOnce(); }catch(e){ console.error("[BusBus] mapa indisponível:", e); }
}
}

// Trava o scroll da página por trás do painel/pop-up enquanto ele estiver
// aberto — sem isso, arrastar o dedo sobre a área escura atrás do painel
// ainda rolava a tela de baixo junto (comum em overlays "position:fixed" no
// mobile). A técnica é travar o <body> em "position:fixed" na posição atual
// e devolver o scroll exato pro mesmo lugar ao fechar.
let modalScrollY = 0;

function lockBodyScroll(){
modalScrollY = window.scrollY;
document.body.style.position = "fixed";
document.body.style.top = `-${modalScrollY}px`;
document.body.style.left = "0";
document.body.style.right = "0";
}

function unlockBodyScroll(){
if(document.body.style.position !== "fixed") return;
document.body.style.position = "";
document.body.style.top = "";
document.body.style.left = "";
document.body.style.right = "";
window.scrollTo(0, modalScrollY);
}

export function openModal(innerHTML){
closeModal();
lockBodyScroll();
const ov = document.createElement("div");
ov.className = "modalOverlay";
ov.id = "activeModal";
ov.setAttribute("role", "dialog");
ov.setAttribute("aria-modal", "true");
ov.onclick = (e) => { if(e.target === ov) closeModal(); };
ov.innerHTML = `<div class="modalCard">${innerHTML}</div>`;
document.body.appendChild(ov);
enhanceClickables(ov);
}

export function closeModal(){
const ov = el("activeModal");
if(ov) ov.remove();
unlockBodyScroll();
}

export const GITHUB_URL = "https://github.com/rilclesaraiva/BusBus";

export const GITHUB_PROFILE_URL = "https://github.com/rilclesaraiva";

// Páginas legais: ficam em docs/ e são publicadas no GitHub Pages.
export const PRIVACY_URL = "https://rilclesaraiva.github.io/BusBus/privacy";

export const TERMS_URL = "https://rilclesaraiva.github.io/BusBus/terms";

export const LICENSES_URL = "https://rilclesaraiva.github.io/BusBus/licenses";

export const RELEASES_API_URL = "https://api.github.com/repos/rilclesaraiva/BusBus/releases/latest";

export const RELEASES_PAGE_URL = `${GITHUB_URL}/releases`;

