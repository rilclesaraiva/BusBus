// BusBus Experimental Modular (B.E.M.) — módulo "stops.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import L from "leaflet";
import { state, CITY, isFavorite } from "./state.js";
import { el, jsStr, lineFullName, escapeHTML, pick, fmtEta, dedupeBy, statusHTML, errMsg, render, mapLoadingHTML, isOfflineError, OFFLINE_MSG, fetchWithTimeout, friendlyErrMsg, prefixedErrMsg } from "./utils.js";
import { api } from "./api.js";
import { searchIcon, pinIcon, starIconFilled, starIconOutline, busIcon, gripIcon, clockIcon } from "./icons.js";
import { getDepartureSchedule, fetchScheduledLinesAtStop } from "./api.js";
import {
  destroyLeafletMap, initLeafletMapOnce, updateMapUserPosition, focusStopOnMap,
  updateStopMarkersOnMap, initLineRouteMap, fitMapToBusAndStop, setFollowBus,
  busMarkersGroup, leafletMap,
} from "./map.js";
// Importação circular de propósito: a navegação (voltar/avançar de aba)
// precisa chamar renderStopsScreenStructure/startGpsTracking ao voltar pra
// "paradas", e esta tela precisa empilhar navegação (pushNav) ao abrir uma
// parada/linha. Só funciona porque as chamadas ficam dentro de funções, não
// no topo do módulo.
import { pushNav, updateHeaderAndNav, bumpNavToken, navToken } from "./nav.js";
import { startGpsTracking, gpsProblemMessage } from "./gps.js";
import { openModal } from "./settings.js";

// Chuva leve/rápida (garoa, fraca, pancada leve) usa o sol com nuvem e gotas;
// chuva moderada e forte usa a nuvem com chuva. A diferença entre moderada e
// forte vem no texto (weatherLabel).
export function weatherEmoji(code){
if(code === 0) return "☀️";
if(code === 1 || code === 2) return "🌤️";
if(code === 3) return "☁️";
if(code === 45 || code === 48) return "🌫️";
if((code >= 51 && code <= 57) || code === 61 || code === 80) return "🌦️";
if(code === 63 || code === 65 || code === 66 || code === 67 || code === 81 || code === 82) return "🌧️";
if(code >= 71 && code <= 77) return "🌨️";
if(code === 85 || code === 86) return "🌨️";
if(code >= 95) return "⛈️";
return "🌡️";
}

export function weatherLabel(code){
if(code === 0) return "Céu limpo";
if(code === 1) return "Poucas nuvens";
if(code === 2) return "Parcialmente nublado";
if(code === 3) return "Nublado";
if(code === 45 || code === 48) return "Neblina";
if(code >= 51 && code <= 57) return "Garoa";
if(code === 61 || code === 66) return "Chuva fraca";
if(code === 63) return "Chuva";
if(code === 65 || code === 67) return "Chuva forte";
if(code === 80) return "Pancada leve";
if(code === 81) return "Pancada";
if(code === 82) return "Pancada forte";
if((code >= 71 && code <= 77) || code === 85 || code === 86) return "Neve";
if(code >= 95) return "Trovoada";
return "";
}

export const STRONG_RAIN_CODES = [65, 67, 82, 95, 96, 99];

// Open-Meteo devolve colunas paralelas (time[], temperature_2m[]…); vira uma
// lista de horas {hora, code, temp, prob}. Dados ausentes viram lista vazia.
export function parseHourly(h){
if(!h || !Array.isArray(h.time)) return [];
return h.time.map((t, i) => ({
hora: String(t).slice(11, 16),
code: h.weather_code ? h.weather_code[i] : null,
temp: h.temperature_2m && h.temperature_2m[i] != null ? Math.round(h.temperature_2m[i]) : null,
prob: h.precipitation_probability && h.precipitation_probability[i] != null ? Math.round(h.precipitation_probability[i]) : null,
})).filter(x => x.temp != null);
}

export function hourlyHTML(list){
if(!list || list.length === 0) return `<div class="hourlyTitle">Previsão por hora</div><div class="hourlyEmpty">Previsão por hora indisponível no momento.</div>`;
const drop = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/></svg>`;
return `<div class="hourlyTitle">Previsão por hora</div>
<div class="hourlyStrip">${list.map((x, i) => `
<div class="hourlyItem${i === 0 ? " now" : ""}">
<div class="hTime">${escapeHTML(x.hora)}</div>
<div class="hIcon">${weatherEmoji(x.code)}</div>
<div class="hLabel${STRONG_RAIN_CODES.includes(x.code) ? " strong" : ""}">${weatherLabel(x.code)}</div>
<div class="hTemp">${x.temp}°</div>
<div class="hProb">${x.prob != null ? `${drop}${x.prob}%` : ""}</div>
</div>`).join("")}</div>`;
}

export async function fetchWeather(lat, lng){
try{
const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,weather_code,precipitation&hourly=temperature_2m,weather_code,precipitation_probability&forecast_hours=12&timezone=auto`;
const res = await fetchWithTimeout(url);
if(!res.ok) return;
const data = await res.json();
const c = data && data.current;
if(!c) return;
state.weather = {
temp: Math.round(c.temperature_2m),
feels: Math.round(c.apparent_temperature),
code: c.weather_code,
precip: c.precipitation,
hourly: parseHourly(data.hourly)
};
renderWeatherChip();
}catch(e){ console.error("[BusBus] clima falhou:", e); }
}

export function renderWeatherChip(){
const chip = el("weatherChip");
if(!chip || !state.weather) return;
const w = state.weather;
chip.innerHTML = `<span class="wIcon">${weatherEmoji(w.code)}</span>${w.temp}°<span class="wFeels">sensação ${w.feels}°</span>`;
chip.style.display = "flex";
}

export function toggleWeatherDetail(){
let card = el("weatherDetailCard");
if(card){ card.remove(); return; }
if(!state.weather) return;
const w = state.weather;
const chip = el("weatherChip");
if(!chip) return;
const mapWrap = chip.closest(".mainMapContainer");
if(!mapWrap) return;
const div = document.createElement("div");
div.id = "weatherDetailCard";
div.className = "weatherDetailCard";
div.innerHTML = hourlyHTML(w.hourly);
mapWrap.insertAdjacentElement("afterend", div);
}

