// Descobre onde ficam as ruas de src/modules/itinerarios.js, só para ancorar o
// desenho do mapa esquemático (tools/ não entra no app). Usa o Nominatim
// (OpenStreetMap) com 1 pedido por segundo, só dentro da região de Belém.
// Uso: node tools/geocode-ruas.mjs   → escreve data/ruas-geo.json
import fs from "node:fs";
import { ROUTE_STREETS } from "../src/modules/itinerarios.js";

const OUT = "data/ruas-geo.json";
fs.mkdirSync("data", { recursive: true });
const UA = "BusBus-geocode/1.0 (https://github.com/rilclesaraiva/BusBus)";
const norm = s => s.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();

const names = new Set();
for(const L of Object.values(ROUTE_STREETS)) for(const s of L.sentidos || []) for(const r of s.ruas) names.add(norm(r));

const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

let n = 0;
for(const name of names){
  if(name in done) continue;
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=10&bounded=1&viewbox=-48.62,-1.15,-48.30,-1.55&q=" + encodeURIComponent(name + ", Belém, Pará");
  let res = null;
  for(let t = 0; t < 3 && !res; t++){
    try{
      const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "pt-BR" } });
      if(r.ok) res = await r.json(); else await new Promise(k => setTimeout(k, 5000));
    }catch(e){ await new Promise(k => setTimeout(k, 5000)); }
  }
  const hw = (res || []).filter(x => x.category === "highway" || x.class === "highway");
  const pts = hw.length ? hw : (res || []);
  done[name] = pts.length ? [+median(pts.map(p => +p.lat)).toFixed(5), +median(pts.map(p => +p.lon)).toFixed(5)] : null;
  if(++n % 25 === 0){ fs.writeFileSync(OUT, JSON.stringify(done)); console.log(`${Object.keys(done).length}/${names.size}`); }
  await new Promise(k => setTimeout(k, 1100));
}
fs.writeFileSync(OUT, JSON.stringify(done));
console.log("pronto:", Object.values(done).filter(Boolean).length, "de", names.size, "com posição");
