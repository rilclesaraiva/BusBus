// BusBus Experimental Modular (B.E.M.) — módulo "map.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import L from "leaflet";
import { state } from "./state.js";
import { effectiveMapIsDark, routeLineColor } from "./state.js";
import { el } from "./utils.js";
import { prefersReducedMotion } from "./a11y.js";
import { metersBetween } from "./utils.js";
// Importação circular de propósito: o marcador de uma parada, desenhado
// aqui no mapa, precisa abrir a tela de linhas daquela parada ao ser
// tocado. Módulos ES lidam bem com isso desde que a chamada só aconteça
// dentro de uma função (como este callback de clique), nunca no topo do
// módulo — nesse ponto os dois módulos já terminaram de carregar.
import { selectStop, clearBusMarkerTracking } from "./stops.js";

export let leafletMap = null;

export let userMarker = null;

export let stopMarkersGroup = null;

export let busMarkersGroup = null;

export let initialCenterSet = false;

export function addBaseMapLayers(map){
const dark = effectiveMapIsDark();
const layer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
maxZoom: 19
}).addTo(map);
const applyDarkFilter = () => {
const pane = map.getPane("tilePane");
if(pane) pane.style.filter = dark ? "invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9)" : "";
};
// A caixa de carregamento da home (#mapLoadingOverlay, montada em
// renderStopsScreenStructure) fica por cima do #mapContainer até aqui — o
// Leaflet toma conta do container na hora (síncrono), mas os ladrilhos do
// OpenStreetMap ainda levam um tempo pra baixar da rede, e até lá só dava
// pra ver o fundo cinza vazio. O "load" do tileLayer dispara quando os
// ladrilhos visíveis terminaram (sucesso ou erro); o setTimeout é só uma
// rede de segurança pra não deixar a caixa presa pra sempre se a conexão
// cair bem no meio do carregamento.
const hideMapLoadingOverlay = () => { const o = el("mapLoadingOverlay"); if(o) o.remove(); };
if(layer && typeof layer.on === "function"){
layer.on("load", () => { applyDarkFilter(); hideMapLoadingOverlay(); });
} else {
hideMapLoadingOverlay();
}
applyDarkFilter();
setTimeout(hideMapLoadingOverlay, 6000);
}

export function destroyLeafletMap(){
if(leafletMap){
leafletMap.remove();
leafletMap = null;
userMarker = null;
stopMarkersGroup = null;
busMarkersGroup = null;
initialCenterSet = false;
}
}

const MAP_VIEW_KEY = "busbus_map_view";

function persistMapView(){
try{
if(!leafletMap || state.view !== "stops") return; // só a vista da Home (os mapas de linha/ônibus não contam)
const c = leafletMap.getCenter();
localStorage.setItem(MAP_VIEW_KEY, JSON.stringify({ lat: c.lat, lng: c.lng, zoom: leafletMap.getZoom() }));
}catch(e){}
}

export function loadSavedMapView(){
try{
const v = JSON.parse(localStorage.getItem(MAP_VIEW_KEY) || "null");
if(v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && Number.isFinite(v.zoom)) return { center: [v.lat, v.lng], zoom: v.zoom };
}catch(e){}
return null;
}

