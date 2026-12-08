// Gera as contas de login dos 5 grupos (4 perfis cada) para o ambiente
// compartilhado (Cloud Run). Cada conta recebe uma senha aleatoria.
//
// Uso: node scripts/gerar-usuarios.js
//
// Saidas (pasta credenciais-local/, ignorada pelo Git e pelo Docker):
// - auth-users.json  -> conteudo do segredo AUTH_USERS (somente hashes)
// - credenciais-<grupo>.txt -> senhas a entregar a cada grupo por canal privado
//
// Executar novamente gera senhas novas (rotacao de credenciais).

const fs = require("node:fs");
const path = require("node:path");
const { ORIGENS, gerarContas } = require("./usuarios");

const pasta = path.resolve(__dirname, "..", "credenciais-local");
fs.mkdirSync(pasta, { recursive: true });

const { contas, credenciais } = gerarContas(ORIGENS);

fs.writeFileSync(
  path.join(pasta, "auth-users.json"),
  JSON.stringify(contas),
  { encoding: "utf8", mode: 0o600 }
);

for (const origem of ORIGENS) {
  const linhas = credenciais
    .filter((c) => c.origem === origem)
    .map((c) => `${c.usuario}\t${c.role}\t${c.senha}`);

  fs.writeFileSync(
    path.join(pasta, `credenciais-${origem}.txt`),
    ["usuario\tperfil\tsenha", ...linhas, ""].join("\n"),
    { encoding: "utf8", mode: 0o600 }
  );
}

console.log(`${contas.length} contas geradas em services/auth-gateway/credenciais-local/`);
console.log("auth-users.json -> criar/atualizar o segredo AUTH_USERS no Secret Manager");
console.log("credenciais-*.txt -> entregar a cada grupo por canal privado (nunca no Git ou em prints)");
