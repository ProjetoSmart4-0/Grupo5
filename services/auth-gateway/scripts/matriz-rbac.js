// Teste da matriz RBAC por rota e por papel contra um Gateway em execucao.
// Gera a tabela em Markdown para docs/evidence/sprint3/.
//
// Uso:
//   node scripts/matriz-rbac.js                       (BASE_URL padrao http://localhost:3000)
//   set BASE_URL=http://localhost:8080 && node scripts/matriz-rbac.js --saida ../../docs/evidence/sprint3/matriz-rbac-docker.md
//
// Os tokens sao assinados com o JWT_SECRET do .env local (nunca sao impressos).
// Resultado "liberado" = o Gateway deixou passar (200 do servico ou 501 se o
// servico ainda nao estiver integrado). 401/403 = bloqueado pelo Gateway.

require("dotenv").config();

const fs = require("node:fs");
const jwt = require("jsonwebtoken");
const { perfisPermitidos } = require("../src/rbac");

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const SEGREDO = process.env.JWT_SECRET;

if (!SEGREDO) {
  console.error("JWT_SECRET nao configurado.");
  process.exit(1);
}

const PERFIS = ["OPERATOR", "ENGINEER", "MANAGER", "ADMIN"];

const ROTAS = [
  { metodo: "GET", caminho: "/api/iot/telemetry" },
  { metodo: "POST", caminho: "/api/iot/commands", corpo: { comando: "START", estacao: "processo" } },
  { metodo: "POST", caminho: "/api/iot/config", corpo: { parametro: "tempo_ciclo", valor: 10 } },
  { metodo: "GET", caminho: "/api/cobot/status" },
  { metodo: "POST", caminho: "/api/cobot/commands", corpo: { comando: "MOVE_HOME" } },
  { metodo: "GET", caminho: "/api/mes/oee" },
  { metodo: "GET", caminho: "/api/mes/orders" },
  { metodo: "POST", caminho: "/api/mes/orders", corpo: { produto: "kit-a", quantidade: 1 } },
  { metodo: "GET", caminho: "/api/v1/test/admin" }
];

function token(role) {
  return jwt.sign(
    { sub: "unidade1-grupo5", role, origem: "unidade1-grupo5" },
    SEGREDO,
    { algorithm: "HS256", expiresIn: "5m" }
  );
}

async function chamar(rota, authorization) {
  const headers = {};

  if (authorization) headers.Authorization = authorization;
  if (rota.corpo) headers["Content-Type"] = "application/json";

  const r = await fetch(BASE_URL + rota.caminho, {
    method: rota.metodo,
    headers,
    body: rota.corpo ? JSON.stringify(rota.corpo) : undefined
  });

  await r.arrayBuffer();
  return r.status;
}

function esperadoPara(rota, role) {
  const permitidos =
    rota.caminho === "/api/v1/test/admin"
      ? ["ADMIN"]
      : perfisPermitidos(rota.metodo, rota.caminho);

  return permitidos.includes(role) ? "liberado" : 403;
}

function confere(esperado, obtido) {
  if (esperado === "liberado") return obtido !== 401 && obtido !== 403;
  return esperado === obtido;
}

async function main() {
  const linhas = [];
  let falhas = 0;
  let total = 0;

  const registrar = (rota, cenario, esperado, obtido) => {
    const ok = confere(esperado, obtido);
    total += 1;
    if (!ok) falhas += 1;
    linhas.push(
      `| ${rota.metodo} ${rota.caminho} | ${cenario} | ${esperado} | ${obtido} | ${ok ? "PASS" : "FAIL"} |`
    );
  };

  for (const rota of ROTAS) {
    registrar(rota, "sem token", 401, await chamar(rota));
    registrar(rota, "token invalido", 401, await chamar(rota, "Bearer token-invalido"));

    for (const role of PERFIS) {
      registrar(rota, role, esperadoPara(rota, role), await chamar(rota, `Bearer ${token(role)}`));
    }
  }

  // EMERGENCY_STOP sempre passa para qualquer perfil autenticado.
  const emergencia = {
    metodo: "POST",
    caminho: "/api/iot/commands",
    corpo: { comando: "EMERGENCY_STOP" }
  };

  for (const role of PERFIS) {
    registrar(emergencia, `${role} EMERGENCY_STOP`, "liberado", await chamar(emergencia, `Bearer ${token(role)}`));
  }

  const agora = new Date();
  const relatorio = [
    "# Matriz RBAC por rota e por papel - Sprint 3",
    "",
    `- Data e hora: ${agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
    `- Alvo: ${BASE_URL}`,
    `- Total: ${total} | Aprovados: ${total - falhas} | Falhas: ${falhas}`,
    `- Resultado: ${falhas === 0 ? "PASS" : "FAIL"}`,
    "",
    "\"liberado\" = o Gateway nao bloqueou (HTTP 501 enquanto o servico nao estiver integrado).",
    "",
    "| Rota | Cenario | Esperado | Obtido | Resultado |",
    "|---|---|---|---|---|",
    ...linhas,
    ""
  ].join("\n");

  console.log(relatorio);

  const i = process.argv.indexOf("--saida");

  if (i !== -1 && process.argv[i + 1]) {
    fs.writeFileSync(process.argv[i + 1], relatorio, "utf8");
    console.log(`Relatorio salvo em ${process.argv[i + 1]}`);
  }

  process.exit(falhas === 0 ? 0 : 1);
}

main().catch((erro) => {
  console.error("Falha ao executar a matriz:", erro.message);
  process.exit(1);
});
