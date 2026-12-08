// Configuracao central do auth-gateway (Grupo 5 - SMART 4.0 Planta N2).
// Todos os segredos chegam por variaveis de ambiente:
// - localmente pelo arquivo .env (protegido pelo .gitignore);
// - no Cloud Run pelo Secret Manager (--set-secrets).

require("dotenv").config();

// Os quatro perfis RBAC aprovados.
const PERFIS = ["OPERATOR", "ENGINEER", "MANAGER", "ADMIN"];

// As cinco origens autorizadas (whitelist de origens).
const ORIGENS = [1, 2, 3, 4, 5].map((i) => `unidade1-grupo${i}`);

function lerSegredo(nome, obrigatorio) {
  const valor = process.env[nome];

  if (!valor) {
    if (obrigatorio) {
      throw new Error(`Configure a variavel ${nome}.`);
    }
    return null;
  }

  if (valor.length < 32) {
    throw new Error(`${nome} deve possuir pelo menos 32 caracteres.`);
  }

  return valor;
}

// Converte "2026-12-07T00:00:00Z" ou "1796000000" em segundos Unix.
function lerInstante(nome) {
  const valor = process.env[nome];

  if (!valor) {
    return null;
  }

  const numero = Number(valor);
  const segundos = Number.isFinite(numero)
    ? numero
    : Math.floor(Date.parse(valor) / 1000);

  if (!Number.isFinite(segundos)) {
    throw new Error(`${nome} deve ser um timestamp Unix ou uma data ISO.`);
  }

  return segundos;
}

// Lista de usuarios para o login (JSON com hashes scrypt, nunca senhas puras).
function lerUsuarios() {
  let bruto = (process.env.AUTH_USERS || "").trim();

  if (!bruto) {
    return [];
  }

  // "docker run --env-file" nao remove as aspas simples usadas no .env.
  if (bruto.startsWith("'") && bruto.endsWith("'")) {
    bruto = bruto.slice(1, -1);
  }

  let lista;

  try {
    lista = JSON.parse(bruto);
  } catch {
    throw new Error("AUTH_USERS deve conter um JSON valido.");
  }

  if (!Array.isArray(lista)) {
    throw new Error("AUTH_USERS deve ser uma lista.");
  }

  for (const u of lista) {
    if (
      typeof u.usuario !== "string" ||
      !PERFIS.includes(u.role) ||
      !ORIGENS.includes(u.origem) ||
      typeof u.senhaHash !== "string"
    ) {
      throw new Error(`Usuario invalido em AUTH_USERS: ${u && u.usuario}`);
    }
  }

  return lista;
}

function lerLista(nome) {
  return (process.env[nome] || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

const config = {
  PORT: Number(process.env.PORT) || 3000,
  PERFIS,
  ORIGENS,

  // Segredo atual e, durante a rotacao, o segredo anterior.
  JWT_SECRET: lerSegredo("JWT_SECRET", true),
  JWT_SECRET_ANTERIOR: lerSegredo("JWT_SECRET_ANTERIOR", false),

  // Revogacao em massa: tokens emitidos antes deste instante sao rejeitados.
  TOKENS_VALIDOS_APOS: lerInstante("TOKENS_VALIDOS_APOS"),

  ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL || "1h",
  REFRESH_TOKEN_TTL: process.env.REFRESH_TOKEN_TTL || "7d",

  USUARIOS: lerUsuarios(),

  // Microsservicos (URL base, sem caminho). O caminho real e repassado inteiro.
  // G1 iot-service: /api/v1/telemetry/* | G2 cobot-service: /api/v1/cobot/* | G3 mes-service: /api/v1/mes/*
  SERVICOS: {
    "/api/v1/telemetry": process.env.IOT_SERVICE_URL || null,
    "/api/v1/cobot": process.env.COBOT_SERVICE_URL || null,
    "/api/v1/mes": process.env.MES_SERVICE_URL || null
  },

  UPSTREAM_TIMEOUT_MS: Number(process.env.UPSTREAM_TIMEOUT_MS) || 10000,

  // Origens do navegador liberadas para CORS (vazio = sem CORS, uso via rewrite da Vercel).
  CORS_ORIGINS: lerLista("CORS_ORIGINS"),

  // Limite de tentativas de login por IP a cada minuto.
  LOGIN_MAX_TENTATIVAS: Number(process.env.LOGIN_MAX_TENTATIVAS) || 30
};

module.exports = config;
