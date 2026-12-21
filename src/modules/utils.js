// BusBus Experimental Modular (B.E.M.) — módulo "utils.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import { enhanceClickables, prefersReducedMotion } from "./a11y.js";

export const el = s => document.getElementById(s);

export const screens = el("screens");

export function normalize(s){
// Al\u00e9m de min\u00fasculas e sem acento, troca qualquer caractere que n\u00e3o seja
// letra/n\u00famero por espa\u00e7o (h\u00edfen, v\u00edrgula, ponto, barra\u2026) e colapsa espa\u00e7os
// (inclusive um espa\u00e7o sobrando no fim, digitado sem querer), pra "Parque
// Shopping " ou "Parque-Shopping" continuarem achando "Parque Shopping".
return (s||"").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
.replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

// Nome completo da linha como aparece no topo da tela dela: "767 - SIDERAL PRES.
// VARGAS (TERMINAL : AV SAO PEDRO)". Usado nas janelas, que não devem citar só o número.
export function lineFullName(name, dest){
const n = String(name ?? "").trim(), d = String(dest ?? "").trim();
return d ? `${n} (${d})` : n;
}

export function escapeHTML(s){
return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function jsStr(s){ return JSON.stringify(String(s ?? "")).replace(/"/g, "&quot;"); }

export function pick(obj, candidates, fallback=null){
for(const c of candidates){ if(obj && obj[c] !== undefined && obj[c] !== null) return obj[c]; }
return fallback;
}

export function fmtEta(mins, schedTime){
if(mins !== null && mins !== undefined) {
if(mins <= 1) return { label: "chegando", cls: "now" };
if(mins <= 5) return { label: `${mins} min`, cls: "soon" };
return { label: `${mins} min`, cls: "" };
}
if(schedTime) return { label: schedTime, cls: "", isSched: true };
return { label: "—", cls: "" };
}

export function fmtTimeAgo(ts){
if(!ts) return "";
const diffSec = Math.floor((Date.now() - ts) / 1000);
if(diffSec < 30) return "agora";
if(diffSec < 60) return "há menos de 1 min";
const mins = Math.floor(diffSec / 60);
if(mins < 60) return `há ${mins} min`;
const hrs = Math.floor(mins / 60);
return `há ${hrs} h`;
}

export function render(html){ screens.innerHTML = html; enhanceClickables(screens); }

// "retry": função a rodar quando a pessoa toca em "Tentar de novo". Fica guardada
// aqui (só a última) porque o botão é HTML com onclick e não carrega closures.
let retryFn = null;
export function retryLast(){ const f = retryFn; if(f) f(); }

export function statusHTML(msg, loading, err, retry){
if(!msg) return "";
let btn = "";
if(retry){ retryFn = retry; btn = `<button type="button" class="retryBtn" onclick="retryLast()">Tentar de novo</button>`; }
return `<div class="status ${err?'err':''}" role="${err?'alert':'status'}">${loading?'<div class="spinner"></div>':''}<span>${msg}</span>${btn}</div>`;
}

// Esqueleto de carregamento pra dentro de um #mapContainer vazio, enquanto a
// rota/posição dos ônibus ainda não chegou da API. Sem isso a pessoa via só
// a caixa cinza vazia do Leaflet (o fundo de #mapContainer antes do mapa
// existir) sem nenhum sinal de que algo estava acontecendo. Uma vez que
// initLineRouteMap()/initLeafletMapOnce() rodam, o Leaflet substitui todo o
// conteúdo do container (inclusive este esqueleto) pelos próprios painéis do
// mapa — então não precisa ser removido manualmente.
export function mapLoadingHTML(msg){
return `<div class="mapLoading"><div class="spinner"></div>${msg}</div>`;
}

export function errMsg(e){ return e && e.message ? e.message : String(e); }

export const OFFLINE_MSG = "Você está sem conexão!";

// "Failed to fetch" (Chrome) / "NetworkError when attempting to fetch
// resource" (Firefox) é como o fetch() do navegador avisa que a requisição
// nem chegou a sair — sem internet, modo avião, sinal caiu no meio do
// caminho. Detectado isso (ou o caso mais direto, navigator.onLine ===
// false), troca o texto técnico cru (que não diz nada pra quem não
// programa) por uma frase que a pessoa realmente entende.
export function isOfflineError(e){
if(typeof navigator !== "undefined" && navigator.onLine === false) return true;
const msg = (e && e.message) || "";
return e instanceof TypeError && /fetch|network/i.test(msg);
}

// Tempo máximo de uma consulta à rede. Sem limite, uma rede ruim deixava a
// tela "carregando" pra sempre (o fetch do navegador não tem tempo limite).
export const FETCH_TIMEOUT_MS = 10000;
export const TIMEOUT_MSG = "A conexão demorou demais. Tente de novo.";

// Roda fn(signal) e aborta se passar de ms. O limite vale pra função toda,
// inclusive pra ler o corpo da resposta. Estourou: lança um erro de nome
// "TimeoutError" (que isOfflineError não confunde com falta de internet).
export async function withTimeout(fn, ms = FETCH_TIMEOUT_MS){
const ctrl = new AbortController();
const timer = setTimeout(() => ctrl.abort(), ms);
try{
return await fn(ctrl.signal);
}catch(e){
if(ctrl.signal.aborted){
const t = new Error(TIMEOUT_MSG);
t.name = "TimeoutError";
throw t;
}
throw e;
}finally{
clearTimeout(timer);
}
}

// fetch() com tempo limite (cobre até a chegada dos cabeçalhos).
export function fetchWithTimeout(url, options = {}, ms = FETCH_TIMEOUT_MS){
return withTimeout(signal => fetch(url, { ...options, signal }), ms);
}

export function isTimeoutError(e){ return !!e && e.name === "TimeoutError"; }

// A resposta do sistema de ônibus (via Worker) veio com erro HTTP: a pessoa
// não precisa ver "HTTP 403", só saber que o problema não é no celular dela.
// O número continua na mensagem do erro (e no console) pra diagnóstico.
export const SOURCE_DOWN_MSG = "O sistema de ônibus de Belém não está respondendo agora. O problema não é no seu celular, tente de novo daqui a pouco.";

export function isSourceDownError(e){
return !!e && typeof e.status === "number" && (e.status === 403 || e.status === 429 || e.status >= 500);
}

// Prefixo + erro; quando o sistema de ônibus caiu a frase já é completa e
// o prefixo ("Erro ao buscar…") só atrapalharia.
export function prefixedErrMsg(prefix, e){
return isSourceDownError(e) ? SOURCE_DOWN_MSG : prefix + friendlyErrMsg(e);
}

export function friendlyErrMsg(e){
if(isOfflineError(e)) return OFFLINE_MSG;
if(isSourceDownError(e)) return SOURCE_DOWN_MSG;
return errMsg(e);
}

// Rolagem animada até o topo, usada pelo atalho "tocar na aba em que já
// está" (navTo, em nav.js). O "behavior:'smooth'" nativo do
// window.scrollTo não deixa escolher a duração — cada navegador decide
// sozinho, e no Chrome/WebView costuma ficar devagar pra uma lista
// comprida. Aqui a duração é fixa e curta (metade do que o nativo levava,
// a pedido explícito) e não cresce com a distância, então deslizar do
// fundo de uma lista bem comprida não demora mais que de qualquer outro
// ponto.
export function scrollToTopFast(duration = 220){
const startY = window.scrollY || window.pageYOffset || 0;
if(startY <= 0) return;
if(prefersReducedMotion()){ window.scrollTo(0, 0); return; }
const startTime = performance.now();
function step(now){
const t = Math.min(1, (now - startTime) / duration);
const eased = 1 - Math.pow(1 - t, 3); // ease-out cúbico: começa rápido, desacelera suave no fim
window.scrollTo(0, Math.round(startY * (1 - eased)));
if(t < 1) requestAnimationFrame(step);
}
requestAnimationFrame(step);
}

export function metersBetween(a, b){
const R = 6371000, latR = a.lat * Math.PI/180;
const dLat = (b.lat - a.lat) * Math.PI/180, dLng = (b.lng - a.lng) * Math.PI/180;
const x = dLng * Math.cos(latR), y = dLat;
return Math.sqrt(x*x + y*y) * R;
}

export function bearingBetween(a, b){
return Math.atan2((b.lng - a.lng) * Math.cos(a.lat*Math.PI/180), b.lat - a.lat) * (180/Math.PI);
}

// Tira repetidos de uma lista mantendo a primeira ocorrência de cada chave.
// A fonte de dados (Vem Busão) às vezes devolve o MESMO ônibus duas vezes
// (mesma linha, mesmo veículo, mesma previsão); a lista do app não deve
// mostrar um único ônibus como se fossem dois.
export function dedupeBy(list, keyFn){
const seen = new Set();
return list.filter(item => {
const k = keyFn(item);
if(seen.has(k)) return false;
seen.add(k);
return true;
});
}