export function renderStopsScreenStructure(){
state.view = "stops";
destroyLeafletMap();
updateHeaderAndNav("stops");
// O subtítulo de "Radar de Xm (fonte)" só era escrito dentro de
// fetchStopsSilent(), que só roda de novo quando a localização mudou o
// bastante ou ficou velha o bastante — então, ao voltar pra essa aba sem
// nenhuma dessas condições, o subtítulo continuava mostrando o texto da
// tela anterior (ex: "Ajustes do Radar"). Escreve aqui, na hora de montar a
// tela, pra sempre corresponder à tela que está de fato na tela.
const subtitleEl = el("subtitle");
if(subtitleEl){
subtitleEl.textContent = state.coord
? `Radar de ${state.radarRadius}m (${state.locSource})`
: gpsSubtitle();
}
resetStopsList(); // cada vez que a Home é montada, a lista volta a mostrar só as 10 primeiras
render(`
<button class="searchPill" id="searchPill" onclick="openSearchFromHome()" aria-label="Buscar parada ou linha">
${searchIcon}<span>Nome da rua ou da parada…</span>
</button>
<div class="mainMapContainer">
<div id="mapContainer"></div>
<div class="mapLoadingOverlay" id="mapLoadingOverlay">${mapLoadingHTML("Carregando mapa…")}</div>
<div class="weatherChip" id="weatherChip" style="display:none;" onclick="toggleWeatherDetail()" title="Previsão do tempo"></div>
<div class="mapBtnStack">
<button class="mapBtn ${state.followUserEnabled ? 'followActive' : ''}" id="locateBtn" onclick="recenterMap()" title="Ir para minha localização">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
</button>
${state.rotationEnabled ? `
<button class="mapBtn" id="compassBtn" onclick="resetOrientation()" title="Reorientar o mapa para o norte">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 L12 6 M9 4 L12 2 L15 4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="13" r="8"/><polygon points="12 9 14 13 12 17 10 13" fill="currentColor" stroke="none"/></svg>
</button>` : ""}
</div>
</div>
<div id="statusArea">${state.coord ? gpsNoticeHTML() : ""}</div>
<section id="stopList">${renderFavoritesSection()}${state.stops.length > 0 ? "" : (gpsNoticeHTML() || skeletonStopCards())}</section>
`);
try{ initLeafletMapOnce(); }catch(e){ console.error("[BusBus] mapa indisponível:", e); }
if(state.stops.length > 0) renderStopsListOnly();
if(state.weather) renderWeatherChip();
}

function gpsSubtitle(){
return state.gpsStatus === "searching" ? "Buscando sua localização…" : "Sem localização do aparelho";
}

// Sem GPS: aviso no lugar da lista de paradas (favoritas continuam aparecendo).
export function gpsNoticeHTML(){
const msg = gpsProblemMessage();
return msg ? statusHTML(msg, false, true, () => startGpsTracking()) : "";
}

export function renderGpsNotice(){
if(state.view !== "stops") return;
const sub = el("subtitle");
if(state.coord){
// tem última posição do GPS: a tela fica como estava, com o aviso no topo da lista
if(sub) sub.textContent = `Radar de ${state.radarRadius}m (última posição)`;
const area = el("statusArea");
if(area) area.innerHTML = gpsNoticeHTML();
return;
}
if(sub) sub.textContent = gpsSubtitle();
const list = el("stopList");
if(list) list.innerHTML = renderFavoritesSection() + gpsNoticeHTML();
}

export function clearGpsNotice(){
const area = el("statusArea");
if(area) area.innerHTML = "";
}

export function skeletonStopCards(n = 3){
return `<div class="sectionTitle">Buscando paradas…</div>` + Array.from({length:n}).map(() => `
<div class="skeletonCard">
<div class="skeletonIcon"></div>
<div style="flex:1;">
<div class="skeletonLine" style="width:70%;margin-bottom:8px;"></div>
<div class="skeletonLine" style="width:45%;"></div>
</div>
</div>`).join("");
}

export async function fetchStopsSilent(){
if(!state.coord) return;
const subtitleEl = el("subtitle");
if(subtitleEl) subtitleEl.textContent = `Radar de ${state.radarRadius}m (${state.locSource})`;
try {
const data = await api(`/busStop/${Number(state.coord.lat).toFixed(6)}/${Number(state.coord.lng).toFixed(6)}/${CITY}?radiusInMeters=${state.radarRadius}`);
const list = Array.isArray(data) ? data : (data.items || data.result || []);
state.stops = list.map(s => ({
id: pick(s, ["id","pointId","idPonto","pointLocationId"]),
name: pick(s, ["name","nome","nomePonto","description"], "Parada sem nome"),
lat: pick(s, ["lat","latitude"]) ?? (s.latLng && s.latLng.lat),
lng: pick(s, ["lng","lon","longitude"]) ?? (s.latLng && s.latLng.lng),
raw: s
})).filter(s => s.id !== null);
updateStopMarkersOnMap();
renderStopsListOnly();
} catch(e){
console.error("[BusBus] erro ao buscar paradas:", e);
const list = el("stopList");
const msg = isOfflineError(e) ? OFFLINE_MSG : prefixedErrMsg("Erro ao buscar paradas: ", e);
if(list) list.innerHTML = renderFavoritesSection() + statusHTML(msg, false, true, () => fetchStopsSilent());
}
}

export function renderFavoritesSection(){
if(!state.favoriteStops.length) return "";
const html = state.favoriteStops.map(f => `
<div class="stopCard favCard" data-fav-id="${f.id}" onclick="openFavoriteStop('${f.id}', ${f.lat}, ${f.lng}, ${jsStr(f.name)})">
<div class="stopIcon" style="background:var(--soon-soft);color:var(--soon);">${starIconFilled}</div>
<div class="stopInfo">
<div class="name">${escapeHTML(f.name)}</div>
<div class="meta">Toque para ver as linhas neste sentido</div>
</div>
<div class="dragHandle" title="Segure e arraste para reordenar" onclick="event.stopPropagation()">${gripIcon}</div>
</div>`).join("");
return `<div class="sectionTitle">Favoritas</div>${html}`;
}

// Nova ordem dos favoritos a partir da lista de ids na ordem em que ficaram
// na tela. Ids desconhecidos são ignorados; favoritos que não vieram na lista
// (não deveria acontecer) ficam no fim, pra nunca perder nenhum.
export function reorderFavoriteStops(ids){
const byId = new Map(state.favoriteStops.map(f => [String(f.id), f]));
const ordered = [];
ids.forEach(id => { const f = byId.get(String(id)); if(f){ ordered.push(f); byId.delete(String(id)); } });
state.favoriteStops = ordered.concat([...byId.values()]);
try{ localStorage.setItem("busbus_favorites", JSON.stringify(state.favoriteStops)); }catch(e){}
}

