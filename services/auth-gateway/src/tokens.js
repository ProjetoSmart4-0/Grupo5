// Emissao, validacao, revogacao e rotacao de tokens JWT (HS256).

const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const config = require("./config");

class ErroToken extends Error {}

// Lista de revogacao (jti -> exp em segundos).
// Observacao: fica na memoria de cada instancia do Cloud Run.
// Para revogar TODOS os tokens em todas as instancias, use
// TOKENS_VALIDOS_APOS ou a troca do JWT_SECRET (rotacao).
const revogados = new Map();

function agoraSegundos() {
  return Math.floor(Date.now() / 1000);
}

function limparRevogados() {
  const agora = agoraSegundos();

  for (const [jti, exp] of revogados) {
    if (exp < agora) {
      revogados.delete(jti);
    }
  }
}

setInterval(limparRevogados, 10 * 60 * 1000).unref();

function revogar(payload) {
  if (payload && typeof payload.jti === "string") {
    revogados.set(payload.jti, payload.exp || agoraSegundos() + 86400);
  }
}

function emitir(conta, tipo) {
  const ttl =
    tipo === "refresh" ? config.REFRESH_TOKEN_TTL : config.ACCESS_TOKEN_TTL;

  return jwt.sign(
    {
      sub: conta.origem,
      role: conta.role,
      origem: conta.origem,
      usuario: conta.usuario,
      tipo
    },
    config.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: ttl,
      jwtid: crypto.randomUUID()
    }
  );
}

// Emite um par access + refresh para a conta autenticada.
function emitirPar(conta) {
  const accessToken = emitir(conta, "access");
  const refreshToken = emitir(conta, "refresh");
  const { iat, exp } = jwt.decode(accessToken);

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: "Bearer",
    expires_in: exp - iat
  };
}

// Valida a assinatura com o segredo atual e, durante a janela de rotacao,
// tambem com o segredo anterior.
function verificarAssinatura(token) {
  const opcoes = { algorithms: ["HS256"] };

  try {
    return jwt.verify(token, config.JWT_SECRET, opcoes);
  } catch (erro) {
    if (
      config.JWT_SECRET_ANTERIOR &&
      erro.name === "JsonWebTokenError" &&
      erro.message === "invalid signature"
    ) {
      return jwt.verify(token, config.JWT_SECRET_ANTERIOR, opcoes);
    }

    throw erro;
  }
}

// Retorna as claims do token ou lanca um erro (o chamador responde HTTP 401).
function validar(token, tipoEsperado = "access") {
  const p = verificarAssinatura(token);

  if (
    !p ||
    typeof p !== "object" ||
    !config.ORIGENS.includes(p.sub) ||
    !config.ORIGENS.includes(p.origem) ||
    p.sub !== p.origem ||
    typeof p.role !== "string" ||
    !Number.isFinite(p.exp)
  ) {
    throw new ErroToken("Claims obrigatorias invalidas");
  }

  // Tokens de teste antigos (gerador Python) nao possuem "tipo": sao de acesso.
  const tipo = p.tipo || "access";

  if (tipo !== tipoEsperado) {
    throw new ErroToken("Tipo de token invalido para esta operacao");
  }

  if (
    config.TOKENS_VALIDOS_APOS !== null &&
    (!Number.isFinite(p.iat) || p.iat < config.TOKENS_VALIDOS_APOS)
  ) {
    throw new ErroToken("Token revogado");
  }

  if (p.jti && revogados.has(p.jti)) {
    throw new ErroToken("Token revogado");
  }

  return p;
}

module.exports = { ErroToken, emitirPar, validar, revogar };
