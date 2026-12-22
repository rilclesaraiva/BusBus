// BusBus Experimental Modular (B.E.M.) — módulo "gps-state.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE
//
// Estado do GPS do aparelho em tempo real. No Android (APK) um plugin
// próprio (GpsStatePlugin.java) avisa na hora quando a chave "Localização"
// liga ou desliga; no navegador/PWA só dá pra reagir à permissão e a quando
// a aba volta a ficar visível. Ligou: o app procura a posição na hora.
// Desligou: aparece o aviso. O plugin só diz "ligado/desligado", nunca posição.

import { Capacitor, registerPlugin } from "@capacitor/core";
import { state } from "./state.js";
import { ensureGps, restartGps, handleGpsError, setGpsRetryHandler } from "./gps.js";

const GpsState = registerPlugin("GpsState");
const isNative = () => { try{ return Capacitor.isNativePlatform(); }catch(e){ return false; } };

let lastEnabled = null;

export function applyGpsEnabled(enabled){
const was = lastEnabled;
lastEnabled = enabled;
if(enabled){
if(state.gpsStatus === "ok") return;
// Ligou (estava desligado) ou não há busca rodando: procura de novo na hora,
// descartando qualquer busca que tenha nascido com o GPS desligado (ficaria
// pendente e nunca responderia). Já ligado e com busca rodando (só "sem sinal"):
// deixa o GPS continuar procurando, sem reiniciar.
if(was === false || state.watchGpsId == null) restartGps();
} else {
handleGpsError({ code: 2 });
}
}

export async function recheckGps(){
if(!isNative()) return;
try{
const { enabled } = await GpsState.isEnabled();
applyGpsEnabled(enabled);
}catch(e){ console.error("[BusBus] não consegui ler o estado do GPS:", e); }
}

export function openGpsSettings(){
if(!isNative()) return;
const fn = state.gpsStatus === "denied" ? "openAppSettings" : "openLocationSettings";
try{ GpsState[fn](); }catch(e){ console.error("[BusBus] não abriu as configurações:", e); }
}

export async function initGpsState(){
if(isNative()){
try{
GpsState.addListener("gpsChanged", ({ enabled }) => applyGpsEnabled(enabled));
const { App } = await import("@capacitor/app");
// voltando das configurações (GPS ou permissão), confere de novo
App.addListener("appStateChange", ({ isActive }) => { if(isActive) recheckGps(); });
// com o GPS fora, em vez de abrir buscas novas, pergunta ao Android se ele ligou
setGpsRetryHandler(recheckGps);
await recheckGps();
}catch(e){ console.error("[BusBus] estado do GPS indisponível:", e); }
return;
}
try{
document.addEventListener("visibilitychange", () => { if(!document.hidden) ensureGps(); });
if(navigator.permissions && navigator.permissions.query){
const st = await navigator.permissions.query({ name: "geolocation" });
st.onchange = () => { if(st.state === "granted") restartGps(); else handleGpsError({ code: 1 }); };
}
}catch(e){}
}
