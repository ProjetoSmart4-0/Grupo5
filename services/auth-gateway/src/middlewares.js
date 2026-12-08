// Middlewares de seguranca do auth-gateway.

const crypto = require("node:crypto");
const config = require("./config");
const tokens = require("./tokens");
const rbac = require("./rbac");
const { registrar } = require("./log");

// Responde com erro e registra a rejeicao (evidencia auditavel).
function negar(req, res, status, erro, motivo) {
  registrar("WARNING", "acesso_negado", {
    status,
    motivo,
    metodo: req.method,
    rota: req.caminhoNormalizado || req.path,
    origem: req.usuario ? req.usuario.origem : undefined,
    role: req.usuario ? req.usuario.role : undefined,
    ip: req.ip,
    request_id: req.requestId
  });

  return res.status(status).json({ erro });
}

// Identificador da requisicao, tempo de resposta e log de acesso.
function registrarRequisicao(req, res, next) {
  const inicio = process.hrtime.bigint();

  req.requestId =
    typeof req.headers["x-request-id"] === "string" &&
    /^[\w-]{1,64}$/.test(req.headers["x-request-id"])
      ? req.headers["x-request-id"]
      : crypto.randomUUID();

  res.setHeader("X-Request-Id", req.requestId);

  const writeHead = res.writeHead;

  res.writeHead = function (...args) {
    const ms = Number(process.hrtime.bigint() - inicio) / 1e6;

    if (!this.headersSent) {
      this.setHeader("X-Response-Time", `${ms.toFixed(1)}ms`);
    }

    return writeHead.apply(this, args);
  };

  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - inicio) / 1e6;

    registrar("INFO", "requisicao", {
      metodo: req.method,
      rota: req.caminhoNormalizado || req.path,
      status: res.statusCode,
      latencia_ms: Number(ms.toFixed(1)),
      origem: req.usuario ? req.usuario.origem : undefined,
      role: req.usuario ? req.usuario.role : undefined,
      request_id: req.requestId
    });
  });

  next();
}

function cabecalhosSeguranca(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
}

// CORS somente para as origens configuradas.
// Com o rewrite da Vercel (/api/* no mesmo dominio), o CORS nao e necessario.
function cors(req, res, next) {
  const origem = req.headers.origin;

  if (origem && config.CORS_ORIGINS.includes(origem)) {
    res.setHeader("Access-Control-Allow-Origin", origem);
    res.setHeader("Vary", "Origin");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type, X-Request-Id"
    );
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
    res.setHeader("Access-Control-Max-Age", "600");

    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
  }

  next();
}

// Normaliza o caminho (resolve "..") e traduz prefixos curtos
// (/api/iot, /api/cobot, /api/mes) para o caminho real do servico,
// para que RBAC e roteamento usem exatamente o mesmo destino.
function normalizarCaminho(req, res, next) {
  const bruto = req.originalUrl.split("?")[0];

  if (/%2f|%5c/i.test(bruto) || bruto.includes("\\")) {
    return res.status(400).json({ erro: "Caminho invalido" });
  }

  const url = new URL(req.originalUrl, "http://gateway.local");

  req.caminhoNormalizado = rbac.caminhoCanonico(url.pathname);
  req.consulta = url.search;
  req.parametros = url.searchParams;

  next();
}

// Le o token: cabecalho Authorization (padrao) ou, somente em GET de rotas
// de streaming (SSE), o parametro ?token= ou ?access_token= da URL.
function extrairToken(req) {
  const authorization = req.headers.authorization;

  if (authorization) {
    return /^Bearer \S+$/i.test(authorization) ? authorization.split(" ")[1] : null;
  }

  if (req.method === "GET" && rbac.ehStreaming(req.caminhoNormalizado || "")) {
    const daUrl = req.parametros && (req.parametros.get("token") || req.parametros.get("access_token"));

    if (daUrl) {
      req.tokenViaUrl = true;
      return daUrl;
    }
  }

  return null;
}

