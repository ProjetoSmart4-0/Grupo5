// Testes do repasse (proxy) com um servico falso local.
// Nao precisa do Gateway rodando: sobe um "servico" e um mini-Gateway nesta mesma execucao.
//   node --test proxy.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

// Configuracao minima, definida antes de carregar o proxy.
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "segredo-de-teste-do-proxy-com-mais-de-32-caracteres";

let servico;
let gateway;
let baseGateway;
let ultimaRequisicao;

function iniciar(server) {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

test.before(async () => {
  // Servico falso: responde conforme o caminho pedido.
  servico = http.createServer((req, res) => {
    ultimaRequisicao = { url: req.url, headers: req.headers };

    if (req.url.startsWith("/api/v1/cobot/recusa")) {
      res.writeHead(401, { "content-type": "application/json" });
      return res.end(JSON.stringify({ detail: "Token JWT invalido" }));
    }

    if (req.url.startsWith("/api/v1/cobot/proibido")) {
      res.writeHead(403, { "content-type": "application/json" });
      return res.end(JSON.stringify({ detail: "Sem permissao no servico" }));
    }

    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
  });

  const portaServico = await iniciar(servico);
  process.env.COBOT_SERVICE_URL = `http://127.0.0.1:${portaServico}`;

  const express = require("express");
  const { encaminhar } = require("./src/proxy");

  // Mini-Gateway: simula o que os middlewares fazem antes do proxy.
  const app = express();
  app.use(express.raw({ type: () => true }));
  app.use((req, res, next) => {
    const url = new URL(req.originalUrl, "http://local");
    req.caminhoNormalizado = url.pathname;
    req.consulta = url.search;
    req.requestId = "teste-proxy";
    req.usuario = { sub: "admin.grupo5", role: "ADMIN", origem: "unidade1-grupo5" };
    req.tokenAcesso = "token-de-teste";
    next();
  });
  app.use((req, res) => encaminhar(req, res));

  gateway = http.createServer(app);
  baseGateway = `http://127.0.0.1:${await iniciar(gateway)}`;
});

test.after(() => {
  gateway?.close();
  servico?.close();
});

test("repassa a resposta normal do servico (200)", async () => {
  const r = await fetch(`${baseGateway}/api/v1/cobot/status?x=1`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  assert.equal(ultimaRequisicao.url, "/api/v1/cobot/status?x=1");
});

test("repassa a identidade validada e o token ao servico", async () => {
  await fetch(`${baseGateway}/api/v1/cobot/status`, {
    headers: { "x-user-role": "ADMIN-FALSO" }
  });
  assert.equal(ultimaRequisicao.headers["x-user-role"], "ADMIN");
  assert.equal(ultimaRequisicao.headers["x-user-sub"], "admin.grupo5");
  assert.equal(ultimaRequisicao.headers.authorization, "Bearer token-de-teste");
});

test("401 do servico vira 502 (a sessao do usuario continua valida)", async () => {
  const r = await fetch(`${baseGateway}/api/v1/cobot/recusa`);
  assert.equal(r.status, 502);
  const corpo = await r.json();
  assert.match(corpo.erro, /recusou o token/);
  assert.ok(corpo.servico.startsWith("127.0.0.1:"));
});

test("403 do servico continua 403", async () => {
  const r = await fetch(`${baseGateway}/api/v1/cobot/proibido`);
  assert.equal(r.status, 403);
});

test("servico nao configurado continua 501", async () => {
  const r = await fetch(`${baseGateway}/api/v1/mes/orders`);
  assert.equal(r.status, 501);
});