// Arrastar pela alça de três barras (segurar e mover). Um listener só no
// documento, porque a lista é redesenhada o tempo todo. A ordem é salva ao
// soltar e vale depois de fechar o app (mesma chave dos favoritos).
// Só começa a arrastar depois de segurar a alça por FAV_HOLD_MS sem mexer
// (passar o dedo ou o mouse por cima não move nada). Se o dedo andar mais
// que FAV_HOLD_SLOP antes disso, é um gesto de rolagem comum e cancela.
// Durante o arrasto NENHUM cartão muda de lugar no DOM (só transform): mexer
// no DOM soltava o toque da alça e o arrasto morria quando o dedo saía dela.
// A ordem no DOM só muda uma vez, ao soltar.
const FAV_HOLD_MS = 280;
const FAV_HOLD_SLOP = 10;
let favDrag = null;
function cancelFavHold(){
if(favDrag && favDrag.timer) clearTimeout(favDrag.timer);
if(favDrag && !favDrag.active) favDrag = null;
}
document.addEventListener("pointerdown", e => {
const handle = e.target.closest && e.target.closest(".dragHandle");
if(!handle) return;
const card = handle.closest(".favCard");
if(!card) return;
favDrag = { card, handle, id: e.pointerId, startY: e.clientY, startX: e.clientX, active: false, timer: null };
const d = favDrag;
d.timer = setTimeout(() => {
if(favDrag !== d) return;
d.active = true;
d.cards = [...card.parentElement.querySelectorAll(".favCard")];
d.from = d.cards.indexOf(card);
d.rects = d.cards.map(c => { const r = c.getBoundingClientRect(); return { top: r.top, h: r.height }; });
const mb = parseFloat(getComputedStyle(card).marginBottom) || 0;
d.slot = d.rects[d.from].h + mb;
d.to = d.from;
d.cards.forEach(c => { if(c !== card) c.classList.add("favShift"); });
card.classList.add("dragging");
try{ handle.setPointerCapture(d.id); }catch(err){}
}, FAV_HOLD_MS);
});
// Depois que o arrasto começou, o toque não pode virar rolagem da página.
document.addEventListener("touchmove", e => { if(favDrag && favDrag.active) e.preventDefault(); }, { passive: false });
document.addEventListener("pointermove", e => {
if(!favDrag || e.pointerId !== favDrag.id) return;
const d = favDrag;
if(!d.active){
if(Math.abs(e.clientY - d.startY) > FAV_HOLD_SLOP || Math.abs(e.clientX - d.startX) > FAV_HOLD_SLOP) cancelFavHold();
return;
}
const dy = e.clientY - d.startY;
d.card.style.transform = `translateY(${dy}px)`;
const center = d.rects[d.from].top + d.rects[d.from].h / 2 + dy;
let to = d.from;
d.rects.forEach((r, j) => {
const mid = r.top + r.h / 2;
if(j > d.from && center > mid) to = Math.max(to, j);
if(j < d.from && center < mid) to = Math.min(to, j);
});
d.to = to;
d.cards.forEach((c, j) => {
if(c === d.card) return;
let shift = 0;
if(d.to > d.from && j > d.from && j <= d.to) shift = -d.slot;
if(d.to < d.from && j < d.from && j >= d.to) shift = d.slot;
c.style.transform = shift ? `translateY(${shift}px)` : "";
});
});
function endFavDrag(e){
if(!favDrag || e.pointerId !== favDrag.id) return;
if(!favDrag.active){ cancelFavHold(); return; }
const d = favDrag;
favDrag = null;
d.cards.forEach(c => { c.style.transform = ""; c.classList.remove("favShift", "dragging"); });
if(d.to !== d.from){
const ref = d.cards[d.to];
if(d.to > d.from) ref.after(d.card); else ref.before(d.card);
}
const ids = [...d.card.parentElement.querySelectorAll(".favCard")].map(c => c.dataset.favId);
reorderFavoriteStops(ids);
}
document.addEventListener("pointerup", endFavDrag);
document.addEventListener("pointercancel", endFavDrag);

// Lista de paradas próximas em páginas de 10: mostra as 10 primeiras, "Ver
// mais" abre mais 10 por vez e, quando acabaram, o botão vira "Mostrar menos".
// "Mostrar menos" e o toque no título (quando há mais de 10 abertas) voltam
// ao mínimo de 10 do início. Estado só em memória (volta a 10 ao remontar a Home).
export const STOPS_PAGE = 10;
export let stopsShown = STOPS_PAGE;

export function stopsListControls(total, shown){
if(total <= STOPS_PAGE) return { button: null };
if(shown < total){
const left = total - shown;
return { button: { action: "showMoreStops()", label: `Ver mais (${Math.min(STOPS_PAGE, left)} de ${left} restantes)` } };
}
return { button: { action: "collapseStopsList()", label: "Mostrar menos" } };
}

export function resetStopsList(){ stopsShown = STOPS_PAGE; }

export function showMoreStops(){
stopsShown = Math.min(state.stops.length, stopsShown + STOPS_PAGE);
renderStopsListOnly();
}

export function collapseStopsList(){
if(stopsShown <= STOPS_PAGE) return;
stopsShown = STOPS_PAGE;
renderStopsListOnly();
const t = el("stopsTitle");
if(t && t.scrollIntoView) t.scrollIntoView({ block: "nearest" });
}

export function renderStopsListOnly(){
const listEl = el("stopList");
if(!listEl) return;
const total = state.stops.length;
const html = state.stops.slice(0, stopsShown).map(s => `
<div class="stopCard" onclick="focusStopOnMap(${s.lat}, ${s.lng}); selectStop('${s.id}')">
<div class="stopIcon">${pinIcon}</div>
<div class="stopInfo">
<div class="name">${escapeHTML(s.name)}</div>
<div class="meta">Toque para ver as linhas neste sentido</div>
</div>
</div>`).join("");
const open = stopsShown > STOPS_PAGE && total > STOPS_PAGE;
const { button } = stopsListControls(total, stopsShown);
const chev = `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>`;
listEl.innerHTML = `
${renderFavoritesSection()}
<div class="sectionTitle${open ? " isOpenable" : ""}" id="stopsTitle"${open ? ` onclick="collapseStopsList()" role="button" aria-label="Mostrar só as primeiras 10 paradas"` : ""}><span>${total} parada(s) próximas encontradas</span>${open ? chev : ""}</div>
${html || (total === 0 ? `<div class="empty">${pinIcon}<div>Nenhuma parada encontrada por aqui. Aumente o raio em Ajustes › Mapa e navegação ou procure pela busca no topo.</div></div>` : "")}
${button ? `<button class="moreBtn" id="stopsMoreBtn" onclick="${button.action}">${button.label}</button>` : ""}
`;
}