// Autenticacao JWT: retorna 401 se o token estiver ausente, invalido,
// expirado, revogado ou sem as claims obrigatorias.
function autenticarToken(req, res, next) {
  const token = extrairToken(req);

  if (!token) {
    return negar(req, res, 401, "Token de acesso ausente ou invalido", "token_ausente");
  }

  try {
    req.usuario = tokens.validar(token, "access");
    req.tokenAcesso = token;
    return next();
  } catch (erro) {
    if (erro instanceof tokens.ErroToken) {
      return negar(req, res, 401, erro.message, "claims_ou_revogacao");
    }

    return negar(req, res, 401, "Token invalido ou expirado", erro.name);
  }
}

// RBAC fixo (usado na rota demonstrativa).
function autorizarPerfil(...perfisPermitidos) {
  return (req, res, next) => {
    if (
      !config.PERFIS.includes(req.usuario.role) ||
      !perfisPermitidos.includes(req.usuario.role)
    ) {
      return negar(req, res, 403, "Usuario sem permissao", "perfil_sem_permissao");
    }

    next();
  };
}

function lerCorpoJson(req) {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return null;
  }

  try {
    return JSON.parse(req.body.toString("utf8"));
  } catch {
    return null;
  }
}

const COMANDOS_EMERGENCIA = ["EMERGENCY_STOP", "EMERGENCY"];

function ehEmergencia(req) {
  if (
    req.method !== "POST" ||
    !rbac.prefixoCasa(req.caminhoNormalizado, "/api/v1/telemetry/commands")
  ) {
    return false;
  }

  const corpo = lerCorpoJson(req);

  return (
    !!corpo &&
    (COMANDOS_EMERGENCIA.includes(corpo.command) ||
      COMANDOS_EMERGENCIA.includes(corpo.comando))
  );
}

// RBAC pelas politicas da matriz (rotas reais encaminhadas aos microsservicos).
function autorizarPorPolitica(req, res, next) {
  const { role, origem, usuario } = req.usuario;

  // EMERGENCY_STOP sempre passa (bypass), com registro auditavel.
  // A emergencia fisica e os intertravamentos locais continuam prevalecendo.
  if (ehEmergencia(req)) {
    registrar("WARNING", "emergency_stop_bypass", {
      role,
      origem,
      usuario,
      ip: req.ip,
      request_id: req.requestId
    });

    return next();
  }

  if (!config.PERFIS.includes(role)) {
    return negar(req, res, 403, "Usuario sem permissao", "perfil_desconhecido");
  }

  const permitidos = rbac.perfisPermitidos(req.method, req.caminhoNormalizado);

  if (!permitidos.includes(role)) {
    return negar(req, res, 403, "Usuario sem permissao", "perfil_sem_permissao");
  }

  next();
}

// Limite simples de tentativas de login por IP (janela de 1 minuto).
const tentativas = new Map();

function limitarLogin(req, res, next) {
  const agora = Date.now();
  const chave = req.ip || "desconhecido";
  const registro = tentativas.get(chave);

  if (!registro || agora - registro.inicio > 60000) {
    tentativas.set(chave, { inicio: agora, total: 1 });
    return next();
  }

  registro.total += 1;

  if (registro.total > config.LOGIN_MAX_TENTATIVAS) {
    res.setHeader("Retry-After", "60");
    return negar(req, res, 429, "Muitas tentativas de login. Aguarde 1 minuto.", "limite_login");
  }

  next();
}

setInterval(() => {
  const agora = Date.now();

  for (const [chave, registro] of tentativas) {
    if (agora - registro.inicio > 60000) {
      tentativas.delete(chave);
    }
  }
}, 60000).unref();

// Tratamento final de erros (nunca expoe detalhes internos).
// eslint-disable-next-line no-unused-vars
function tratarErros(erro, req, res, next) {
  if (erro && erro.type === "entity.parse.failed") {
    return res.status(400).json({ erro: "JSON invalido" });
  }

  if (erro && erro.type === "entity.too.large") {
    return res.status(413).json({ erro: "Corpo da requisicao muito grande" });
  }

  registrar("ERROR", "erro_interno", {
    rota: req.caminhoNormalizado,
    detalhe: erro && erro.message,
    request_id: req.requestId
  });

  if (res.headersSent) {
    return res.end();
  }

  return res.status(500).json({ erro: "Erro interno" });
}

module.exports = {
  registrarRequisicao,
  cabecalhosSeguranca,
  cors,
  normalizarCaminho,
  autenticarToken,
  autorizarPerfil,
  autorizarPorPolitica,
  limitarLogin,
  tratarErros
};
