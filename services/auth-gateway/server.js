// auth-gateway - SMART 4.0 Planta N2 - Grupo 5
// Portaria digital: autentica (JWT HS256), autoriza (RBAC) e encaminha
// as requisicoes para os microsservicos de IoT, Cobot e MES.

const path = require("node:path");
const express = require("express");
const config = require("./src/config");
const m = require("./src/middlewares");
const rotasAuth = require("./src/rotas-auth");
const { encaminhar } = require("./src/proxy");
const { registrar } = require("./src/log");
const { version } = require("./package.json");

const app = express();

app.disable("x-powered-by");

// Cloud Run fica atras de um balanceador do Google (um proxy).
app.set("trust proxy", 1);

app.use(m.registrarRequisicao);
app.use(m.cabecalhosSeguranca);
app.use(m.cors);
app.use(m.normalizarCaminho);

// Rota publica de saude.
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "smart40-auth-gateway",
    versao: version
  });
});

// Portal de login do Grupo 5 (telas estaticas em public/: index.html e painel.html).
app.use(express.static(path.join(__dirname, "public"), { index: "index.html" }));

// Login, refresh, logout e /me.
app.use("/api/auth", rotasAuth);

// Todas as demais rotas /api exigem JWT valido.
app.use("/api", m.autenticarToken);

// Rota demonstrativa exclusiva do perfil ADMIN (mantida para os testes).
app.get("/api/v1/test/admin", m.autorizarPerfil("ADMIN"), (req, res) => {
  res.status(200).json({
    mensagem: "Acesso autorizado",
    perfil: req.usuario.role,
    origem: req.usuario.origem
  });
});

// Rotas reais: RBAC por rota + encaminhamento ao microsservico.
// Caminhos reais (/api/v1/...) e prefixos curtos (/api/iot, /api/cobot, /api/mes).
app.use(
  [
    "/api/v1/telemetry",
    "/api/v1/cobot",
    "/api/v1/mes",
    "/api/iot",
    "/api/cobot",
    "/api/mes"
  ],
  express.raw({ type: () => true, limit: "1mb" }),
  m.autorizarPorPolitica,
  encaminhar
);

// Demais rotas /api ainda nao implementadas.
app.use("/api", (req, res) => {
  res.status(501).json({ erro: "Funcionalidade ainda nao implementada" });
});

app.use((req, res) => {
  res.status(404).json({ erro: "Rota inexistente" });
});

app.use(m.tratarErros);

if (require.main === module) {
  app.listen(config.PORT, "0.0.0.0", () => {
    console.log(`Auth Gateway rodando na porta ${config.PORT}`);

    registrar("INFO", "gateway_iniciado", {
      porta: config.PORT,
      versao: version,
      usuarios_cadastrados: config.USUARIOS.length,
      servicos: Object.fromEntries(
        Object.entries(config.SERVICOS).map(([k, v]) => [k, Boolean(v)])
      ),
      rotacao_ativa: Boolean(config.JWT_SECRET_ANTERIOR),
      cors_origens: config.CORS_ORIGINS.length
    });
  });
}

module.exports = app;
