// DIAG-TEMP — teste temporário: a origem dos dados aceita pedidos vindos do Vercel (região de São Paulo)?
// Só lê /allLines/1224, devolve o status e o início da resposta. O endereço da origem vem da variável
// de ambiente UPSTREAM_TESTE (cadastrada no painel do Vercel; nunca fica no código). Sai antes do release.
export default async function handler(req, res) {
  const base = process.env.UPSTREAM_TESTE;
  if (!base) {
    res.status(200).json({ erro: "UPSTREAM_TESTE nao cadastrada" });
    return;
  }
  try {
    const r = await fetch(base + "/allLines/1224", {
      headers: { Accept: "application/json", "User-Agent": "BusBus/1.8 (+https://github.com/rilclesaraiva/BusBus)" },
    });
    const t = await r.text();
    res.status(200).json({ regiao: process.env.VERCEL_REGION || null, status: r.status, inicio: t.slice(0, 120) });
  } catch (e) {
    res.status(200).json({ regiao: process.env.VERCEL_REGION || null, erro: String(e && e.message || e) });
  }
}
