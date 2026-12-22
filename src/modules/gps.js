// BusBus Experimental Modular (B.E.M.) — módulo "gps.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import { state } from "./state.js";
import { GpsState, isNative } from "./gps-native.js";
import { metersBetween } from "./utils.js";
import { updateMapUserPosition, clearMapUserPosition, updateStopMarkersOnMap } from "./map.js";
import { fetchStopsSilent, fetchWeather, renderGpsNotice } from "./stops.js";

// A posição do app vem SÓ da localização do aparelho (GPS, Wi-Fi e rede móvel do Android; nada de IP, "última posição"
// ou ponto padrão). Sem GPS (desligado, sem permissão ou sem sinal) não há
// posição: some a bolinha azul e a lista de paradas, o mapa só fica onde a
// pessoa o deixou (ver map.js), o app avisa na tela e tenta de novo sozinho.
// Quem não quer ser localizado desliga o GPS do celular.
export const GPS_RETRY_MS = 2500;
let gpsRetryTimer = null;

export function gpsProblemMessage(status = state.gpsStatus){
if(status === "denied") return "O BusBus está sem permissão de localização. Ative nas configurações do aparelho para ver as paradas perto de você.";
if(status === "off") return "A localização do aparelho está desligada. Ligue o GPS para ver as paradas perto de você.";
if(status === "nosignal") return "Ainda sem sinal de GPS. Vá para um lugar aberto; o BusBus tenta de novo sozinho.";
if(status === "unsupported") return "Este aparelho não oferece localização para o BusBus.";
return "";
}