export let savedStopsScrollY = 0; // guarda a posição de rolagem da home (lista de paradas) pra restaurar ao voltar de uma parada

export let savedLinesScrollY = 0; // guarda a posição de rolagem da lista de linhas pra restaurar ao voltar do mapa do ônibus

// Chamada pela navegação (nav.js) sempre que a pessoa está saindo da Home
// (seja trocando de aba pela barra de baixo, seja indo pra uma parada) —
// complementa o save específico que já acontecia só dentro de
// selectStop(), que não cobria o caso de só trocar de aba e voltar sem
// abrir nenhuma parada.
export function saveStopsScroll(){ if(state.view === "stops") savedStopsScrollY = window.scrollY; }

export function skeletonLineRows(n = 4){
return Array.from({length:n}).map(() => `
<div class="lineRow" style="cursor:default;">
<div class="skeletonIcon" style="width:52px;height:36px;border-radius:12px;"></div>
<div style="flex:1;">
<div class="skeletonLine" style="width:75%;margin-bottom:8px;"></div>
<div class="skeletonLine" style="width:40%;"></div>
</div>
</div>`).join("");
}

export function toggleFavorite(id, name, lat, lng){
if(isFavorite(id)){
state.favoriteStops = state.favoriteStops.filter(f => String(f.id) !== String(id));
} else {
state.favoriteStops.push({ id, name, lat, lng });
}
try{ localStorage.setItem("busbus_favorites", JSON.stringify(state.favoriteStops)); }catch(e){}
const btn = el("favBtn");
if(btn) btn.innerHTML = isFavorite(id) ? starIconFilled : starIconOutline;
}

export function openFavoriteStop(id, lat, lng, name){
if(!state.stops.find(s => String(s.id) === String(id))) state.stops.push({ id, name, lat, lng });
focusStopOnMap(lat, lng);
selectStop(id);
}

export async function selectStop(id){
// Marca essa chamada como "a navegação atual" — se a pessoa sair dessa
// tela (voltar, ou abrir outra parada) antes da API responder, o token
// muda e o resultado atrasado é descartado em vez de ser desenhado em
// cima de qualquer tela que esteja aberta na hora (ver bumpNavToken em
// nav.js).
const myToken = bumpNavToken();
// guarda onde a pessoa estava rolada na home ANTES de sair dela — só faz
// sentido quando ela realmente está vindo da home (toque num resultado de
// busca ou numa favorita vindo de outra tela não deve sobrescrever isso
// com a rolagem de uma tela diferente).
if(state.view === "stops") savedStopsScrollY = window.scrollY;
destroyLeafletMap();
savedLinesScrollY = 0; // parada nova: a lista deve abrir do topo, não restaurar rolagem de uma parada anterior
const stop = state.stops.find(s => String(s.id) === String(id)) || { name: "Parada " + id, id: id };
state.stopSel = stop;
state.view = "lines";
updateHeaderAndNav("lines");
// pushNav tem que acontecer AQUI, antes do carregamento assíncrono abaixo
// — não só depois que os dados chegam. A tela já muda pra "lines" agora
// (botão de voltar aparece, cabeçalho atualiza), então o histórico
// precisa refletir isso na hora, senão voltar (gesto do Android ou botão
// do app) durante o carregamento não tem pra onde ir: o gesto do sistema
// fecha o app, e o botão do app trava "isPopping" pra sempre (porque o
// popstate esperado nunca chega), quebrando a navegação até um reload.
pushNav("lines");
el("subtitle").textContent = stop.name;
render(`<section><div class="sectionTitle">Buscando linhas no ponto…</div>${skeletonLineRows()}</section>`);
const ok = await fetchLinesForStop(id, myToken);
if(ok) startLinesPolling(); // só liga o auto-update se a pessoa ainda estiver nessa tela quando a primeira busca terminar
}

// Identificador de repetição de uma linha na lista da parada. Se a resposta
// traz o veículo (qualquer campo com cara de placa/veículo), ele manda: a
// mesma linha + o mesmo veículo é o mesmo ônibus. Sem isso, cai pra linha +
// previsão idênticas.
export function lineDedupeKey(l){
const raw = l.raw || {};
const vKey = Object.keys(raw).find(k => /vehicle|veic|plate|placa/i.test(k) && raw[k]);
const base = [l.patternId ?? l.busServiceId, l.number, l.dest].join("|");
return vKey ? base + "|v:" + raw[vKey] : base + "|e:" + l.etaMin + "|" + l.schedTime;
}

// Busca as linhas (com previsão ao vivo) de uma parada e, se houver sucesso,
// atualiza state.lines + redesenha. Usada tanto na primeira carga (selectStop)
// quanto no auto-update periódico (startLinesPolling) — por isso aceita
// "silent": no polling, um erro passageiro não deve substituir a lista que já
// está na tela por uma mensagem de erro, só fica registrado no console e
// tenta de novo no próximo ciclo.
export async function fetchLinesForStop(id, myToken, { silent = false } = {}){
try{
let data = await api(`/forecast/lines/fromPoint/${id}/${CITY}`);
let list = Array.isArray(data) ? data : (data.items || data.result || []);
let lines = list.map(l => ({
busServiceId: pick(l, ["busServiceId","idLinha","lineId"]),
patternId: pick(l, ["patternId","idPadrao","patternID"]),
number: pick(l, ["busServiceNumber","numero","number"], "—"),
name: pick(l, ["nameLine","lineDescription","description","name"], "Linha"),
dest: pick(l, ["destination","destino"], ""),
etaMin: pick(l, ["arrivalTime","previsao","etaMinutes"]),
schedTime: pick(l, ["scheduleTime","horario","time","horaProgramada"]),
scheduled: false,
raw: l
}));
// A mesma linha, com a mesma previsão (e o mesmo veículo, quando a resposta
// traz), repetida na resposta é um ônibus só: mostra uma vez.
lines = dedupeBy(lines, lineDedupeKey);
if(lines.length === 0){
const scheduled = await fetchScheduledLinesAtStop(id);
lines = scheduled.map(l => ({
busServiceId: l.busServiceId, patternId: l.patternId,
number: l.numero, name: l.name, dest: l.dest,
etaMin: null, schedTime: null, scheduled: true
}));
}
if(myToken !== navToken) return false; // a pessoa já saiu dessa tela enquanto isso carregava
state.lines = lines;
renderLines();
return true;
}catch(e){
if(myToken !== navToken) return false;
if(silent){ console.error("[BusBus] auto-update de linhas falhou:", e); return false; }
render(`${statusHTML(prefixedErrMsg("Erro ao buscar linhas: ", e), false, true, () => selectStop(id))}`);
return false;
}
}

