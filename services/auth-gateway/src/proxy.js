// Proxy reverso do Gateway para os microsservicos internos.
// Suporta respostas em streaming (SSE do MES/OEE do Grupo 3).

const { Readable } = require("node:stream");
const config = require("./config");
const { prefixoCasa } = require("./rbac");
const { registrar } = require("./log");

// Cabecalhos que nao devem ser repassados entre conexoes.
const NAO_REPASSAR = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "content-encoding"
]);

function servicoDestino(caminho) {
  const prefixo = Object.keys(config.SERVICOS).find((p) =>
    prefixoCasa(caminho, p)
  );

  return prefixo ? config.SERVICOS[prefixo] : null;
}

async function encaminhar(req, res) {
  const base = servicoDestino(req.caminhoNormalizado);

  // Servico ainda nao integrado: mantem o comportamento HTTP 501.
  if (!base) {
    return res.status(501).json({ erro: "Funcionalidade ainda nao implementada" });
  }

  const destino =
    base.replace(/\/+$/, "") + req.caminhoNormalizado + (req.consulta || "");

  const headers = {};

  for (const [nome, valor] of Object.entries(req.headers)) {
    const n = nome.toLowerCase();

    // Remove cabecalhos de identidade enviados pelo cliente (evita falsificacao).
    if (!NAO_REPASSAR.has(n) && !n.startsWith("x-user-")) {
      headers[n] = valor;
    }
  }

  // Identidade validada pelo Gateway, repassada aos servicos internos.
  headers["x-user-sub"] = req.usuario.sub;
  headers["x-user-role"] = req.usuario.role;
  headers["x-user-origem"] = req.usuario.origem;

  if (req.usuario.usuario) {
    headers["x-user-usuario"] = String(req.usuario.usuario);
  }

  // Token recebido pela URL (SSE): repassa tambem no cabecalho padrao.
  if (!headers.authorization && req.tokenAcesso) {
    headers.authorization = `Bearer ${req.tokenAcesso}`;
  }

  headers["x-request-id"] = req.requestId;
  headers["x-forwarded-for"] = req.ip || "";

  const temCorpo =
    !["GET", "HEAD"].includes(req.method) &&
    Buffer.isBuffer(req.body) &&
    req.body.length > 0;

  const controle = new AbortController();
  const timer = setTimeout(
    () => controle.abort(new Error("timeout")),
    config.UPSTREAM_TIMEOUT_MS
  );

  // Cancela a chamada ao servico se o cliente desconectar (ex.: SSE fechado).
  res.on("close", () => {
    if (!res.writableFinished) {
      controle.abort(new Error("cliente desconectado"));
    }
  });

  let resposta;

  try {
    resposta = await fetch(destino, {
      method: req.method,
      headers,
      body: temCorpo ? req.body : undefined,
      redirect: "manual",
      signal: controle.signal
    });
  } catch (erro) {
    clearTimeout(timer);

    const timeout = controle.signal.aborted;

    registrar("ERROR", "servico_indisponivel", {
      destino: new URL(destino).host,
      rota: req.caminhoNormalizado,
      timeout,
      request_id: req.requestId
    });

    if (res.headersSent) {
      return res.end();
    }

    return res.status(timeout ? 504 : 502).json({
      erro: timeout
        ? "Tempo de resposta do servico excedido"
        : "Servico indisponivel"
    });
  }

  // Cabecalhos recebidos: o tempo limite vale so ate a resposta comecar.
  clearTimeout(timer);

  // O Gateway ja validou o token. Se o servico ainda responde 401, a falha e
  // de configuracao do servico (ex.: JWT_SECRET diferente), nao da sessao do
  // usuario. Devolver 401 faria o front encerrar a sessao; por isso vira 502.
  if (resposta.status === 401) {
    controle.abort(new Error("servico recusou o token"));

    registrar("ERROR", "servico_recusou_token", {
      destino: new URL(destino).host,
      rota: req.caminhoNormalizado,
      request_id: req.requestId
    });

    return res.status(502).json({
      erro: "O servico recusou o token validado pelo Gateway (verifique o JWT_SECRET do servico)",
      servico: new URL(destino).host
    });
  }

  res.status(resposta.status);

  resposta.headers.forEach((valor, nome) => {
    if (!NAO_REPASSAR.has(nome) && nome !== "set-cookie") {
      res.setHeader(nome, valor);
    }
  });

  if (typeof resposta.headers.getSetCookie === "function") {
    const cookies = resposta.headers.getSetCookie();

    if (cookies.length) {
      res.setHeader("set-cookie", cookies);
    }
  }

  if (!resposta.body || req.method === "HEAD") {
    return res.end();
  }

  if ((resposta.headers.get("content-type") || "").includes("text/event-stream")) {
    res.flushHeaders();
  }

  Readable.fromWeb(resposta.body)
    .on("error", () => res.destroy())
    .pipe(res);
}

module.exports = { encaminhar };
