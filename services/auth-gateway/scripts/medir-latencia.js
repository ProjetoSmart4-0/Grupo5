// Mede a latencia (p50, p95, p99) de uma rota do Gateway.
// Meta da Sprint 3: p95 < 200 ms com HTTP 200 nas rotas autorizadas.
//
// Uso:
//   node scripts/medir-latencia.js --url https://SEU-SERVICO.run.app/health --n 200
//   node scripts/medir-latencia.js --url http://localhost:8080/api/v1/test/admin --admin --n 200 --saida ../../docs/evidence/sprint3/latencia-local.md
//
// --admin: assina um token ADMIN com o JWT_SECRET do .env (somente local).
// --token-env NOME: usa o token guardado na variavel de ambiente NOME.

require("dotenv").config();

const fs = require("node:fs");

function arg(nome, padrao) {
  const i = process.argv.indexOf(nome);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

const URL_ALVO = arg("--url", "http://localhost:3000/health");
const N = Number(arg("--n", "100"));
const AQUECIMENTO = Number(arg("--aquecimento", "5"));

function obterToken() {
  if (process.argv.includes("--admin")) {
    const jwt = require("jsonwebtoken");
    return jwt.sign(
      { sub: "unidade1-grupo5", role: "ADMIN", origem: "unidade1-grupo5" },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "10m" }
    );
  }

  const nomeVar = arg("--token-env", null);
  return nomeVar ? process.env[nomeVar] : null;
}

function percentil(ordenados, p) {
  const i = Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1);
  return ordenados[Math.max(0, i)];
}

async function main() {
  const token = obterToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const tempos = [];
  const status = {};

  for (let i = 0; i < AQUECIMENTO + N; i += 1) {
    const inicio = performance.now();
    const r = await fetch(URL_ALVO, { headers });
    await r.arrayBuffer();
    const ms = performance.now() - inicio;

    if (i >= AQUECIMENTO) {
      tempos.push(ms);
      status[r.status] = (status[r.status] || 0) + 1;
    }
  }

  const ord = [...tempos].sort((a, b) => a - b);
  const p95 = percentil(ord, 95);
  const resultado = p95 < 200 && Object.keys(status).every((s) => s === "200") ? "PASS" : "FAIL";

  const relatorio = [
    "# Medicao de latencia - Sprint 3",
    "",
    `- Data e hora: ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
    `- URL: ${URL_ALVO}`,
    `- Requisicoes medidas: ${N} (aquecimento: ${AQUECIMENTO})`,
    `- Status HTTP: ${JSON.stringify(status)}`,
    `- p50: ${percentil(ord, 50).toFixed(1)} ms`,
    `- p95: ${p95.toFixed(1)} ms`,
    `- p99: ${percentil(ord, 99).toFixed(1)} ms`,
    `- Maximo: ${ord[ord.length - 1].toFixed(1)} ms`,
    `- Meta: p95 < 200 ms com HTTP 200`,
    `- Resultado: ${resultado}`,
    ""
  ].join("\n");

  console.log(relatorio);

  const saida = arg("--saida", null);

  if (saida) {
    fs.writeFileSync(saida, relatorio, "utf8");
    console.log(`Relatorio salvo em ${saida}`);
  }
}

main().catch((erro) => {
  console.error("Falha na medicao:", erro.message);
  process.exit(1);
});
