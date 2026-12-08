// Hash de senhas com scrypt (biblioteca nativa node:crypto, sem dependencias extras).
// Formato armazenado: scrypt$<salt hex>$<hash hex>

const crypto = require("node:crypto");

const TAMANHO_HASH = 32;

function gerarHash(senha) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(senha), salt, TAMANHO_HASH);

  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function conferirSenha(senha, armazenado) {
  const [algoritmo, saltHex, hashHex] = String(armazenado || "").split("$");

  if (algoritmo !== "scrypt" || !saltHex || !hashHex) {
    return false;
  }

  const esperado = Buffer.from(hashHex, "hex");

  if (esperado.length === 0) {
    return false;
  }

  const obtido = crypto.scryptSync(
    String(senha),
    Buffer.from(saltHex, "hex"),
    esperado.length
  );

  // Comparacao em tempo constante.
  return crypto.timingSafeEqual(esperado, obtido);
}

// Usado quando o usuario nao existe, para que a resposta leve o mesmo tempo
// e nao revele quais usuarios estao cadastrados.
const HASH_FICTICIO = gerarHash(crypto.randomBytes(16).toString("hex"));

module.exports = { gerarHash, conferirSenha, HASH_FICTICIO };
