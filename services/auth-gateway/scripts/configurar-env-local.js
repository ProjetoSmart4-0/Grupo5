// Cria o arquivo .env LOCAL para desenvolvimento e testes.
// Uso: node scripts/configurar-env-local.js [--forcar]
//
// Gera um JWT_SECRET aleatorio e quatro contas de teste do Grupo 5
// (operator.grupo5, engineer.grupo5, manager.grupo5, admin.grupo5),
// todas com a mesma senha aleatoria, guardada em TEST_LOGIN_PASSWORD.
// O .env e ignorado pelo Git e pelo Docker. Nunca publique este arquivo.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { gerarContas, senhaAleatoria } = require("./usuarios");

const destino = path.resolve(__dirname, "..", ".env");
const forcar = process.argv.includes("--forcar");

if (fs.existsSync(destino) && !forcar) {
  console.log(".env ja existe. Use --forcar para recriar (os tokens antigos deixarao de valer).");
  process.exit(0);
}

const senha = senhaAleatoria();
const { contas } = gerarContas(["unidade1-grupo5"], senha);

const conteudo = [
  "# Gerado por scripts/configurar-env-local.js - NAO publicar",
  "PORT=3000",
  `JWT_SECRET=${crypto.randomBytes(32).toString("hex")}`,
  "ACCESS_TOKEN_TTL=1h",
  "REFRESH_TOKEN_TTL=7d",
  `AUTH_USERS='${JSON.stringify(contas)}'`,
  `TEST_LOGIN_PASSWORD=${senha}`,
  "",
  "# URLs dos microsservicos (deixe vazio enquanto nao estiverem integrados: retorna 501)",
  "IOT_SERVICE_URL=",
  "COBOT_SERVICE_URL=",
  "MES_SERVICE_URL=",
  "",
  "# Origens liberadas para CORS (separadas por virgula). Vazio = sem CORS.",
  "CORS_ORIGINS=",
  ""
].join("\n");

fs.writeFileSync(destino, conteudo, { encoding: "utf8", mode: 0o600 });

console.log(".env criado em services/auth-gateway/.env");
console.log("Contas de teste: operator.grupo5, engineer.grupo5, manager.grupo5, admin.grupo5");
console.log("A senha esta em TEST_LOGIN_PASSWORD dentro do .env (nao tire print).");
