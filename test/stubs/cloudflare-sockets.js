// Stand-in de "cloudflare:sockets" só para os testes (fora do Workers esse módulo não existe).
export function connect() {
  throw new Error("cloudflare:sockets só existe dentro do Cloudflare Workers");
}