// Mesmo problema que o auto-update do mapa de ônibus (ver startPolling mais
// abaixo): sem isso, um ônibus que passa da parada (ou um novo que entra na
// previsão) só some/aparece na lista se a pessoa sair da tela e voltar — a
// tela de "linhas em uma parada" nunca se atualizava sozinha.
export function startLinesPolling(){
stopLinesPolling();
state.linesTimer = setInterval(() => {
if(!state.stopSel || state.view !== "lines") { stopLinesPolling(); return; }
fetchLinesForStop(state.stopSel.id, navToken, { silent: true });
}, 10000);
}

export function stopLinesPolling(){ if(state.linesTimer) clearInterval(state.linesTimer); state.linesTimer = null; }

export function renderLines(){
const anyScheduled = state.lines.some(l => l.scheduled);
const rows = state.lines.map((l,i) => {
if(l.scheduled){
return `<div class="lineRow" onclick="selectLine(${i})">
<div class="badge" style="background:var(--river-soft);color:var(--river);">${l.number}</div>
<div class="dest">${escapeHTML(l.name)}${l.dest ? `<br><small style="color:var(--ink-soft);font-weight:400;">Sentido: ${escapeHTML(l.dest)}</small>` : ''}</div>
<div class="eta">—<small>ver horário</small></div>
</div>`;
}
const eta = fmtEta(l.etaMin, l.schedTime);
return `<div class="lineRow" onclick="selectLine(${i})">
<div class="badge">${l.number}</div>
<div class="dest">${escapeHTML(l.name)}${l.dest ? `<br><small style="color:var(--ink-soft);font-weight:400;">Sentido: ${escapeHTML(l.dest)}</small>` : ''}</div>
<div class="eta ${eta.cls}">${eta.label}<small>${eta.isSched ? 'programado' : 'previsão'}</small></div>
</div>`;
}).join("");
const s = state.stopSel;
const fav = isFavorite(s.id);
render(`
<section>
<div class="sectionTitleRow">
<div class="sectionTitle">Linhas em ${escapeHTML(s.name)}</div>
<div class="titleBtns">
<button class="infoBtn" onclick="showStopSchedulesModal()" title="Ver horários de todas as linhas desta parada" aria-label="Ver horários de todas as linhas desta parada">${clockIcon}</button>
<button class="favStar" id="favBtn" onclick="toggleFavorite('${s.id}', ${jsStr(s.name)}, ${s.lat}, ${s.lng})" title="Favoritar parada">
${fav ? starIconFilled : starIconOutline}
</button>
</div>
</div>
${anyScheduled ? `<div style="font-size:12px;color:var(--ink-soft);margin-bottom:10px;">Nenhum ônibus com GPS ativo agora — mostrando a grade de linhas programadas pra essa parada. Toque numa linha pra ver o horário.</div>` : ""}
${rows || `<div class="empty">Nenhuma linha cadastrada pra essa parada. A fonte de dados não liga linhas a ela; tente outra parada próxima.</div>`}
</section>
`);
}

export async function selectLine(i){
const myToken = bumpNavToken(); // ver selectStop() acima
stopLinesPolling(); // saindo da tela de linhas — não faz sentido continuar atualizando essa lista em segundo plano
savedLinesScrollY = window.scrollY; // guarda onde a pessoa estava na lista antes de abrir o GPS do ônibus
destroyLeafletMap();
state.lineSel = state.lines[i];
state.view = "map";
state.followBusEnabled = true;
updateHeaderAndNav("map");
pushNav("map"); // mesmo motivo de selectStop() acima: empilha ANTES do carregamento assíncrono
const titleText = state.lineSel.dest ? `${state.lineSel.name} (${state.lineSel.dest})` : state.lineSel.name;
el("subtitle").textContent = titleText;
render(`
<div class="mainMapContainer" style="height:280px;">
<div id="mapContainer">${mapLoadingHTML("Carregando rota e posição do ônibus…")}</div>
<div class="mapBtnStack">${followBtnHTML()}</div>
</div>
<section id="busListSection"><div class="sectionTitle">Buscando veículos…</div>${skeletonLineRows(2)}</section>
`);
try{
const pat = await api(`/pattern/${state.lineSel.busServiceId}/${CITY}`);
if(myToken !== navToken) return; // a pessoa já saiu dessa tela enquanto isso carregava
const seg = (Array.isArray(pat) ? pat : []).find(p => String(p.id) === String(state.lineSel.patternId)) || pat[0];
state.route = seg ? seg.polyLine : [];
initLineRouteMap(pat, state.lineSel.patternId);
await refreshBusesOnMap();
if(myToken !== navToken) return; // checa de novo: outro await pode ter passado por cima da navegação
startPolling();
}catch(e){
if(myToken !== navToken) return;
render(`${statusHTML(prefixedErrMsg("Erro ao carregar a rota: ", e), false, true, () => selectLine(i))}`);
}
}

export function followBtnHTML(){
// O botão de reorientar ao norte (compassBtn) tinha sido implementado só
// na Home (ver initLeafletMapOnce/updateCompassIcon em map.js) — as telas
// de GPS ao vivo de uma linha (tanto a partir de uma parada quanto a
// partir do planejador de rota, que reaproveita esta mesma função) usam
// o mesmo #mapContainer/leafletMap por baixo, então o botão funciona
// igual aqui, só faltava aparecer na marcação. Reaproveitando a mesma
// condição/id da Home: com a rotação desligada, nenhuma tela ganha o
// botão; com ela ligada, todas ganham.
return `
<button class="mapBtn ${state.followBusEnabled ? 'followActive' : ''}" id="followBusBtn" onclick="toggleFollowBus()" title="Seguir ônibus">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke-linecap="round"/><rect x="2.5" y="2.5" width="4" height="4" rx="1" fill="none" stroke="none"/></svg>
</button>
${state.rotationEnabled ? `
<button class="mapBtn" id="compassBtn" onclick="resetOrientation()" title="Reorientar o mapa para o norte">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 L12 6 M9 4 L12 2 L15 4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="13" r="8"/><polygon points="12 9 14 13 12 17 10 13" fill="currentColor" stroke="none"/></svg>
</button>` : ""}`;
}

