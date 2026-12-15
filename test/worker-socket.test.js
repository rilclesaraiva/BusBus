import { describe, it, expect } from "vitest";
import { gzipSync } from "node:zlib";
import { rawFetchText, parseHttpResponse, decodeChunked } from "../worker-socket.js";

const te = new TextEncoder();
const bytes = (s) => te.encode(s);

// Socket de mentira: cada connect() consome a próxima resposta da lista (pedaços de texto ou bytes;
// null = nunca responde). Guarda o que foi escrito e como o socket foi aberto.
function fakeConnect(responses) {
  const queue = [...responses];
  const fn = (addr, opts) => {
    const chunks = queue.shift();
    const written = [];
    const state = { closed: false };
    const readable = new ReadableStream({
      start(c) {
        if (chunks === null) return; // fica pendurado
        for (const ch of chunks) c.enqueue(typeof ch === "string" ? bytes(ch) : ch);
        c.close();
      },
    });
    const writable = new WritableStream({ write(ch) { written.push(new TextDecoder().decode(ch)); } });
    const socket = { readable, writable, close: async () => { state.closed = true; } };
    fn.calls.push({ addr, opts, written, state });
    return socket;
  };
  fn.calls = [];
  return fn;
}

const H = { Accept: "application/json" };

describe("rawFetchText: o pedido que sai", () => {
  it("escreve só o necessário: nenhum Cf-*, Cdn-Loop nem User-Agent", async () => {
    const c = fakeConnect([["HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n[]"]]);
    await rawFetchText("http://origem.exemplo/api/allLines/1224", H, { connect: c });
    expect(c.calls[0].written.join("")).toBe(
      "GET /api/allLines/1224 HTTP/1.1\r\nHost: origem.exemplo\r\nAccept: application/json\r\nAccept-Encoding: identity\r\nConnection: close\r\n\r\n"
    );
    expect(c.calls[0].written.join("")).not.toMatch(/cf-|cdn-loop|user-agent/i);
  });

  it("usa a porta e o TLS certos para http e https, e fecha o socket", async () => {
    const c = fakeConnect([
      ["HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n"],
      ["HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n"],
      ["HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n"],
    ]);
    await rawFetchText("http://a.exemplo/x", H, { connect: c });
    await rawFetchText("https://b.exemplo/x?r=1", H, { connect: c });
    await rawFetchText("https://c.exemplo:8443/x", H, { connect: c });
    expect(c.calls[0].addr).toEqual({ hostname: "a.exemplo", port: 80 });
    expect(c.calls[0].opts.secureTransport).toBe("off");
    expect(c.calls[1].addr).toEqual({ hostname: "b.exemplo", port: 443 });
    expect(c.calls[1].opts.secureTransport).toBe("on");
    expect(c.calls[1].written.join("")).toContain("GET /x?r=1 HTTP/1.1\r\nHost: b.exemplo\r\n");
    expect(c.calls[2].addr.port).toBe(8443);
    expect(c.calls[2].written.join("")).toContain("Host: c.exemplo:8443\r\n");
    expect(c.calls.every((x) => x.state.closed)).toBe(true);
  });

  it("mantém a barra dupla do caminho da origem (api//forecast/lines/load) sem juntar nem apagar", async () => {
    const c = fakeConnect([["HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n[]"]]);
    await rawFetchText("https://o.exemplo/api//forecast/lines/load/busStop/-1.4/-48.4/1224?radiusInMeters=2000", H, { connect: c });
    expect(c.calls[0].written.join("")).toContain("GET /api//forecast/lines/load/busStop/-1.4/-48.4/1224?radiusInMeters=2000 HTTP/1.1\r\n");
  });

  it("recusa quebra de linha em cabeçalho ou caminho (injeção)", async () => {
    const c = fakeConnect([]);
    await expect(rawFetchText("http://a.exemplo/x", { "X-A": "1\r\nCf-Ray: 1" }, { connect: c })).rejects.toThrow("invalid_request");
    await expect(rawFetchText("http://a.exemplo/x", { "X\nA": "1" }, { connect: c })).rejects.toThrow("invalid_request");
    expect(c.calls).toHaveLength(0);
  });

  it("recusa protocolo que não é http nem https", async () => {
    await expect(rawFetchText("ftp://a.exemplo/x", H, { connect: fakeConnect([]) })).rejects.toThrow("unsupported_protocol");
  });
});

