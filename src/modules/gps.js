// BusBus Experimental Modular (B.E.M.) — módulo "gps.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE

import { state } from "./state.js";
import { metersBetween } from "./utils.js";
import { updateMapUserPosition, clearMapUserPosition } from "./map.js";
import { fetchStopsSilent, fetchWeather, renderGpsNotice } from "./stops.js";

// A posição do app vem SÓ do GPS do aparelho. Sem GPS (desligado, sem
// permissão ou sem sinal) não há posição: nada de "última conhecida", IP ou
// ponto padrão — o app avisa na tela e tenta de novo sozinho. Quem não quer
// ser localizado desliga o GPS do celular.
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
state.gpsStatus = "ok";
setAndSaveCoord(pos.coords.latitude, pos.coords.longitude, "GPS Vivo");
},
err => handleGpsError(err),
{ enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
);
}

// code 1 = sem permissão, 2 = GPS desligado/indisponível, 3 = sem sinal a tempo.
// Com um fix recente, um timeout isolado não derruba a posição (o watch segue).
export function handleGpsError(err){
const code = err && err.code;
if(code === 3 && state.coord) return;
state.gpsStatus = code === 1 ? "denied" : code === 3 ? "nosignal" : code === -1 ? "unsupported" : "off";
try{ if(state.watchGpsId != null) navigator.geolocation.clearWatch(state.watchGpsId); }catch(e){}
state.watchGpsId = null;
state.coord = null;
state.locTimestamp = 0;
state.stops = [];
state.weather = null; // o clima era da posição antiga; busca de novo quando o GPS voltar
clearMapUserPosition();
renderGpsNotice();
clearTimeout(gpsRetryTimer);
if(code !== -1) gpsRetryTimer = setTimeout(() => { gpsRetryTimer = null; startGpsTracking(); }, GPS_RETRY_MS);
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
