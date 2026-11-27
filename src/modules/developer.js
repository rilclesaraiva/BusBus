// BusBus Experimental Modular (B.E.M.) — módulo "developer.js"
// Copyright (C) 2026 rilclesaraiva — licenciado sob GNU GPLv3.
// Texto completo: https://github.com/rilclesaraiva/BusBus/blob/main/LICENSE
//
// Foto do desenvolvedor na tela Sobre. A foto guardada aparece na hora; o
// GitHub só é consultado no máximo uma vez por semana, com ETag (resposta 304
// não baixa a imagem de novo). Sem foto guardada e com falha, tenta de novo
// em 10 minutos. A foto é só cache: se sumir, volta sozinha na próxima consulta.

import { fetchWithTimeout } from "./utils.js";

export const DEV_USER = "rilclesaraiva";
const USER_API = `https://api.github.com/users/${DEV_USER}`;
const K_PHOTO = "busbus_dev_photo";
const K_ETAG = "busbus_dev_photo_etag";
const K_CHECKED = "busbus_dev_photo_checked_at";
export const PHOTO_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const PHOTO_RETRY_MS = 10 * 60 * 1000;

function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }

// Decide se é hora de consultar o GitHub. checkedAt: ms da última consulta
// que o GitHub respondeu (ou da última falha, sem foto guardada).
export function shouldRefreshPhoto(hasPhoto, checkedAt, now){
  const last = Number(checkedAt) || 0;
  // Relógio voltou pra antes da última consulta (hora do aparelho mexida):
  // a conta abaixo daria negativo e a foto nunca mais atualizaria.
  if(last > now) return true;
  const wait = hasPhoto ? PHOTO_WEEK_MS : PHOTO_RETRY_MS;
  return now - last >= wait;
}

export function storedDeveloperPhoto(){ return lsGet(K_PHOTO) || ""; }

function blobToDataUrl(blob){
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

// Consulta o perfil (ETag) e, se mudou, baixa a imagem e guarda. Chama
// onPhoto(src) quando houver uma foto nova pra mostrar.
export async function refreshDeveloperPhoto(onPhoto){
  const has = !!storedDeveloperPhoto();
  if(!shouldRefreshPhoto(has, lsGet(K_CHECKED), Date.now())) return;
  try{
    const headers = { Accept: "application/vnd.github+json" };
    const etag = lsGet(K_ETAG);
    if(etag && has) headers["If-None-Match"] = etag;
    const res = await fetchWithTimeout(USER_API, { headers });
    if(res.status === 304){ lsSet(K_CHECKED, String(Date.now())); return; }
    if(!res.ok) throw new Error("HTTP " + res.status);
    const user = await res.json();
    const url = user && typeof user.avatar_url === "string" ? user.avatar_url : "";
    if(!/^https:\/\/avatars\.githubusercontent\.com\//.test(url)) throw new Error("avatar inválido");
    const sized = url + (url.includes("?") ? "&" : "?") + "s=160";
    let src = sized;
    try{
      const img = await fetchWithTimeout(sized);
      if(img.ok) src = await blobToDataUrl(await img.blob());
    }catch(e){ /* sem CORS na imagem: mostra direto, sem guardar */ }
    if(src.startsWith("data:")){
      lsSet(K_PHOTO, src);
      const newEtag = res.headers.get("ETag");
      if(newEtag) lsSet(K_ETAG, newEtag);
    }
    lsSet(K_CHECKED, String(Date.now()));
    if(onPhoto) onPhoto(src);
  }catch(e){
    // Falhou sem internet ou limite da API: com foto guardada, tenta de novo
    // só na próxima abertura; sem foto, em 10 minutos.
    if(!has) lsSet(K_CHECKED, String(Date.now()));
  }
}
