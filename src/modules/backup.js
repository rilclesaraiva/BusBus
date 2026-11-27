// Backup e restauração dos dados da pessoa (favoritos, histórico de busca e
// preferências) num arquivo JSON versionado. Fica só no aparelho: o arquivo
// vai pra onde a pessoa escolher (Salvar/Compartilhar), nada é enviado pelo app.
//
// Fora do backup, de propósito: última localização (dado sensível, e muda a
// cada uso) e caches (foto do desenvolvedor, estado de atualizações).
import { ALLOWED_RADII } from "./state.js";

export const BACKUP_APP = "busbus";
export const BACKUP_FORMAT = 1;
const MAX_FAVORITES = 500;
const MAX_HISTORY = 8; // o mesmo teto de search.js
const MAX_TEXT = 200;
const THEMES = ["system", "light", "dark", "amoled"];
const MAP_THEMES = ["auto", "light", "dark"];
const HISTORY_TYPES = ["ponto", "linha"];

export const K_FAV = "busbus_favorites";
export const K_RADIUS = "busbus_radar_radius";
export const K_THEME = "busbus_theme";
export const K_MAP_THEME = "busbus_map_theme";
export const K_ROTATION = "busbus_rotation_enabled";
export const historyStorageKey = t => `busbus_search_history_${t}`;

function readJson(storage, key){
  try{ const v = JSON.parse(storage.getItem(key) || "null"); return v; }catch(e){ return null; }
}

export function backupFileName(now = new Date()){
  const p = n => String(n).padStart(2, "0");
  return `busbus_backup_${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

// Monta o conteúdo do backup a partir do armazenamento (localStorage).
export function buildBackup(storage, appVersion, now = new Date()){
  const favorites = readJson(storage, K_FAV);
  const searchHistory = {};
  HISTORY_TYPES.forEach(t => {
    const h = readJson(storage, historyStorageKey(t));
    if(Array.isArray(h)) searchHistory[t] = h;
  });
  const preferences = {};
  const radius = parseInt(storage.getItem(K_RADIUS), 10);
  if(ALLOWED_RADII.includes(radius)) preferences.radarRadius = radius;
  const theme = storage.getItem(K_THEME);
  if(THEMES.includes(theme)) preferences.theme = theme;
  const mapTheme = storage.getItem(K_MAP_THEME);
  if(MAP_THEMES.includes(mapTheme)) preferences.mapTheme = mapTheme;
  const rot = storage.getItem(K_ROTATION);
  if(rot === "0" || rot === "1") preferences.rotationEnabled = rot === "1";
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    appVersion,
    exportedAt: now.toISOString(),
    data: { favorites: Array.isArray(favorites) ? favorites : [], searchHistory, preferences },
  };
}

function cleanFavorite(f){
  if(!f || typeof f !== "object") return null;
  const id = f.id;
  if(typeof id !== "string" && typeof id !== "number") return null;
  if(typeof f.name !== "string") return null;
  const out = { ...f };
  Object.keys(out).forEach(k => {
    const v = out[k];
    if(typeof v === "string" && v.length > 2000) delete out[k];
  });
  return out;
}

// Lê e valida um arquivo de backup. Nunca lança: devolve {ok:false, error} em
// português pra mostrar à pessoa. Só os campos conhecidos passam adiante.
export function parseBackup(text){
  let obj;
  try{ obj = JSON.parse(text); }catch(e){ return { ok: false, error: "O arquivo não é um backup do BusBus (não consegui ler)." }; }
  if(!obj || typeof obj !== "object" || obj.app !== BACKUP_APP || typeof obj.format !== "number"){
    return { ok: false, error: "Esse arquivo não é um backup do BusBus." };
  }
  if(obj.format > BACKUP_FORMAT){
    return { ok: false, error: "Esse backup foi feito por uma versão mais nova do BusBus. Atualize o app e tente de novo." };
  }
  if(obj.format < 1 || !Number.isInteger(obj.format)) return { ok: false, error: "Esse arquivo não é um backup do BusBus." };
  const d = obj.data;
  if(!d || typeof d !== "object") return { ok: false, error: "O backup está sem dados." };

  const favorites = [];
  const seen = new Set();
  (Array.isArray(d.favorites) ? d.favorites : []).forEach(f => {
    const c = cleanFavorite(f);
    if(c && !seen.has(String(c.id)) && favorites.length < MAX_FAVORITES){ seen.add(String(c.id)); favorites.push(c); }
  });

  const searchHistory = {};
  const sh = d.searchHistory && typeof d.searchHistory === "object" ? d.searchHistory : {};
  HISTORY_TYPES.forEach(t => {
    if(Array.isArray(sh[t])) searchHistory[t] = sh[t].filter(s => typeof s === "string" && s.trim() && s.length <= MAX_TEXT).slice(0, MAX_HISTORY);
  });

  const p = d.preferences && typeof d.preferences === "object" ? d.preferences : {};
  const preferences = {};
  if(ALLOWED_RADII.includes(p.radarRadius)) preferences.radarRadius = p.radarRadius;
  if(THEMES.includes(p.theme)) preferences.theme = p.theme;
  if(MAP_THEMES.includes(p.mapTheme)) preferences.mapTheme = p.mapTheme;
  if(typeof p.rotationEnabled === "boolean") preferences.rotationEnabled = p.rotationEnabled;

  return { ok: true, data: { favorites, searchHistory, preferences } };
}

export function describeBackup(data){
  const n = data.favorites.length;
  const h = Object.values(data.searchHistory).reduce((a, l) => a + l.length, 0);
  const pr = Object.keys(data.preferences).length;
  return `${n} parada${n === 1 ? "" : "s"} favorita${n === 1 ? "" : "s"}, ${h} busca${h === 1 ? "" : "s"} no histórico e ${pr} preferência${pr === 1 ? "" : "s"}`;
}

// Grava os dados validados. Favoritos e histórico são substituídos pelo que
// está no arquivo; preferências só mudam se o arquivo trouxer o valor.
export function applyBackup(data, storage){
  storage.setItem(K_FAV, JSON.stringify(data.favorites));
  HISTORY_TYPES.forEach(t => {
    if(data.searchHistory[t]) storage.setItem(historyStorageKey(t), JSON.stringify(data.searchHistory[t]));
  });
  const p = data.preferences;
  if(p.radarRadius !== undefined) storage.setItem(K_RADIUS, String(p.radarRadius));
  if(p.theme !== undefined) storage.setItem(K_THEME, p.theme);
  if(p.mapTheme !== undefined) storage.setItem(K_MAP_THEME, p.mapTheme);
  if(p.rotationEnabled !== undefined) storage.setItem(K_ROTATION, p.rotationEnabled ? "1" : "0");
}

// ---- Entrega do arquivo (depende de plataforma; não coberta por teste) ----

// Android: grava no cache do app e abre a folha de compartilhamento (a pessoa
// escolhe Drive, WhatsApp, Arquivos…). Web: baixa como arquivo normal.
export async function saveBackupFile(backup){
  const text = JSON.stringify(backup, null, 2);
  const name = backupFileName();
  const { Capacitor } = await import("@capacitor/core");
  if(Capacitor.isNativePlatform()){
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const res = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: "Backup do BusBus", files: [res.uri], dialogTitle: "Salvar backup do BusBus" });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