export function toggleFollowBus(){
setFollowBus(!state.followBusEnabled);
if(state.followBusEnabled) fitMapToBusAndStop();
}

// Até aqui o ícone do ônibus também tinha uma setinha indicando o sentido
// do movimento (calculada em getBusBearing(), map.js, a partir do ponto
// mais próximo no traçado da linha). Removida a pedido do rilclesaraiva:
// a heurística (pegar o ponto do traçado mais próximo e olhar o próximo
// ponto adiante) acerta a direção visual do veículo na maior parte do
// tempo, mas erra perto de cruzamentos, retornos e trechos onde a linha
// passa duas vezes próxima (ida e volta coladas) — e não tem um jeito
// confiável de corrigir isso só com a posição pontual de cada leitura,
// sem rastrear o veículo ao longo de várias leituras seguidas. Melhor não
// ter a seta do que ter uma errada; a pessoa passa a contar só com o
// ônibus se movendo no mapa pra perceber o sentido — e com a animação
// abaixo, esse movimento agora é visível e suave, não mais um "pulo"
// seco a cada atualização.
//
// Marcadores de ônibus já desenhados no mapa, indexados pela placa —
// permite comparar a leitura nova (a cada 10s) com a anterior e, se o
// veículo já tinha marcador, DESLIZAR ele suavemente até a posição nova
// (animateBusMarker, abaixo) em vez de apagar tudo e redesenhar do zero,
// que é o que fazia o ônibus "piscar"/teleportar de ponto em ponto a cada
// atualização. Só ônibus com placa conhecida entram aqui — sem placa não
// dá pra garantir que é o "mesmo" veículo entre uma leitura e outra (fica
// numa lista à parte, busMarkersNoPlate, sempre redesenhada do zero).
// clearBusMarkerTracking() zera as duas sempre que uma tela de GPS de
// linha nova é montada (ver initLineRouteMap em map.js), pra nunca ficar
// com uma referência presa a um marcador de uma tela/linha anterior.
let busMarkersByPlate = {};
let busMarkersNoPlate = [];

export function clearBusMarkerTracking(){
Object.values(busMarkersByPlate).forEach(m => { if(m._busAnimFrame) cancelAnimationFrame(m._busAnimFrame); });
busMarkersByPlate = {};
busMarkersNoPlate = [];
state.focusBusPlate = null;
}

// Realça o ônibus escolhido no mapa e apaga os outros. Sem escolha, todos iguais.
function applyBusFocusStyles(){
const f = state.focusBusPlate;
const style = (m, focused) => {
m.setZIndexOffset(focused ? 1000 : 0);
const e = m.getElement && m.getElement();
if(e) e.style.opacity = (f && !focused) ? "0.4" : "1";
};
Object.entries(busMarkersByPlate).forEach(([plate, m]) => style(m, plate === f));
busMarkersNoPlate.forEach(m => style(m, false));
}

// Toque num ônibus da lista: segue só ele. Outro ônibus troca o foco; o mesmo
// de novo volta à visão geral (todos os ônibus + parada).
export function toggleFocusBus(plate){
if(!plate) return;
state.focusBusPlate = state.focusBusPlate === plate ? null : plate;
setFollowBus(true); // liga o seguimento e zera a chave de enquadramento
fitMapToBusAndStop();
applyBusFocusStyles();
renderBusListOnly();
}

// Dura bem menos que o intervalo de 10s do auto-update (startPolling), pra
// sempre terminar de deslizar com folga antes da próxima leitura chegar —
// não tem por que a animação ainda estar rolando quando o próximo ponto já
// chegou.
const BUS_SLIDE_MS = 2500;

function animateBusMarker(marker, from, to){
if(marker._busAnimFrame) cancelAnimationFrame(marker._busAnimFrame);
const start = performance.now();
function step(now){
const t = Math.min(1, (now - start) / BUS_SLIDE_MS);
// easeOutQuad: começa mais rápido e desacelera no fim — parece mais um
// ônibus de verdade freando/ajustando do que um ponto correndo a
// velocidade constante e parando seco.
const eased = 1 - (1 - t) * (1 - t);
marker.setLatLng([from.lat + (to.lat - from.lat) * eased, from.lng + (to.lng - from.lng) * eased]);
marker._busAnimFrame = t < 1 ? requestAnimationFrame(step) : null;
}
marker._busAnimFrame = requestAnimationFrame(step);
}

function busSvgIcon(){
return L.divIcon({
className: 'bus-pin-marker',
html: `<div style="width:26px;height:26px;background:#D64545;border:2px solid #ffffff;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);">
<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="11" rx="2"/><path d="M3 12h18M7 17v2M17 17v2"/></svg>
</div>`,
iconSize: [26, 26], iconAnchor: [13, 13]
});
}

