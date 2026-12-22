// BusBus Experimental Modular (B.E.M.) — módulo "gps.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import { state } from "./state.js";
import { metersBetween } from "./utils.js";
import { updateMapUserPosition, clearMapUserPosition } from "./map.js";
import { fetchStopsSilent, fetchWeather, renderGpsNotice, clearGpsNotice } from "./stops.js";

// A posição do app vem SÓ do GPS do aparelho (nada de IP nem ponto padrão).
// Sem GPS (desligado, sem permissão ou sem sinal) o app mantém a última
// posição que o próprio GPS deu, avisa na tela e tenta de novo sozinho.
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
if(state.watchGpsId) return;
if(!("geolocation" in navigator)){
handleGpsError({ code: -1 });
return;
}
state.watchGpsId = navigator.geolocation.watchPosition(
pos => {
clearTimeout(gpsRetryTimer); gpsRetryTimer = null;
if(state.gpsStatus !== "ok") clearGpsNotice();
state.gpsStatus = "ok";
closeGpsModal();
setAndSaveCoord(pos.coords.latitude, pos.coords.longitude, "GPS Vivo");
},
err => handleGpsError(err),
{ enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
);
}

// Reinicia a procura de posição (GPS acabou de ser ligado, a permissão foi
// dada ou a pessoa voltou pro app): descarta um watch que ficou preso.
export function restartGps(){
clearTimeout(gpsRetryTimer); gpsRetryTimer = null;
try{ if(state.watchGpsId != null) navigator.geolocation.clearWatch(state.watchGpsId); }catch(e){}
state.watchGpsId = null;
startGpsTracking();
}

// code 1 = sem permissão, 2 = GPS desligado/indisponível, 3 = sem sinal a tempo.
// Com um fix recente, um timeout isolado não derruba nada (o watch segue).
// Sem GPS, o app mantém a última posição que o GPS deu (se houver) — a bolinha
// e as paradas ficam onde estavam —, avisa na tela e tenta de novo sozinho.
export function handleGpsError(err){
const code = err && err.code;
if(code === 3 && state.coord && state.gpsStatus === "ok") return;
state.gpsStatus = code === 1 ? "denied" : code === 3 ? "nosignal" : code === -1 ? "unsupported" : "off";
try{ if(state.watchGpsId != null) navigator.geolocation.clearWatch(state.watchGpsId); }catch(e){}
state.watchGpsId = null;
if(state.coord) state.locSource = "Última Conhecida";
renderGpsNotice();
if(code === 1 || code === 2) showGpsModal(state.gpsStatus);
clearTimeout(gpsRetryTimer);
if(code !== -1) gpsRetryTimer = setTimeout(() => { gpsRetryTimer = null; startGpsTracking(); }, GPS_RETRY_MS);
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
// Guarda só posições que vieram do GPS: serve de "última posição" se o GPS for desligado.
if(sourceName === "GPS Vivo"){ try{ localStorage.setItem("busbus_last_coord", JSON.stringify({ lat, lng, time: timestamp })); }catch(e){} }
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
