// DIAG-TEMP — ferramenta TEMPORÁRIA de diagnóstico. Nunca sai em release
// pública (regra do CLAUDE.md): antes do commit de release, tudo que tem o
// marcador DIAG-TEMP é removido por inteiro, e o CI recusa publicar se sobrar.
//
// O que faz: com o interruptor ligado em Ajustes › Seus dados, guarda no
// aparelho (localStorage, no máx. MAX_ENTRIES linhas) erros do app, erros de
// rede e promessas rejeitadas; a pessoa pode compartilhar o texto. Nada é
// enviado automaticamente. Coordenadas (números com 3+ casas decimais) são
// trocadas por "<coord>" antes de guardar, e URLs perdem a query string.
export const DIAG_KEY_ON = "busbus_diag_on";
export const DIAG_KEY_LOG = "busbus_diag_log";
export const MAX_ENTRIES = 200;
const MAX_LINE = 400;

export function redact(text){
  return String(text)
    .replace(/(https?:\/\/[^\s?"')]+)\?[^\s"')]*/g, "$1?<query>")
    .replace(/-?\d{1,3}\.\d{3,}/g, "<coord>");
}

export function formatEntry(kind, msg, now = new Date()){
  const line = `${now.toISOString()} [${kind}] ${redact(msg)}`;
  return line.length > MAX_LINE ? line.slice(0, MAX_LINE) + "…" : line;
}

// Junta a nova linha ao registro mantendo só as últimas MAX_ENTRIES.
export function appendEntry(lines, line){
  const out = lines.concat(line);
  return out.length > MAX_ENTRIES ? out.slice(out.length - MAX_ENTRIES) : out;
}

function read(){
  try{ const v = JSON.parse(localStorage.getItem(DIAG_KEY_LOG) || "[]"); return Array.isArray(v) ? v : []; }catch(e){ return []; }
}

export function isDiagOn(){
  try{ return localStorage.getItem(DIAG_KEY_ON) === "1"; }catch(e){ return false; }
}

export function logDiag(kind, msg){
  if(!isDiagOn()) return;
  try{ localStorage.setItem(DIAG_KEY_LOG, JSON.stringify(appendEntry(read(), formatEntry(kind, msg)))); }catch(e){}
}

export function diagText(){
  const lines = read();
  return lines.length ? lines.join("\n") : "(registro vazio)";
}

export function diagCount(){ return read().length; }

export function setDiagOn(on){
  try{
    localStorage.setItem(DIAG_KEY_ON, on ? "1" : "0");
    if(on) logDiag("info", "registro ligado");
  }catch(e){}
}

export function clearDiag(){ try{ localStorage.removeItem(DIAG_KEY_LOG); }catch(e){} }

let installed = false;
export function installDiagHooks(){
  if(installed) return;
  installed = true;
  window.addEventListener("error", e => logDiag("erro", `${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));
  window.addEventListener("unhandledrejection", e => logDiag("promessa", (e.reason && (e.reason.stack || e.reason.message)) || String(e.reason)));
  const origErr = console.error;
  console.error = (...a) => { try{ logDiag("console", a.map(x => (x && x.message) || String(x)).join(" ")); }catch(e){} origErr.apply(console, a); };
}

export async function shareDiag(){
  const text = diagText();
  const { Capacitor } = await import("@capacitor/core");
  if(Capacitor.isNativePlatform()){
    const { Share } = await import("@capacitor/share");
    await Share.share({ title: "Registro do BusBus", text, dialogTitle: "Enviar registro" });
    return;
  }
  if(navigator.clipboard) await navigator.clipboard.writeText(text);
}