export async function refreshBusesOnMap(){
try{
const data = await api(`/all/forecast/${state.stopSel.id}/${state.lineSel.patternId}/${CITY}`);
state.buses = (Array.isArray(data) ? data : []).map(b => ({
plate: b.codVehicle, lat: b.latLng && b.latLng.lat, lng: b.latLng && b.latLng.lng,
eta: b.arrivalTime, dest: b.destination
})).filter(b => b.lat && b.lng);
// Mesmo veículo repetido na resposta = um ônibus só. Sem placa, a posição
// e a previsão idênticas fazem o papel de identificador.
state.buses = dedupeBy(state.buses, b => b.plate ? "p:" + b.plate : `l:${b.lat},${b.lng},${b.eta}`);
// O ônibus escolhido saiu da leitura (terminou a viagem, por exemplo): volta à visão geral.
if(state.focusBusPlate && !state.buses.some(b => b.plate === state.focusBusPlate)){
state.focusBusPlate = null;
resetBusFit();
}
if(!busMarkersGroup) return;
// Sem placa não tem como saber se é "o mesmo" veículo da leitura
// anterior — redesenha esses do zero sempre.
busMarkersNoPlate.forEach(m => busMarkersGroup.removeLayer(m));
busMarkersNoPlate = [];
const seenPlates = new Set();
state.buses.forEach(b => {
if(b.plate && busMarkersByPlate[b.plate]){
seenPlates.add(b.plate);
const marker = busMarkersByPlate[b.plate];
const from = marker.getLatLng();
if(from.lat !== b.lat || from.lng !== b.lng){
animateBusMarker(marker, from, { lat: b.lat, lng: b.lng });
}
} else {
const marker = L.marker([b.lat, b.lng], { icon: busSvgIcon() }).addTo(busMarkersGroup);
if(b.plate){ busMarkersByPlate[b.plate] = marker; seenPlates.add(b.plate); }
else { busMarkersNoPlate.push(marker); }
}
});
// Ônibus que sumiram dessa leitura (saíram da linha, por exemplo) — tira
// o marcador e para de rastrear a placa.
Object.keys(busMarkersByPlate).forEach(plate => {
if(seenPlates.has(plate)) return;
const marker = busMarkersByPlate[plate];
if(marker._busAnimFrame) cancelAnimationFrame(marker._busAnimFrame);
busMarkersGroup.removeLayer(marker);
delete busMarkersByPlate[plate];
});
applyBusFocusStyles();
fitMapToBusAndStop();
renderBusListOnly();
}catch(e){ console.error("[BusBus] erro ao atualizar ônibus:", e); }
}

export function renderScheduleHTML(sched){
if(!sched || !sched.partidas || !sched.partidas.length) return `<div class="empty">Sem grade de horário cadastrada pra essa linha.</div>`;
const now = new Date();
const nowMin = now.getHours()*60 + now.getMinutes();
const toMin = t => { const [h,m] = t.split(":").map(Number); return h*60+m; };
let nextIdx = sched.partidas.findIndex(t => toMin(t) >= nowMin);
const pills = sched.partidas.map((t,i) => {
const isNext = i === nextIdx;
return `<span style="display:inline-block;margin:3px 5px 3px 0;padding:6px 11px;border-radius:999px;font-size:12.5px;font-weight:600;
${isNext ? "background:var(--primary);color:#fff;" : "background:var(--bg);color:var(--ink-soft);border:1px solid var(--line);"}">${t}${isNext ? " · próximo" : ""}</span>`;
}).join("");
return `
<div style="font-size:12px;color:var(--ink-soft);margin-bottom:8px;">Primeira partida ${sched.primeiraPartida} · última ${sched.ultimaPartida}</div>
<div>${pills}</div>
${nextIdx === -1 ? `<div style="font-size:12px;color:var(--ink-soft);margin-top:8px;">Já passou do horário de hoje — a primeira partida de amanhã é ${sched.partidas[0]}.</div>` : ""}
`;
}

// Os dois botões do cabeçalho da lista de veículos: grade de horários e ruas da linha.
function lineInfoButtons(){
return `<div class="titleBtns">
<button class="infoBtn" onclick="showScheduleModal(state.lineSel.patternId, state.lineSel.number, ${jsStr(lineFullName(state.lineSel.name, state.lineSel.dest))})" title="Ver grade de horários" aria-label="Ver grade de horários">${clockIcon}</button>
<button class="infoBtn" onclick="showRouteStreetsModal(state.lineSel.busServiceId, state.lineSel.patternId, state.route, state.lineSel.number, ${jsStr(lineFullName(state.lineSel.name, state.lineSel.dest))})" title="Ver ruas desta linha" aria-label="Ver ruas desta linha">i</button>
</div>`;
}

// Grade de horários programados da linha, disponível mesmo com ônibus ao vivo.
export async function showScheduleModal(patternId, lineNumber, lineTitle){
const title = (lineTitle && String(lineTitle).trim()) || lineNumber || "";
openModal(`
<div class="modalHead"><div><div class="modalKicker">Horários da linha</div>${title ? `<h3>${escapeHTML(title)}</h3>` : ""}</div><button class="modalClose" onclick="closeModal()">✕</button></div>
<div id="scheduleModalBody">${statusHTML("Buscando horários…", true)}</div>
`);
const sched = await getDepartureSchedule(patternId);
const body = el("scheduleModalBody");
if(body) body.innerHTML = renderScheduleHTML(sched);
}

// Horários de TODAS as linhas que passam na parada (inclusive as sem ônibus ao
// vivo): a lista vem do cadastro da parada, e cada linha abre a grade de
// partidas dela. São os horários de saída da linha, não a hora exata de
// passagem na parada (a fonte de dados não traz essa).
let stopScheduleList = [];

export async function showStopSchedulesModal(){
const stop = state.stopSel;
if(!stop) return;
openModal(`
<div class="modalHead"><h3>Horários em ${escapeHTML(stop.name)}</h3><button class="modalClose" onclick="closeModal()">✕</button></div>
<div id="stopSchedBody">${statusHTML("Buscando as linhas desta parada…", true)}</div>
`);
const fromRegistry = await fetchScheduledLinesAtStop(stop.id);
const seen = new Set(fromRegistry.map(l => String(l.patternId)));
// Linhas com ônibus ao vivo que o cadastro não listou também entram.
const live = (state.lines || []).filter(l => l.patternId && !seen.has(String(l.patternId)))
.map(l => ({ busServiceId: l.busServiceId, patternId: l.patternId, numero: l.number, name: l.name, dest: l.dest }));
stopScheduleList = fromRegistry.concat(live).sort((a, b) => String(a.numero).localeCompare(String(b.numero), "pt-BR", { numeric: true }));
const body = el("stopSchedBody");
if(!body) return; // modal fechado no meio da espera
if(!stopScheduleList.length){
body.innerHTML = `<div class="empty">Nenhuma linha cadastrada pra essa parada. A fonte de dados não liga linhas a ela; tente outra parada próxima.</div>`;
return;
}
const rows = stopScheduleList.map((l, k) => `
<div class="lineRow" style="margin-bottom:6px;" onclick="toggleStopScheduleRow(${k})" role="button" tabindex="0" aria-expanded="false" id="ssHead-${k}">
<div class="badge">${escapeHTML(l.numero)}</div>
<div class="dest">${escapeHTML(l.name)}${l.dest ? `<br><small style="color:var(--ink-soft);font-weight:400;">${escapeHTML(l.dest)}</small>` : ""}</div>
<div class="chev">›</div>
</div>
<div id="ssRow-${k}" hidden style="margin:0 4px 12px;"></div>`).join("");
body.innerHTML = `<div style="font-size:12px;color:var(--ink-soft);margin-bottom:10px;">${stopScheduleList.length} linha${stopScheduleList.length === 1 ? "" : "s"} passam aqui. Toque numa linha pra ver os horários de saída dela (não é a hora exata de passagem nesta parada).</div>${rows}`;
}

