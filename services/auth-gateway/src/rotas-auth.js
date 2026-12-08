// Rotas /api/auth/* : login, refresh, logout e consulta do usuario autenticado.
// Login e refresh sao publicos (exigem credenciais ou refresh token no corpo).

const express = require("express");
const config = require("./config");
const tokens = require("./tokens");
const { conferirSenha, HASH_FICTICIO } = require("./senhas");
const { autenticarToken, limitarLogin } = require("./middlewares");
const { registrar } = require("./log");

const router = express.Router();

router.use(express.json({ limit: "10kb" }));

function buscarConta(usuario) {
  return config.USUARIOS.find((u) => u.usuario === usuario) || null;
}

function respostaTokens(conta) {
  return {
    ...tokens.emitirPar(conta),
    usuario: conta.usuario,
    role: conta.role,
    origem: conta.origem
  };
}

// POST /api/auth/login { usuario, senha }
router.post("/login", limitarLogin, (req, res) => {
  const { usuario, senha } = req.body || {};

  if (
    typeof usuario !== "string" ||
    typeof senha !== "string" ||
    !usuario ||
    !senha
  ) {
    return res.status(400).json({ erro: "Informe usuario e senha" });
  }

  const conta = buscarConta(usuario);
  const senhaConfere = conferirSenha(senha, conta ? conta.senhaHash : HASH_FICTICIO);

  if (!conta || !senhaConfere) {
    registrar("WARNING", "login_falhou", { usuario, ip: req.ip, request_id: req.requestId });
    return res.status(401).json({ erro: "Usuario ou senha invalidos" });
  }

  registrar("INFO", "login_ok", {
    usuario: conta.usuario,
    role: conta.role,
    origem: conta.origem,
    request_id: req.requestId
  });

  return res.status(200).json(respostaTokens(conta));
});

// POST /api/auth/refresh { refresh_token }
// O refresh token usado e revogado (rotacao): cada um so pode ser usado uma vez.
router.post("/refresh", (req, res) => {
  const { refresh_token: refreshToken } = req.body || {};

  if (typeof refreshToken !== "string" || !refreshToken) {
    return res.status(400).json({ erro: "Informe o refresh_token" });
  }

  let payload;

  try {
    payload = tokens.validar(refreshToken, "refresh");
  } catch {
    return res.status(401).json({ erro: "Refresh token invalido, expirado ou revogado" });
  }

  // Le a conta novamente: mudancas de perfil valem a partir do proximo refresh.
  const conta = buscarConta(payload.usuario);

  if (!conta) {
    return res.status(401).json({ erro: "Usuario inexistente ou desativado" });
  }

  tokens.revogar(payload);

  return res.status(200).json(respostaTokens(conta));
});

// POST /api/auth/logout (Bearer) { refresh_token? }
router.post("/logout", autenticarToken, (req, res) => {
  tokens.revogar(req.usuario);

  const { refresh_token: refreshToken } = req.body || {};

  if (typeof refreshToken === "string" && refreshToken) {
    try {
      const payload = tokens.validar(refreshToken, "refresh");

      if (payload.usuario === req.usuario.usuario) {
        tokens.revogar(payload);
      }
    } catch {
      // Refresh ja invalido: nada a revogar.
    }
  }

  registrar("INFO", "logout", {
    usuario: req.usuario.usuario,
    origem: req.usuario.origem,
    request_id: req.requestId
  });

  return res.status(204).end();
});

// GET /api/auth/me (Bearer)
router.get("/me", autenticarToken, (req, res) => {
  const { sub, usuario, role, origem, exp } = req.usuario;

  res.status(200).json({ sub, usuario: usuario || null, role, origem, exp });
});

router.use((req, res) => {
  res.status(404).json({ erro: "Rota de autenticacao inexistente" });
});

module.exports = router;