export function initLeafletMapOnce(){
const mapEl = el("mapContainer");
if(!mapEl || leafletMap) return;
// Sem GPS, o mapa abre onde a pessoa o deixou da última vez (vista guardada
// no aparelho); só na primeira vez de todas cai no centro de Belém. Isso é a
// vista do mapa, não a posição da pessoa: não aparece bolinha nem paradas.
const savedView = state.coord ? null : loadSavedMapView();
const defaultCenter = state.coord ? [state.coord.lat, state.coord.lng] : (savedView ? savedView.center : [-1.4558, -48.4902]);
const keepPrevView = state.lastMapView && (Date.now() - state.lastMapInteractionTs < 18000);
const center = keepPrevView ? state.lastMapView.center : defaultCenter;
const zoom = keepPrevView ? state.lastMapView.zoom : (savedView ? savedView.zoom : 16);
leafletMap = L.map('mapContainer', {
zoomControl: false, attributionControl: false, zoomAnimation: !prefersReducedMotion(), fadeAnimation: !prefersReducedMotion(), markerZoomAnimation: !prefersReducedMotion(), rotate: state.rotationEnabled, rotateControl: false,
touchRotate: state.rotationEnabled, bearing: keepPrevView ? (state.lastMapView.bearing || 0) : 0
}).setView(center, zoom);
addBaseMapLayers(leafletMap);
if(keepPrevView) initialCenterSet = true; // não deixa o próximo fix de GPS recentralizar e perder o enquadramento restaurado
leafletMap.on('rotate', () => updateCompassIcon());
const saveMapView = () => {
state.lastMapView = {
center: leafletMap.getCenter(), zoom: leafletMap.getZoom(),
bearing: (typeof leafletMap.getBearing === "function") ? leafletMap.getBearing() : 0
};
state.lastMapInteractionTs = Date.now();
};
leafletMap.on('zoomend dragend rotate', saveMapView);
leafletMap.on('moveend', persistMapView);
// Só um arrasto feito pela pessoa (dragstart) desliga o seguimento; os
// movimentos do próprio app (panTo/flyTo) não disparam esse evento.
leafletMap.on('dragstart', () => setFollowUser(false));
watchPinchPan(leafletMap, () => setFollowUser(false));
// A bolinha azul só existe com posição real do GPS (nunca no centro do mapa).
ensureUserMarker();
leafletMap.on('zoomend moveend', updateUserMarkerOverlap);
stopMarkersGroup = L.layerGroup().addTo(leafletMap);
if(state.stops.length > 0) updateStopMarkersOnMap();
}

const userSvgIcon = () => L.divIcon({
className: 'user-pin-marker',
html: `<div style="width:18px;height:18px;background:#2563eb;border:3px solid #ffffff;border-radius:50%;box-shadow:0 0 10px rgba(37,99,235,0.7);"></div>`,
iconSize: [18, 18], iconAnchor: [9, 9]
});

// interactive:false deixa o toque passar pra parada que estiver embaixo;
// zIndexOffset alto mantém a bolinha sempre acima das paradas (que ficam
// semitransparente só quando coincidem, ver updateUserMarkerOverlap).
function ensureUserMarker(){
if(userMarker || !leafletMap || !state.coord) return;
userMarker = L.marker([state.coord.lat, state.coord.lng], { icon: userSvgIcon(), interactive: false, keyboard: false, zIndexOffset: 100000 }).addTo(leafletMap);
}

// GPS perdido: a bolinha azul some (não fica uma posição velha no mapa).
export function clearMapUserPosition(){
try{ if(userMarker){ userMarker.remove(); userMarker = null; } }catch(e){}
}

export function updateMapUserPosition(){
try{
if(!leafletMap && state.view === "stops") initLeafletMapOnce();
ensureUserMarker();
if(userMarker && state.coord){
userMarker.setLatLng([state.coord.lat, state.coord.lng]);
updateUserMarkerOverlap();
if(!initialCenterSet && leafletMap){
leafletMap.setView([state.coord.lat, state.coord.lng], 16);
if(state.locSource === "GPS Vivo") initialCenterSet = true;
} else if(leafletMap && state.followUserEnabled && state.locSource === "GPS Vivo" && Date.now() > followPauseUntil){
// Seguimento automático: a cada novo fix de GPS o mapa acompanha a
// pessoa, sem mexer no zoom. Ignora deslocamentos de poucos metros (ruído).
if(metersBetween(leafletMap.getCenter(), state.coord) > 3){
leafletMap.panTo([state.coord.lat, state.coord.lng], { animate: true, duration: 0.6 });
}
}
}
}catch(e){ console.error("[BusBus] mapa indisponível:", e); }
}

