// Suite de testes de seguranca do auth-gateway - Sprint 3 (Grupo 5).
// Executa contra um Gateway em funcionamento (local, Docker ou Cloud Run).
//
//   npm test                                  -> http://localhost:3000
//   set "BASE_URL=http://localhost:8080" && npm test   -> Docker
//
// Testes 1-11: JWT e RBAC (rota demonstrativa).
// Testes 12-33: rotas reais (/api/v1/telemetry, /api/v1/cobot, /api/v1/mes),
//              prefixos curtos, SSE com token na URL e EMERGENCY_STOP.
// Testes 34-41: login, refresh, logout (exigem TEST_LOGIN_PASSWORD no .env).
// Testes 42-44: portal de login (paginas estaticas em public/).

require("dotenv").config();

const { test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const JWT_SECRET = process.env.JWT_SECRET;
const SENHA_TESTE = process.env.TEST_LOGIN_PASSWORD;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET nao configurado.");
}

const semLogin = SENHA_TESTE
  ? false
  : "TEST_LOGIN_PASSWORD nao configurado (rode npm run env:local)";

function gerarToken(role, expiresIn = "24h", extras = {}) {
  return jwt.sign(
    { sub: "unidade1-grupo5", role, origem: "unidade1-grupo5", ...extras },
    JWT_SECRET,
    { algorithm: "HS256", expiresIn }
  );
}

async function requisitar(metodo, caminho, { token, corpo } = {}) {
  const headers = {};

  if (token) headers.Authorization = `Bearer ${token}`;
  if (corpo !== undefined) headers["Content-Type"] = "application/json";

  return fetch(`${BASE_URL}${caminho}`, {
    method: metodo,
    headers,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined
  });
}

const acessarRota = (token) => requisitar("GET", "/api/v1/test/admin", { token });

// O Gateway "liberou" quando nao respondeu 401 nem 403
// (501 enquanto o microsservico nao estiver integrado).
function assertLiberado(status) {
  assert.ok(status !== 401 && status !== 403, `esperado liberado, obtido ${status}`);
}

async function login(usuario, senha = SENHA_TESTE) {
  return requisitar("POST", "/api/auth/login", { corpo: { usuario, senha } });
}

// ---------------------------------------------------------------- JWT / RBAC

test("01 Health deve retornar HTTP 200", async () => {
  const r = await fetch(`${BASE_URL}/health`);
  assert.equal(r.status, 200);
});

test("02 Sem token deve retornar HTTP 401", async () => {
  assert.equal((await acessarRota()).status, 401);
});

test("03 Token invalido deve retornar HTTP 401", async () => {
  assert.equal((await acessarRota("token-invalido")).status, 401);
});

test("04 Token expirado deve retornar HTTP 401", async () => {
  assert.equal((await acessarRota(gerarToken("ADMIN", "-1s"))).status, 401);
});

test("05 OPERATOR na rota ADMIN deve retornar HTTP 403", async () => {
  assert.equal((await acessarRota(gerarToken("OPERATOR"))).status, 403);
});

test("06 ADMIN na rota ADMIN deve retornar HTTP 200", async () => {
  assert.equal((await acessarRota(gerarToken("ADMIN"))).status, 200);
});

test("07 Token sem origem deve retornar HTTP 401", async () => {
  const token = jwt.sign({ sub: "unidade1-grupo5", role: "ADMIN" }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "24h"
  });
  assert.equal((await acessarRota(token)).status, 401);
});

test("08 Origem desconhecida deve retornar HTTP 401", async () => {
  const token = gerarToken("ADMIN", "24h", {
    sub: "grupo-desconhecido",
    origem: "grupo-desconhecido"
  });
  assert.equal((await acessarRota(token)).status, 401);
});

test("09 Token sem expiracao deve retornar HTTP 401", async () => {
  const token = jwt.sign(
    { sub: "unidade1-grupo5", role: "ADMIN", origem: "unidade1-grupo5" },
    JWT_SECRET,
    { algorithm: "HS256" }
  );
  assert.equal((await acessarRota(token)).status, 401);
});

test("10 Perfil desconhecido deve retornar HTTP 403", async () => {
  assert.equal((await acessarRota(gerarToken("DESCONHECIDO"))).status, 403);
});

test("11 Algoritmo HS384 deve retornar HTTP 401", async () => {
  const token = jwt.sign(
    { sub: "unidade1-grupo5", role: "ADMIN", origem: "unidade1-grupo5" },
    JWT_SECRET,
    { algorithm: "HS384", expiresIn: "24h" }
  );
  assert.equal((await acessarRota(token)).status, 401);
});

// ---------------------------------------------------------------- Rotas reais
// Caminhos reais dos servicos: G1 /api/v1/telemetry, G2 /api/v1/cobot, G3 /api/v1/mes.

test("12 /api/v1/telemetry sem token deve retornar HTTP 401", async () => {
  assert.equal((await requisitar("GET", "/api/v1/telemetry/status")).status, 401);
});