export async function toggleStopScheduleRow(k){
const box = el(`ssRow-${k}`), head = el(`ssHead-${k}`);
const l = stopScheduleList[k];
if(!box || !l) return;
const open = box.hidden;
box.hidden = !open;
if(head) head.setAttribute("aria-expanded", String(open));
if(open && !box.dataset.loaded){
box.innerHTML = statusHTML("Buscando horários…", true);
const sched = await getDepartureSchedule(l.patternId);
box.innerHTML = renderScheduleHTML(sched);
box.dataset.loaded = "1";
}
}

export function renderBusListOnly(){
const secEl = el("busListSection");
if(!secEl) return;
if(state.buses.length){
const busList = state.buses.map(b=>{
const eta = fmtEta(b.eta);
const lineFullName = b.dest ? `${state.lineSel.name} (${b.dest})` : state.lineSel.name;
const canFocus = !!b.plate;
const sel = canFocus && b.plate === state.focusBusPlate;
return `<div class="lineRow ${sel ? 'busSelected' : ''}"${canFocus ? ` onclick="toggleFocusBus(${jsStr(b.plate)})" role="button" tabindex="0" aria-pressed="${sel}"` : ""}>
<div class="badge" style="background:var(--now-soft);color:var(--now);">${busIcon}</div>
<div class="dest">
${escapeHTML(lineFullName)}
<br>
<span class="plateTag">Veículo ${escapeHTML(b.plate || "—")}</span>
</div>
<div class="eta ${eta.cls}">${eta.label}<small>previsão</small></div>
</div>`;
}).join("");
secEl.innerHTML = `
<div class="sectionTitleRow">
<div class="sectionTitle">Veículos nesta linha</div>
${lineInfoButtons()}
</div>
${state.buses.filter(b => b.plate).length > 1 ? `<div class="busHint">${state.focusBusPlate ? "Seguindo só o veículo escolhido. Toque nele de novo pra ver todos." : "Toque num veículo pra acompanhar só ele no mapa."}</div>` : ""}
${busList}
`;
return;
}
secEl.innerHTML = `
<div class="sectionTitleRow">
<div class="sectionTitle">Veículos nesta linha</div>
${lineInfoButtons()}
</div>
<div class="empty" style="padding:24px 20px 10px;">Nenhum ônibus ativo com GPS nesta linha no momento. A lista atualiza sozinha quando algum começar a circular.</div>
<div class="sectionTitle">Horário programado</div>
<div id="scheduleArea">${statusHTML("Buscando horários…", true)}</div>
`;
getDepartureSchedule(state.lineSel.patternId).then(sched => {
const sArea = el("scheduleArea");
if(sArea) sArea.innerHTML = renderScheduleHTML(sched);
});
}

export function startPolling(){ stopPolling(); state.timer = setInterval(refreshBusesOnMap, 10000); }

export function stopPolling(){ if(state.timer) clearInterval(state.timer); state.timer = null; }

// Ao voltar de segundo plano (celular apagado/app em repouso e depois
// reaberto), startPolling()/startLinesPolling() sozinhos NÃO bastam: eles
// armam um novo setInterval, mas o primeiro disparo só acontece 10s depois
// — ou seja, a tela continua mostrando dado velho (ônibus/parada de antes
// de apagar a tela) até esse primeiro tick, o que dava a impressão de "o
// app não atualizou ainda" bem na hora que mais importa (chegando no
// ponto). Por isso, ao voltar, força uma busca imediata ANTES de rearmar
// o timer, em vez de só confiar no próximo ciclo normal de 10s.
document.addEventListener("visibilitychange", () => {
if (document.hidden) { stopPolling(); stopLinesPolling(); }
else {
// O WebView pode ter mudado de tamanho enquanto o app estava em segundo
// plano (o sistema redesenha a área da status bar ao voltar, troca de
// orientação, etc.) sem o Leaflet saber — ele guarda o tamanho do
// container em cache e só recalcula a posição (em pixels) dos
// marcadores quando algo manda ele redesenhar. Sem isso, os pontos no
// mapa (sua localização, paradas, ônibus) continuam desenhados na
// posição do tamanho ANTIGO até o próximo pan/zoom manual — o que
// aparece como os marcadores "escorregando"/ficando desalinhados do
// lugar certo no mapa (reportado puxando o app de volta do repouso,
// parado na Home).
//
// A v1.4.0 já chamava invalidateSize() aqui, mas só UMA vez, na hora
// (síncrono) em que "visibilitychange" dispara — e o bug voltou a
// acontecer (relatado de novo na v1.5.0). O motivo provável: nesse exato
// instante o WebView pode ainda não ter terminado de redesenhar a tela
// de verdade (é um evento do sistema, não uma garantia de que o layout
// já estabilizou) — invalidateSize() lê o tamanho do container NAQUELE
// momento, e se ele ainda não tinha assentado no valor final, o Leaflet
// reprojeta tudo em cima de um tamanho igualmente errado, só que agora
// "confirmado" (daí não corrigir mais sozinho depois). Por isso dá
// certo querer às vezes (telefones mais rápidos, ou quando o layout já
// tinha estabilizado a tempo) e errado na maioria — exatamente o padrão
// relatado. Chamar de novo mais de uma vez, com atraso crescente, é uma
// rede de segurança barata (invalidateSize() não tem efeito colateral
// ruim se o tamanho já estava certo) até cobrir o caso mais lento.
const refreshMapSize = () => { if(leafletMap) leafletMap.invalidateSize(); };
requestAnimationFrame(refreshMapSize);
setTimeout(refreshMapSize, 300);
setTimeout(refreshMapSize, 800);
if (state.view === "map" && state.stopSel && state.lineSel) { refreshBusesOnMap(); startPolling(); }
else if (state.view === "lines" && state.stopSel) { fetchLinesForStop(state.stopSel.id, navToken, { silent: true }); startLinesPolling(); }
}
});