// Seguimento do ônibus (telas de GPS ao vivo de uma linha): mesmo
// comportamento do seguimento do usuário na Home — arrastar o mapa desliga,
// e só o botão "Seguir ônibus" liga de novo.
// Pinça (zoom com dois dedos) que também arrasta: o Leaflet não dispara
// dragstart nesse gesto, então o seguimento automático não desligava. Aqui
// acompanhamos o ponto médio dos dois dedos; se ele andar mais que o limite,
// a pessoa moveu o mapa e chamamos onPan (o zoom parado no lugar não conta).
const PINCH_PAN_SLOP = 12;
function watchPinchPan(map, onPan){
const c = map.getContainer();
let start = null;
const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
c.addEventListener("touchstart", (e) => { start = e.touches.length === 2 ? mid(e.touches) : null; }, { passive: true });
c.addEventListener("touchmove", (e) => {
if(!start || e.touches.length !== 2) return;
const m = mid(e.touches);
if(Math.hypot(m.x - start.x, m.y - start.y) > PINCH_PAN_SLOP){ start = null; onPan(); }
}, { passive: true });
const end = (e) => { if(e.touches.length < 2) start = null; };
c.addEventListener("touchend", end, { passive: true });
c.addEventListener("touchcancel", end, { passive: true });
}

export function setFollowBus(on){
state.followBusEnabled = on;
if(on) resetBusFit();
const btn = el("followBusBtn");
if(btn) btn.classList.toggle("followActive", on);
}

// Liga/desliga o seguimento do usuário e acende o botão de localização
// enquanto ele estiver ligado.
let followPauseUntil = 0;
export function setFollowUser(on){
state.followUserEnabled = on;
const btn = el("locateBtn");
if(btn) btn.classList.toggle("followActive", on);
}

export function recenterMap(){
setFollowUser(true);
followPauseUntil = Date.now() + 900; // deixa o flyTo terminar sem um panTo de GPS no meio
if(leafletMap && state.coord){
leafletMap.flyTo([state.coord.lat, state.coord.lng], leafletMap.getZoom(), { duration: 0.6 });
}
}

// "map" é opcional e serve só pro mapa de visão geral do planejador de
// rota (tripMap, em trip-planner.js), que é uma instância Leaflet
// separada do "leafletMap" global daqui — Home e GPS ao vivo de uma linha
// usam o mesmo #mapContainer/leafletMap, então pra eles o padrão (sem
// argumento) já resolve.
export function resetOrientation(map = leafletMap){
if(map && typeof map.setBearing === "function"){
map.setBearing(0);
}
}

export function updateCompassIcon(map = leafletMap, btnId = "compassBtn"){
const btn = el(btnId);
if(!btn || !map) return;
const bearing = (typeof map.getBearing === "function") ? map.getBearing() : 0;
const svg = btn.querySelector("svg");
if(svg) svg.style.transform = `rotate(${-bearing}deg)`;
btn.classList.toggle("off", Math.abs(bearing % 360) < 0.5);
}

// Bolinha azul do usuário fica levemente transparente quando está em cima de
// uma parada (centro da bolinha a menos de 16px do centro da parada),
// pra parada continuar visível. O toque já passa direto (interactive:false).
export function updateUserMarkerOverlap(){
if(!leafletMap || !userMarker) return;
try{
const u = leafletMap.latLngToContainerPoint(userMarker.getLatLng());
const over = state.stops.some(s => {
if(!s.lat || !s.lng) return false;
const p = leafletMap.latLngToContainerPoint([s.lat, s.lng]);
return Math.hypot(p.x - u.x, p.y - u.y) < 16;
});
userMarker.setOpacity(over ? 0.7 : 1);
}catch(e){ /* mapa em transição: tenta de novo no próximo evento */ }
}

export function updateStopMarkersOnMap(){
if(!stopMarkersGroup) return;
stopMarkersGroup.clearLayers();
state.stops.forEach(s => {
if(s.lat && s.lng){
const stopSvgIcon = L.divIcon({
className: 'stop-pin-marker',
html: `<div style="width:24px;height:24px;background:#1E6B4E;border:2px solid #ffffff;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer;">
<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s7-7.5 7-12.5A7 7 0 0 0 5 9.5C5 14.5 12 22 12 22Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
</div>`,
iconSize: [24, 24], iconAnchor: [12, 12]
});
const marker = L.marker([s.lat, s.lng], { icon: stopSvgIcon });
marker.on('click', () => selectStop(s.id));
stopMarkersGroup.addLayer(marker);
}
});
updateUserMarkerOverlap();
}

