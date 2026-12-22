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
import { restartGps, handleGpsError } from "./gps.js";

const GpsState = registerPlugin("GpsState");
const isNative = () => { try{ return Capacitor.isNativePlatform(); }catch(e){ return false; } };

export function applyGpsEnabled(enabled){
if(enabled){
if(state.gpsStatus !== "ok") restartGps(); // ligou: procura a posição imediatamente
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
App.addListener("appStateChange", ({ isActive }) => { if(isActive){ recheckGps(); if(state.gpsStatus !== "ok") restartGps(); } });
await recheckGps();
}catch(e){ console.error("[BusBus] estado do GPS indisponível:", e); }
return;
}
try{
document.addEventListener("visibilitychange", () => { if(!document.hidden && state.gpsStatus !== "ok") restartGps(); });
if(navigator.permissions && navigator.permissions.query){
const st = await navigator.permissions.query({ name: "geolocation" });
st.onchange = () => { if(st.state === "granted") restartGps(); else handleGpsError({ code: 1 }); };
}
}catch(e){}
}
