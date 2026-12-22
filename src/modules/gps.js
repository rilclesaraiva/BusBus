// BusBus Experimental Modular (B.E.M.) — módulo "gps.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import { state } from "./state.js";
import { metersBetween } from "./utils.js";
import { updateMapUserPosition, clearMapUserPosition, updateStopMarkersOnMap } from "./map.js";
import { fetchStopsSilent, fetchWeather, renderGpsNotice } from "./stops.js";

// A posição do app vem SÓ da localização do aparelho (GPS, Wi-Fi e rede móvel do Android; nada de IP, "última posição"
// ou ponto padrão). Sem GPS (desligado, sem permissão ou sem sinal) não há
// posição: some a bolinha azul e a lista de paradas, o mapa só fica onde a
// pessoa o deixou (ver map.js), o app avisa na tela e tenta de novo sozinho.
// Quem não quer ser localizado desliga o GPS do celular.
export const GPS_RETRY_MS = 5000;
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
state.gpsStatus = "ok";
closeGpsModal();
setAndSaveCoord(pos.coords.latitude, pos.coords.longitude, source);
}

// Liga/volta do GPS ou permissão: só procura de novo se não houver busca rodando
// (vários avisos seguidos do Android não reiniciam nada).
export function ensureGps(){
if(state.gpsStatus === "ok" || state.watchGpsId != null) return;
startGpsTracking();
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
if(hard) gpsRetryTimer = setTimeout(() => { gpsRetryTimer = null; startGpsTracking(); }, GPS_RETRY_MS);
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