export function focusStopOnMap(lat, lng){
if(leafletMap && lat && lng){
setFollowUser(false); // a pessoa foi olhar outra parada: não puxa o mapa de volta no próximo GPS
leafletMap.flyTo([lat, lng], 17, { duration: 0.8 });
}
}

// "allPatterns" (opcional) é a lista completa de trajetos dessa linha — tipo
// vem direto de /pattern/{busServiceId}/{cidade}. Quando passado, a gente
// desenha os OUTROS sentidos da linha também, com a mesma linha normal do
// sentido selecionado — assim dá pra ver o trajeto "fechando", ida e volta
// ao mesmo tempo, em vez de só metade do circuito. (Chegamos a diferenciar
// sólido/tracejado por sentido com ônibus ao vivo, mas voltamos atrás: sem
// saber com certeza qual sentido está realmente ativo o tempo todo, a
// distinção criava mais confusão do que ajudava — melhor os dois sempre
// iguais.)
export function initLineRouteMap(allPatterns, selectedPatternId){
const mapEl = el("mapContainer");
if(!mapEl) return;
resetBusFit();
leafletMap = L.map('mapContainer', {
zoomControl: false, attributionControl: false, zoomAnimation: !prefersReducedMotion(), fadeAnimation: !prefersReducedMotion(), markerZoomAnimation: !prefersReducedMotion(), rotate: state.rotationEnabled, rotateControl: false,
touchRotate: state.rotationEnabled, bearing: 0
});
addBaseMapLayers(leafletMap);
// Mesmo botão/ícone de bússola da Home (updateCompassIcon olha o
// #compassBtn que a tela atual tiver renderizado em followBtnHTML, em
// stops.js) — faltava ligar esse mapa (GPS ao vivo de uma linha) ao
// evento de rotação, por isso o botão não reagia nem aparecia certo aqui.
leafletMap.on('rotate', () => updateCompassIcon());
// Arrasto feito pela pessoa desliga o "Seguir ônibus" (os movimentos do
// próprio app, flyToBounds/fitBounds, não disparam dragstart).
leafletMap.on('dragstart', () => setFollowBus(false));
watchPinchPan(leafletMap, () => setFollowBus(false));
// Setinhas de sentido ficam num painel próprio, acima do traçado (overlayPane,
// 400) e ABAIXO de todos os marcadores (markerPane, 600): assim nunca cobrem
// parada, ônibus nem a bolinha de localização, qualquer que seja a latitude.
leafletMap.createPane("arrowPane").style.zIndex = 450;
busMarkersGroup = L.layerGroup().addTo(leafletMap);
// Zera o rastreamento de marcadores de ônibus (busMarkersByPlate, em
// stops.js) toda vez que uma tela de GPS de linha nova é montada — sem
// isso, a primeira leitura dessa linha nova poderia comparar com um
// marcador de uma linha/tela ANTERIOR (já removida desse mapa) e tentar
// deslizar algo que não existe mais aqui.
clearBusMarkerTracking();
const otherPatterns = (Array.isArray(allPatterns) ? allPatterns : [])
.filter(p => String(p.id) !== String(selectedPatternId) && Array.isArray(p.polyLine) && p.polyLine.length > 1);
const allBoundsLatLngs = [];
const lineStyle = { color: routeLineColor(), weight: 5, opacity: 0.8 };
// Setinhas de sentido: fazem parte do desenho do traçado em si — a ordem
// dos pontos já vem certa da API —, não de qual sentido está em destaque
// nem de qual parada foi escolhida. Por isso valem pros dois sentidos
// (iguais ao resto da linha, nem sólido/tracejado diferencia um do outro
// — ver comentário acima).
//
// Só a POSIÇÃO de cada setinha é calculada aqui (geometria pura, barata)
// — os marcadores de verdade só nascem sob demanda, em renderVisibleArrows,
// e só pros pontos que estão dentro da área visível do mapa no momento.
// Antes todas as setinhas do traçado inteiro eram criadas de uma vez (só a
// CAMADA ficava escondida em visão geral) — resolvia a poluição visual, mas
// de perto, numa linha longa, ainda existiam centenas de marcadores no DOM
// o tempo todo, mesmo fora da tela, e isso é o que seguia pesando e
// travando enquanto a pessoa navegava sem soltar o zoom.
const ARROWS_MIN_ZOOM = 15;
const allArrowPoints = [
...otherPatterns.flatMap(p => computeDirectionArrowPoints(p.polyLine)),
...(state.route && state.route.length > 0 ? computeDirectionArrowPoints(state.route) : [])
];
const arrowsGroup = L.layerGroup();
const arrowColor = routeLineColor();
const renderVisibleArrows = () => {
if(!leafletMap) return;
arrowsGroup.clearLayers();
if(leafletMap.getZoom() < ARROWS_MIN_ZOOM){
if(leafletMap.hasLayer(arrowsGroup)) leafletMap.removeLayer(arrowsGroup);
return;
}
if(!leafletMap.hasLayer(arrowsGroup)) arrowsGroup.addTo(leafletMap);
// Uma margem de sobra (25%) em volta da área visível, pra setinha não
// "piscar" sumindo e voltando bem na borda da tela a cada pan pequeno.
const bounds = leafletMap.getBounds().pad(0.25);
allArrowPoints.forEach(pt => {
if(!bounds.contains([pt.lat, pt.lng])) return;
arrowsGroup.addLayer(buildArrowMarker(pt.lat, pt.lng, pt.bearing, arrowColor));
});
};
leafletMap.on('zoomend moveend', renderVisibleArrows);
otherPatterns.forEach(p => {
const latLngs = p.polyLine.map(pt => [pt.lat, pt.lng]);
L.polyline(latLngs, lineStyle).addTo(leafletMap);
allBoundsLatLngs.push(...latLngs);
});
if(state.route && state.route.length > 0){
const latLngs = state.route.map(p => [p.lat, p.lng]);
const routePoly = L.polyline(latLngs, lineStyle).addTo(leafletMap);
allBoundsLatLngs.push(...latLngs);
leafletMap.fitBounds(L.latLngBounds(allBoundsLatLngs.length ? allBoundsLatLngs : routePoly.getBounds()), { padding: [20, 20] });
} else {
leafletMap.setView([-1.4558, -48.4902], 14);
}
renderVisibleArrows();
if(state.stopSel && state.stopSel.lat){
const stopTargetIcon = L.divIcon({
className: 'target-stop-pin',
html: `<div style="width:20px;height:20px;background:#1E6B4E;border:3px solid #ffffff;border-radius:50%;box-shadow:0 0 8px rgba(0,0,0,0.4);"></div>`,
iconSize: [20, 20], iconAnchor: [10, 10]
});
L.marker([state.stopSel.lat, state.stopSel.lng], { icon: stopTargetIcon }).addTo(leafletMap);
}
}