export function startGpsTracking(){
// Se já existe um watch rodando, ele continua valendo — reiniciar aqui
// (clearWatch + watchPosition de novo) descartava o último fix de GPS e
// obrigava o aparelho a adquirir um fix 100% novo do zero (maximumAge: 0),
// o que podia levar vários segundos. Isso é o que deixava a troca de aba
// lenta: a cada navTo('stops') o app jogava fora uma localização boa que
// já tinha.
if(isNative()){ startNative(); return; }
if(state.watchGpsId != null) return;
if(!("geolocation" in navigator)){
handleGpsError({ code: -1 });
return;
}
state.watchGpsId = navigator.geolocation.watchPosition(
pos => onFix(pos, "GPS Vivo"),
err => handleGpsError(err),
// GPS frio leva tempo pro primeiro sinal: timeout folgado, e o watch NUNCA é
// derrubado por falta de sinal (derrubar zerava a busca do GPS a cada tentativa).
{ enableHighAccuracy: true, timeout: 30000, maximumAge: 15000 }
);
// Primeiro ponto rápido pela localização do aparelho via Wi-Fi/rede móvel (não é IP:
// é a localização do Android); o GPS refina assim que responder e passa a mandar.
try{
navigator.geolocation.getCurrentPosition(
pos => { if(!(state.gpsStatus === "ok" && state.locSource === "GPS Vivo")) onFix(pos, "Wi-Fi/rede"); },
() => {},
{ enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
);
}catch(e){}
}

function onFix(pos, source){
clearTimeout(gpsRetryTimer); gpsRetryTimer = null;
clearTimeout(noSignalTimer); noSignalTimer = null;
state.gpsStatus = "ok";
closeGpsModal();
setAndSaveCoord(pos.coords.latitude, pos.coords.longitude, source);
}

// Procura de novo, de verdade: descarta a busca atual (que pode ter nascido com
// o GPS desligado e nunca mais responder) e começa outra. Avisos repetidos do
// Android em sequência (menos de 1,5 s) valem como um só.
let lastRestart = 0;
export function restartGps(){
const now = Date.now();
if(now - lastRestart < 1500 && state.watchGpsId != null) return;
lastRestart = now;
try{ if(state.watchGpsId != null) navigator.geolocation.clearWatch(state.watchGpsId); }catch(e){}
state.watchGpsId = null;
startGpsTracking();
}

// ---- APK (Android): localização nativa, sem passar pelo WebView ----------
// O WebView travava quando o app abria com o GPS desligado e não se recuperava
// ao ligar. O plugin nativo registra GPS + rede uma vez e o Android volta a
// entregar posições sozinho quando a "Localização" liga; aqui só se reage.
let nativeRunning = false;
let nativeStarting = false;
let noSignalTimer = null;
const NO_SIGNAL_MS = 20000;

async function startNative(){
if(nativeRunning || nativeStarting) return;
nativeStarting = true;
try{
let { granted } = await GpsState.checkLocationPermission();
if(!granted) ({ granted } = await GpsState.requestLocationPermission());
if(!granted){ handleGpsError({ code: 1 }); return; }
await GpsState.startWatch();
nativeRunning = true;
const { enabled } = await GpsState.isEnabled();
if(!enabled) handleGpsError({ code: 2 }); else beginSearching();
}catch(e){
console.error("[BusBus] localização nativa falhou:", e);
handleGpsError({ code: 2 });
}finally{ nativeStarting = false; }
}

export function resetNativeGps(){ nativeRunning = false; nativeStarting = false; clearTimeout(noSignalTimer); noSignalTimer = null; } // só pros testes

// GPS ligado e ainda sem posição: mostra "buscando" e, passado um tempo, "sem sinal"
// (a busca continua rodando por baixo; o primeiro ponto limpa o aviso).
export function beginSearching(){
if(state.gpsStatus === "ok") return;
state.gpsStatus = "searching";
closeGpsModal();
renderGpsNotice();
clearTimeout(noSignalTimer);
noSignalTimer = setTimeout(() => { if(state.gpsStatus === "searching") handleGpsError({ code: 3 }); }, NO_SIGNAL_MS);
}

// O Android avisou que a "Localização" ligou.
export async function nativeGpsOn(){
if(!nativeRunning){ startNative(); return; }
beginSearching();
// refaz o registro no Android: com a Localização recém-ligada, garante que as posições voltem a chegar
try{ await GpsState.restartWatch(); }catch(e){ console.error("[BusBus] não reiniciou a busca nativa:", e); }
}

export function onNativePosition(p){
if(!p) return;
const isGps = p.provider === "gps";
// posição de rede só vale até o GPS dar a dele (e não a sobrescreve depois)
if(!isGps && state.gpsStatus === "ok" && state.locSource === "GPS Vivo" && Date.now() - state.locTimestamp < 30000) return;
onFix({ coords: { latitude: p.lat, longitude: p.lng } }, isGps ? "GPS Vivo" : "Wi-Fi/rede");
}

async function nativeRetry(){
if(!nativeRunning){ await startNative(); return; }
const { enabled } = await GpsState.isEnabled();
if(enabled && state.gpsStatus === "off") nativeGpsOn();
if(!enabled && state.gpsStatus !== "off") handleGpsError({ code: 2 });
}

// Só começa busca se não houver nenhuma rodando (volta pra aba, etc.).
export function ensureGps(){
if(state.gpsStatus === "ok" || state.watchGpsId != null) return;
startGpsTracking();
}

// Enquanto o GPS está desligado ou sem permissão, confere de tempos em tempos
// (no APK pergunta ao Android; no navegador tenta uma busca nova).
function armRetry(){
clearTimeout(gpsRetryTimer);
gpsRetryTimer = setTimeout(async () => {
gpsRetryTimer = null;
try{ await (isNative() ? nativeRetry() : startGpsTracking()); }catch(e){}
if(state.gpsStatus === "off" || state.gpsStatus === "denied") armRetry();
}, GPS_RETRY_MS);
}

// code 1 = sem permissão, 2 = GPS desligado/indisponível, 3 = sem sinal a tempo.
// Com um fix recente, um timeout isolado não derruba nada (o watch segue).
// Sem GPS: some a posição (bolinha azul, paradas, clima), avisa na tela e tenta de novo sozinho.
export function handleGpsError(err){
const code = err && err.code;
if(code === 3 && state.coord && state.gpsStatus === "ok") return;
state.gpsStatus = code === 1 ? "denied" : code === 3 ? "nosignal" : code === -1 ? "unsupported" : "off";
// Só GPS desligado ou sem permissão derrubam a busca; "sem sinal" deixa o watch
// rodando (o GPS segue procurando e o primeiro fix limpa o aviso sozinho).
const hard = code === 1 || code === 2;
if(hard){
try{ if(state.watchGpsId != null) navigator.geolocation.clearWatch(state.watchGpsId); }catch(e){}
state.watchGpsId = null;
}
state.coord = null;
state.locTimestamp = 0;
state.stops = [];
state.weather = null; // o clima era da posição antiga; busca de novo quando o GPS voltar
clearMapUserPosition();
updateStopMarkersOnMap();
renderGpsNotice();
if(hard) showGpsModal(state.gpsStatus);
clearTimeout(gpsRetryTimer); gpsRetryTimer = null;
if(hard) armRetry();
}

// Aviso emergente (janela de baixo pra cima, como as outras): uma vez por
// "queda" do GPS; some sozinho quando o GPS volta.
let gpsModalFor = null;
export function showGpsModal(status){
if(gpsModalFor === status) return;
gpsModalFor = status;
const denied = status === "denied";
import("./settings.js").then(({ openModal }) => {
openModal(`
<span id="gpsModalMark"></span>
<div class="modalHead"><h3>${denied ? "Permita a localização" : "Ligue o GPS"}</h3></div>
<div class="aboutText" style="margin-bottom:18px;">${denied
? "Para usar o BusBus, o app precisa da permissão de localização do aparelho. Sem ela não dá para mostrar as paradas perto de você."
: "Para usar o BusBus, o GPS do aparelho precisa estar ligado. Assim que você ligar, o app encontra onde você está."}</div>
<div class="modalBtnRow">
<button class="modalBtnCancel" onclick="closeModal()">Agora não</button>
<button class="modalBtnConfirm" onclick="openGpsSettings()">${denied ? "Abrir ajustes do app" : "Ligar GPS"}</button>
</div>
`);
}).catch(() => {});
}

export function closeGpsModal(){
gpsModalFor = null;
if(document.getElementById("gpsModalMark")) import("./settings.js").then(({ closeModal }) => closeModal()).catch(() => {});
}

export function setAndSaveCoord(lat, lng, sourceName, timestamp = Date.now()){
state.coord = { lat, lng };
state.locSource = sourceName;
state.locTimestamp = timestamp;
if(state.view === "stops"){
updateMapUserPosition();
const now = Date.now();
const movedEnough = !state.lastStopsFetchCoord || metersBetween(state.lastStopsFetchCoord, state.coord) > 40;
const staleEnough = (now - state.lastStopsFetchTs) > 20000;
if(state.stops.length === 0 || movedEnough || staleEnough){
state.lastStopsFetchCoord = { lat, lng };
state.lastStopsFetchTs = now;
fetchStopsSilent();
}
const wMovedEnough = !state.lastWeatherFetchCoord || metersBetween(state.lastWeatherFetchCoord, state.coord) > 2000;
const wStaleEnough = (now - state.lastWeatherFetchTs) > 900000;
if(!state.weather || wMovedEnough || wStaleEnough){
state.lastWeatherFetchCoord = { lat, lng };
state.lastWeatherFetchTs = now;
fetchWeather(lat, lng);
}
}
}