test("13 /api/v1/cobot sem token deve retornar HTTP 401", async () => {
  assert.equal((await requisitar("GET", "/api/v1/cobot/status")).status, 401);
});

test("14 /api/v1/mes sem token deve retornar HTTP 401", async () => {
  assert.equal((await requisitar("GET", "/api/v1/mes/oee")).status, 401);
});

test("15 OPERATOR lendo telemetria deve ser liberado", async () => {
  assertLiberado((await requisitar("GET", "/api/v1/telemetry/status", { token: gerarToken("OPERATOR") })).status);
});

test("16 MANAGER lendo telemetria deve retornar HTTP 403", async () => {
  const r = await requisitar("GET", "/api/v1/telemetry/status", { token: gerarToken("MANAGER") });
  assert.equal(r.status, 403);
});

test("17 OPERATOR acionando a garra do robo deve retornar HTTP 403", async () => {
  const r = await requisitar("POST", "/api/v1/cobot/gripper/grip", {
    token: gerarToken("OPERATOR"),
    corpo: {}
  });
  assert.equal(r.status, 403);
});

test("18 ENGINEER acionando a garra do robo deve ser liberado", async () => {
  const r = await requisitar("POST", "/api/v1/cobot/gripper/grip", {
    token: gerarToken("ENGINEER"),
    corpo: {}
  });
  assertLiberado(r.status);
});

test("19 ENGINEER enviando comando operacional deve retornar HTTP 403", async () => {
  const r = await requisitar("POST", "/api/v1/telemetry/commands", {
    token: gerarToken("ENGINEER"),
    corpo: { command: "START" }
  });
  assert.equal(r.status, 403);
});

test("20 OPERATOR lendo OEE deve retornar HTTP 403", async () => {
  const r = await requisitar("GET", "/api/v1/mes/oee", { token: gerarToken("OPERATOR") });
  assert.equal(r.status, 403);
});

test("21 MANAGER criando ordem de producao deve ser liberado", async () => {
  const r = await requisitar("POST", "/api/v1/mes/orders", {
    token: gerarToken("MANAGER"),
    corpo: { block_type: "UNICO", base_color: "PRETA", boxes: [] }
  });
  assertLiberado(r.status);
});

test("22 EMERGENCY_STOP deve passar para qualquer perfil (MANAGER)", async () => {
  const r = await requisitar("POST", "/api/v1/telemetry/commands", {
    token: gerarToken("MANAGER"),
    corpo: { command: "EMERGENCY_STOP" }
  });
  assertLiberado(r.status);
});

test("23 EMERGENCY_STOP sem token deve retornar HTTP 401", async () => {
  const r = await requisitar("POST", "/api/v1/telemetry/commands", {
    corpo: { command: "EMERGENCY_STOP" }
  });
  assert.equal(r.status, 401);
});

test("24 Desvio de rota com '..' nao deve escapar do RBAC", async () => {
  // Envia o caminho cru: /api/v1/telemetry/../mes/oee.
  // O Gateway normaliza para /api/v1/mes/oee, que exige MANAGER -> OPERATOR recebe 403.
  const alvo = new URL(BASE_URL);
  const cliente = alvo.protocol === "https:" ? require("node:https") : require("node:http");

  const status = await new Promise((resolve, reject) => {
    const req = cliente.request(
      {
        host: alvo.hostname,
        port: alvo.port || (alvo.protocol === "https:" ? 443 : 80),
        path: "/api/v1/telemetry/../mes/oee",
        method: "GET",
        headers: { Authorization: `Bearer ${gerarToken("OPERATOR")}` }
      },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      }
    );
    req.on("error", reject);
    req.end();
  });

  assert.equal(status, 403);
});

test("25 Perfil desconhecido em rota real deve retornar HTTP 403", async () => {
  const r = await requisitar("GET", "/api/v1/telemetry/status", { token: gerarToken("DESCONHECIDO") });
  assert.equal(r.status, 403);
});

test("26 Prefixo curto /api/mes segue o mesmo RBAC de /api/v1/mes", async () => {
  const gestor = await requisitar("GET", "/api/mes/oee", { token: gerarToken("MANAGER") });
  assertLiberado(gestor.status);

  const operador = await requisitar("GET", "/api/mes/oee", { token: gerarToken("OPERATOR") });
  assert.equal(operador.status, 403);
});

test("27 SSE aceita token pela URL (?token=)", async () => {
  const r = await fetch(`${BASE_URL}/api/v1/mes/events?token=${gerarToken("MANAGER")}`);
  assertLiberado(r.status);
  await r.body?.cancel();
});

test("28 SSE do cobot aceita ?access_token=", async () => {
  const r = await fetch(`${BASE_URL}/api/v1/cobot/events/stream?access_token=${gerarToken("ENGINEER")}`);
  assertLiberado(r.status);
  await r.body?.cancel();
});

test("29 Token pela URL fora de rota de streaming deve retornar HTTP 401", async () => {
  const r = await fetch(`${BASE_URL}/api/v1/mes/oee?token=${gerarToken("MANAGER")}`);
  assert.equal(r.status, 401);
});

