// Aviso de ônibus chegando (só no app Android): a pessoa toca no sininho de uma
// linha numa parada e o BusBus agenda uma notificação LOCAL pra poucos minutos
// antes da previsão. Tudo acontece no aparelho (plugin @capacitor/local-notifications):
// nada é enviado a servidor, e a previsão é a mesma que a lista já mostra.
//
// Limites honestos: a previsão muda (a cada atualização da lista o aviso é
// reagendado com o valor novo), o Android pode atrasar alarmes inexatos em
// alguns minutos (economia de bateria) e os avisos ativos não sobrevivem a
// fechar o app pra sempre: a notificação já agendada continua, mas ela deixa de
// ser reagendada.
import { Capacitor } from "@capacitor/core";

export const LEAD_MIN = 3;
export const ALERTS_AVAILABLE = Capacitor.isNativePlatform();
const CHANNEL_ID = "arrival";

export function planAlert(etaMin, now = Date.now(), lead = LEAD_MIN){
  if(typeof etaMin !== "number" || !Number.isFinite(etaMin) || etaMin < 0) return { kind: "unavailable" };
  if(etaMin <= lead) return { kind: "soon" };
  return { kind: "later", at: new Date(now + (etaMin - lead) * 60000) };
}

// A previsão pode vir como número ou texto numérico; qualquer outra coisa = sem previsão.
export function etaOf(line){
  const v = line && line.etaMin;
  if(v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function alertKey(stopId, line){
  return `${stopId}|${line.busServiceId ?? ""}|${line.patternId ?? ""}`;
}

// Id inteiro de 31 bits (o Android exige int) estável pra uma mesma chave.
export function notificationId(key){
  let h = 2166136261;
  for(let i = 0; i < key.length; i++){ h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) & 0x7fffffff;
}

export function alertText(number, stopName, lead = LEAD_MIN){
  return { title: `Linha ${number} chegando`, body: `Previsão: cerca de ${lead} min na parada ${stopName}.` };
}

// chave -> { id, stopId }
const active = new Map();
export function isAlertActive(stopId, line){ return active.has(alertKey(stopId, line)); }

export const bellSvg = filled => `<svg width="18" height="18" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`;

export function showAlertMsg(msg){
  let t = document.getElementById("alertToast");
  if(!t){
    t = document.createElement("div");
    t.id = "alertToast"; t.className = "alertToast"; t.setAttribute("role", "status");
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(showAlertMsg._t);
  showAlertMsg._t = setTimeout(() => t.classList.remove("show"), 4500);
}

async function plugin(){
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  return LocalNotifications;
}

async function ensureChannel(LN){
  try{ await LN.createChannel({ id: CHANNEL_ID, name: "Ônibus chegando", description: "Avisos de ônibus chegando na parada", importance: 4 }); }catch(e){}
}

async function schedule(LN, id, line, stopName, plan){
  const txt = alertText(line.number, stopName);
  await LN.schedule({ notifications: [{
    id, title: txt.title, body: txt.body, channelId: CHANNEL_ID,
    schedule: { at: plan.at, allowWhileIdle: true },
  }] });
}

// Liga/desliga o aviso de uma linha numa parada. Devolve true se ficou ligado.
export async function toggleAlert(stopId, stopName, line){
  const key = alertKey(stopId, line);
  const id = notificationId(key);
  const LN = await plugin();
  if(active.has(key)){
    await LN.cancel({ notifications: [{ id }] });
    active.delete(key);
    showAlertMsg("Aviso desligado.");
    return false;
  }
  const plan = planAlert(etaOf(line));
  if(plan.kind === "unavailable"){ showAlertMsg("Essa linha ainda não tem previsão pra avisar."); return false; }
  if(plan.kind === "soon"){ showAlertMsg("O ônibus já está chegando!"); return false; }
  let perm = await LN.checkPermissions();
  if(perm.display !== "granted") perm = await LN.requestPermissions();
  if(perm.display !== "granted"){
    showAlertMsg("Pra receber o aviso, ative as notificações do BusBus nas configurações do celular.");
    return false;
  }
  await ensureChannel(LN);
  await schedule(LN, id, line, stopName, plan);
  active.set(key, { id, stopId });
  showAlertMsg(`Vou avisar por volta de ${LEAD_MIN} min antes da linha ${line.number} chegar.`);
  return true;
}

// Chamada a cada atualização da lista de linhas da parada: reagenda os avisos
// ativos com a previsão nova. Se a previsão sumiu, mantém o agendamento atual.
export async function refreshAlerts(stopId, stopName, lines){
  if(!ALERTS_AVAILABLE || !active.size) return;
  try{
    const LN = await plugin();
    for(const line of lines){
      const key = alertKey(stopId, line);
      const st = active.get(key);
      if(!st) continue;
      const plan = planAlert(etaOf(line));
      if(plan.kind === "unavailable") continue;
      await LN.cancel({ notifications: [{ id: st.id }] });
      if(plan.kind === "soon"){
        await schedule(LN, st.id, line, stopName, { at: new Date(Date.now() + 1500) });
        active.delete(key);
      } else {
        await schedule(LN, st.id, line, stopName, plan);
      }
    }
  }catch(e){ console.error("[BusBus] reagendar aviso falhou:", e); }
}