// Direção do trecho entre dois pontos do traçado (ordem já garantida pela
// API — início ao fim), em graus, 0 = norte, sentido horário. Mesma fórmula
// que a antiga getBusBearing() usava (removida de stops.js), só que aqui
// aplicada a dois pontos FIXOS do traçado, não à posição instantânea (e por
// natureza incerta) de um ônibus em movimento.
function bearingBetween(from, to){
const lat1 = from.lat * Math.PI / 180, lat2 = to.lat * Math.PI / 180;
const dLng = (to.lng - from.lng) * Math.PI / 180;
const y = Math.sin(dLng) * Math.cos(lat2);
const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

// Calcula AS POSIÇÕES das setinhas de sentido ao longo de um traçado, tipo
// as da 99 na polilinha da moto — usando a ordem (já conhecida, vinda da
// API) dos pontos do traçado em si, não a direção instantânea de um ônibus,
// que é sempre um chute. "points" precisa estar na ordem início → fim.
// Só geometria aqui (sem criar L.marker nenhum) — fica barato rodar pra um
// traçado inteiro de uma vez só; quem decide QUAIS pontos viram marcador de
// verdade na tela é renderVisibleArrows, em initLineRouteMap.
function computeDirectionArrowPoints(points){
if(!Array.isArray(points) || points.length < 2) return [];
const STEP_METERS = 150; // espaçamento entre setinhas — perto o bastante pra guiar, sem poluir o traçado
const result = [];
let traveled = 0; // distância andada desde o início do traçado, somando segmento a segmento
let nextArrowAt = STEP_METERS; // só a primeira seta já nasce um pouco adiante do início, não bem na primeira parada
for(let i = 0; i < points.length - 1; i++){
const from = points[i], to = points[i + 1];
const segDist = metersBetween(from, to);
if(!segDist || segDist <= 0) continue;
const segStart = traveled, segEnd = traveled + segDist;
// Um segmento longo pode precisar de mais de uma seta — por isso "while", não "if"
while(nextArrowAt <= segEnd){
const t = (nextArrowAt - segStart) / segDist;
result.push({
lat: from.lat + (to.lat - from.lat) * t,
lng: from.lng + (to.lng - from.lng) * t,
bearing: bearingBetween(from, to)
});
nextArrowAt += STEP_METERS;
}
traveled = segEnd;
}
return result;
}

// Cria o L.marker de UMA setinha de sentido — só é chamado pros pontos que
// já passaram pelo filtro de "está dentro da área visível do mapa" (ver
// renderVisibleArrows em initLineRouteMap), nunca pro traçado inteiro de
// uma vez.
function buildArrowMarker(lat, lng, bearing, color){
const arrowIcon = L.divIcon({
className: 'route-direction-arrow',
html: `<div style="width:12px;height:12px;transform:rotate(${bearing}deg);display:flex;align-items:center;justify-content:center;"><svg width="11" height="11" viewBox="0 0 11 11"><path d="M5.5 0 L10 9.5 L5.5 7.2 L1 9.5 Z" fill="${color}" stroke="#ffffff" stroke-width="0.6"/></svg></div>`,
iconSize: [12, 12], iconAnchor: [6, 6]
});
// interactive/keyboard desligados: são só indicação visual, não devem
// roubar cliques das paradas nem entrar na ordem de tabulação
return L.marker([lat, lng], { icon: arrowIcon, interactive: false, keyboard: false, pane: "arrowPane" });
}

// Chave do último enquadramento (parada + ônibus + zoom). Se nada mudou desde
// o último, não reenquadra: refazer o flyToBounds a cada leitura com o ônibus
// parado fazia o mapa dar uma tremidinha à toa.
let lastFitKey = null;
export function resetBusFit(){ lastFitKey = null; }

export function fitMapToBusAndStop(){
if(!leafletMap || !state.followBusEnabled) return;
// Com um ônibus escolhido na lista, só ele (e a parada) entra no enquadramento.
const list = state.focusBusPlate ? state.buses.filter(b => b.plate === state.focusBusPlate) : state.buses;
if(!list.length || !state.stopSel || !state.stopSel.lat) return;
try{
const bounds = L.latLngBounds([[state.stopSel.lat, state.stopSel.lng]]);
let minDist = Infinity;
list.forEach(b => {
bounds.extend([b.lat, b.lng]);
const d = metersBetween(state.stopSel, b);
if(d < minDist) minDist = d;
});
const maxZoom = minDist < 250 ? 18 : (minDist < 800 ? 17 : 15.5);
const key = [maxZoom, state.stopSel.lat, state.stopSel.lng, ...list.flatMap(b => [b.lat, b.lng])].join("|");
if(key === lastFitKey) return;
lastFitKey = key;
if(typeof leafletMap.flyToBounds === "function"){
leafletMap.flyToBounds(bounds, { padding: [50, 50], maxZoom, duration: 0.9 });
} else {
leafletMap.fitBounds(bounds, { padding: [50, 50], maxZoom });
}
}catch(e){ /* sem mapa ainda (ex.: tela recém trocada) — ignora */ }
}