test("30 SSE com token valido mas perfil errado deve retornar HTTP 403", async () => {
  const r = await fetch(`${BASE_URL}/api/v1/mes/events?token=${gerarToken("OPERATOR")}`);
  assert.equal(r.status, 403);
});

test("31 EMERGENCY no formato do G1 passa para ENGINEER", async () => {
  const r = await requisitar("POST", "/api/v1/telemetry/commands", {
    token: gerarToken("ENGINEER"),
    corpo: { command: "EMERGENCY" }
  });
  assertLiberado(r.status);
});

test("32 ENGINEER inspeciona peca no MES; OPERATOR nao", async () => {
  const eng = await requisitar("PATCH", "/api/v1/mes/pieces/QR123/inspect", {
    token: gerarToken("ENGINEER"),
    corpo: { status: "INSPECTED_OK" }
  });
  assertLiberado(eng.status);

  const op = await requisitar("PATCH", "/api/v1/mes/pieces/QR123/inspect", {
    token: gerarToken("OPERATOR"),
    corpo: { status: "INSPECTED_OK" }
  });
  assert.equal(op.status, 403);
});

test("33 Ingestao direta da borda e restrita ao ADMIN", async () => {
  const r = await requisitar("POST", "/api/v1/telemetry/ingest", {
    token: gerarToken("ENGINEER"),
    corpo: {}
  });
  assert.equal(r.status, 403);
});

// ---------------------------------------------------------------- Login / refresh

test("34 Login sem campos deve retornar HTTP 400", async () => {
  const r = await requisitar("POST", "/api/auth/login", { corpo: {} });
  assert.equal(r.status, 400);
});

test("35 Login com senha errada deve retornar HTTP 401", async () => {
  const r = await login("admin.grupo5", "senha-errada");
  assert.equal(r.status, 401);
});

test("36 Login de usuario inexistente deve retornar HTTP 401", async () => {
  const r = await login("ninguem.grupo9", "qualquer");
  assert.equal(r.status, 401);
});

test("37 Login valido deve retornar HTTP 200 e tokens", { skip: semLogin }, async () => {
  const r = await login("admin.grupo5");
  assert.equal(r.status, 200);

  const corpo = await r.json();
  assert.equal(corpo.token_type, "Bearer");
  assert.equal(corpo.role, "ADMIN");
  assert.ok(corpo.access_token && corpo.refresh_token);

  assert.equal((await acessarRota(corpo.access_token)).status, 200);
});

test("38 Refresh token usado como access token deve retornar HTTP 401", { skip: semLogin }, async () => {
  const corpo = await (await login("admin.grupo5")).json();
  assert.equal((await acessarRota(corpo.refresh_token)).status, 401);
});

test("39 Refresh valido renova e o refresh antigo deixa de valer", { skip: semLogin }, async () => {
  const corpo = await (await login("operator.grupo5")).json();

  const r1 = await requisitar("POST", "/api/auth/refresh", {
    corpo: { refresh_token: corpo.refresh_token }
  });
  assert.equal(r1.status, 200);

  const r2 = await requisitar("POST", "/api/auth/refresh", {
    corpo: { refresh_token: corpo.refresh_token }
  });
  assert.equal(r2.status, 401);
});

test("40 Logout revoga o access token", { skip: semLogin }, async () => {
  const corpo = await (await login("admin.grupo5")).json();

  const r = await requisitar("POST", "/api/auth/logout", {
    token: corpo.access_token,
    corpo: { refresh_token: corpo.refresh_token }
  });
  assert.equal(r.status, 204);

  assert.equal((await acessarRota(corpo.access_token)).status, 401);
});

test("41 /api/auth/me retorna o perfil do token", { skip: semLogin }, async () => {
  const corpo = await (await login("engineer.grupo5")).json();
  const r = await requisitar("GET", "/api/auth/me", { token: corpo.access_token });

  assert.equal(r.status, 200);
  assert.equal((await r.json()).role, "ENGINEER");
});

// ---------------------------------------------------------------- Portal de login

test("42 Portal de login (/) responde a pagina HTML", async () => {
  const r = await fetch(`${BASE_URL}/`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type") || "", /text\/html/);
  assert.match(await r.text(), /Portal de acesso/);
});

test("43 Painel e script do portal estao publicados", async () => {
  for (const arquivo of ["/painel.html", "/app.js", "/style.css"]) {
    const r = await fetch(`${BASE_URL}${arquivo}`);
    assert.equal(r.status, 200, arquivo);
    await r.arrayBuffer();
  }
});

test("44 Arquivos fora de public/ nao sao servidos", async () => {
  for (const arquivo of ["/server.js", "/package.json", "/.env", "/src/config.js"]) {
    const r = await fetch(`${BASE_URL}${arquivo}`);
    assert.equal(r.status, 404, arquivo);
    await r.arrayBuffer();
  }
});