describe("rawFetchText: a resposta", () => {
  it("lê corpo com Content-Length, em vários pedaços, com acentos", async () => {
    const corpo = '[{"nome":"Praça Amazonas"}]';
    const total = bytes(corpo);
    const resp = bytes(`HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ${total.length}\r\n\r\n`);
    const tudo = new Uint8Array(resp.length + total.length);
    tudo.set(resp); tudo.set(total, resp.length);
    // corta no meio de um caractere UTF-8 para provar que a decodificação é só no final
    const corte = resp.length + corpo.indexOf("ç") + 1;
    const c = fakeConnect([[tudo.subarray(0, corte), tudo.subarray(corte)]]);
    const r = await rawFetchText("http://o.exemplo/x", H, { connect: c });
    expect(r.status).toBe(200);
    expect(r.contentType).toBe("application/json; charset=utf-8");
    expect(r.text).toBe(corpo);
  });

  it("lê corpo chunked, mesmo com os pedaços cortados em qualquer lugar", async () => {
    const full = "HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\n[{\"id\r\n9\r\n\":2730,\"x\r\n3\r\n\"}]\r\n0\r\n\r\n";
    const c = fakeConnect([[...full].map((ch) => ch)]); // um caractere por leitura
    const r = await rawFetchText("http://o.exemplo/x", H, { connect: c });
    expect(r.text).toBe('[{"id":2730,"x"}]');
  });

  it("sem Content-Length nem chunked, lê até a conexão fechar", async () => {
    const c = fakeConnect([["HTTP/1.1 200 OK\r\n\r\nraw até fechar"]]);
    expect((await rawFetchText("http://o.exemplo/x", H, { connect: c })).text).toBe("raw até fechar");
  });

  it("devolve erros da origem como estão (403, 500)", async () => {
    const c = fakeConnect([
      ["HTTP/1.1 403 Forbidden\r\nContent-Type: text/html\r\nContent-Length: 4\r\n\r\nnope"],
      ["HTTP/1.1 500 Internal Server Error\r\nContent-Length: 2\r\n\r\nxx"],
    ]);
    const a = await rawFetchText("http://o.exemplo/x", H, { connect: c });
    const b = await rawFetchText("http://o.exemplo/x", H, { connect: c });
    expect([a.status, a.contentType, a.text]).toEqual([403, "text/html", "nope"]);
    expect([b.status, b.text]).toEqual([500, "xx"]);
  });

  it("resposta cortada (Content-Length maior que o corpo, ou chunked sem fim) é erro, não dado pela metade", async () => {
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: fakeConnect([["HTTP/1.1 200 OK\r\nContent-Length: 50\r\n\r\n[1,2"]]) })).rejects.toThrow("truncated_response");
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: fakeConnect([["HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\n[1,2,"]]) })).rejects.toThrow("truncated_response");
  });

  it("resposta sem cabeçalho completo ou sem linha de status é erro", async () => {
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: fakeConnect([["HTTP/1.1 200 OK\r\nContent-Le"]]) })).rejects.toThrow("bad_response");
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: fakeConnect([["lixo\r\n\r\n"]]) })).rejects.toThrow("bad_status_line");
  });

  it("descompacta gzip caso o servidor mande mesmo pedindo identity", async () => {
    const gz = gzipSync(Buffer.from('[{"ok":true}]'));
    const head = bytes(`HTTP/1.1 200 OK\r\nContent-Encoding: gzip\r\nContent-Length: ${gz.length}\r\n\r\n`);
    const tudo = new Uint8Array(head.length + gz.length);
    tudo.set(head); tudo.set(gz, head.length);
    const r = await rawFetchText("http://o.exemplo/x", H, { connect: fakeConnect([[tudo]]) });
    expect(r.text).toBe('[{"ok":true}]');
  });

  it("desiste se a origem não responde no tempo", async () => {
    const c = fakeConnect([null]);
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: c, timeoutMs: 40 })).rejects.toThrow("socket_timeout");
    expect(c.calls[0].state.closed).toBe(true);
  });

  it("recusa resposta grande demais", async () => {
    const grande = new Uint8Array(9 * 1024 * 1024);
    const c = fakeConnect([["HTTP/1.1 200 OK\r\n\r\n", grande]]);
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: c })).rejects.toThrow("response_too_large");
  });
});

describe("rawFetchText: redirecionamento", () => {
  it("segue dentro do mesmo servidor", async () => {
    const c = fakeConnect([
      ["HTTP/1.1 301 Moved\r\nLocation: /novo/x\r\nContent-Length: 0\r\n\r\n"],
      ["HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nok"],
    ]);
    const r = await rawFetchText("http://o.exemplo/velho/x", H, { connect: c });
    expect(r.text).toBe("ok");
    expect(c.calls[1].written.join("")).toContain("GET /novo/x HTTP/1.1");
  });

  it("não segue para outro servidor", async () => {
    const c = fakeConnect([["HTTP/1.1 302 Found\r\nLocation: http://outro.exemplo/x\r\nContent-Length: 0\r\n\r\n"]]);
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: c })).rejects.toThrow("redirect_other_origin");
  });

  it("para depois de 3 redirecionamentos", async () => {
    const r = "HTTP/1.1 302 Found\r\nLocation: /x\r\nContent-Length: 0\r\n\r\n";
    const c = fakeConnect([[r], [r], [r], [r]]);
    await expect(rawFetchText("http://o.exemplo/x", H, { connect: c })).rejects.toThrow("too_many_redirects");
  });
});

describe("parseHttpResponse e decodeChunked", () => {
  it("204 e 304 não têm corpo", () => {
    expect(parseHttpResponse(bytes("HTTP/1.1 204 No Content\r\n\r\nlixo")).body).toHaveLength(0);
  });
  it("chunk com extensão (;ext) e tamanho inválido", () => {
    expect(new TextDecoder().decode(decodeChunked(bytes("3;x=1\r\nabc\r\n0\r\n\r\n")).body)).toBe("abc");
    expect(() => decodeChunked(bytes("zz\r\nabc\r\n"))).toThrow("bad_chunk");
  });
});
