// Funcoes compartilhadas para gerar contas de login (uma por perfil e grupo).

const crypto = require("node:crypto");
const { gerarHash } = require("../src/senhas");

const PERFIS = ["OPERATOR", "ENGINEER", "MANAGER", "ADMIN"];
const ORIGENS = [1, 2, 3, 4, 5].map((i) => `unidade1-grupo${i}`);

// Ex.: ("ADMIN", "unidade1-grupo5") -> "admin.grupo5"
function nomeUsuario(role, origem) {
  return `${role.toLowerCase()}.${origem.replace("unidade1-", "")}`;
}

function senhaAleatoria() {
  return crypto.randomBytes(12).toString("base64url");
}

// Gera contas para as origens informadas.
// senhaUnica: usa a mesma senha para todas (apenas ambiente local de testes).
function gerarContas(origens, senhaUnica = null) {
  const contas = [];
  const credenciais = [];

  for (const origem of origens) {
    for (const role of PERFIS) {
      const usuario = nomeUsuario(role, origem);
      const senha = senhaUnica || senhaAleatoria();

      contas.push({ usuario, role, origem, senhaHash: gerarHash(senha) });
      credenciais.push({ usuario, role, origem, senha });
    }
  }

  return { contas, credenciais };
}

module.exports = { PERFIS, ORIGENS, nomeUsuario, gerarContas, senhaAleatoria };
