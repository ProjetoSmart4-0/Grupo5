// Portal de login - Grupo 5 (SMART 4.0 Planta N2)
// Conversa com o auth-gateway na mesma origem: /api/auth/* e /api/v1/*.
// Os tokens ficam no sessionStorage desta aba (somem ao fechar a aba).

const CHAVE_SESSAO = "smart40.sessao";

function lerSessao() {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE_SESSAO)) || null;
  } catch {
    return null;
  }
}

function salvarSessao(dados) {
  sessionStorage.setItem(
    CHAVE_SESSAO,
    JSON.stringify({
      access_token: dados.access_token,
      refresh_token: dados.refresh_token,
      usuario: dados.usuario,
      role: dados.role,
      origem: dados.origem
    })
  );
}

function limparSessao() {
  sessionStorage.removeItem(CHAVE_SESSAO);
}

// Envia JSON e devolve { ok, status, ...resposta } (mesmo formato das telas originais).
async function enviar(url, dados, opcoes = {}) {
  try {
    const headers = { "Content-Type": "application/json", ...(opcoes.headers || {}) };
    const r = await fetch(url, {
      method: opcoes.metodo || "POST",
      headers,
      body: opcoes.metodo === "GET" ? undefined : JSON.stringify(dados || {})
    });
    let corpo = {};
    try { corpo = await r.json(); } catch { /* resposta sem JSON (ex.: 204) */ }
    return { ok: r.ok, status: r.status, ...corpo };
  } catch {
    return { ok: false, status: 0, erro: "Sem conexão com o servidor. Tente de novo." };
  }
}

// Mensagens amigáveis para os códigos do gateway.
function mensagemErro(r) {
  if (r.status === 429) return "Muitas tentativas de login. Aguarde 1 minuto e tente de novo.";
  if (r.status === 401) return "Usuário ou senha incorretos.";
  if (r.status === 400) return r.erro || "Informe usuário e senha.";
  if (r.status === 0) return r.erro;
  return r.erro || "Algo deu errado. Tente de novo.";
}

async function entrar(usuario, senha) {
  const r = await enviar("/api/auth/login", { usuario: usuario.trim(), senha });
  if (r.ok) salvarSessao(r);
  return r;
}

// Troca o refresh token por um par novo (o antigo é revogado pelo gateway).
async function renovar() {
  const s = lerSessao();
  if (!s || !s.refresh_token) return false;

  const r = await enviar("/api/auth/refresh", { refresh_token: s.refresh_token });
  if (!r.ok) { limparSessao(); return false; }

  salvarSessao(r);
  return true;
}

// Chamada autenticada: envia o Bearer e, se receber 401, renova uma vez e repete.
async function api(url, opcoes = {}, jaRenovou = false) {
  const s = lerSessao();
  const headers = { ...(opcoes.headers || {}) };
  if (s) headers.Authorization = `Bearer ${s.access_token}`;

  let r;
  try {
    r = await fetch(url, { ...opcoes, headers });
  } catch {
    return { ok: false, status: 0, erro: "Sem conexão com o servidor." };
  }

  if (r.status === 401 && !jaRenovou && (await renovar())) {
    return api(url, opcoes, true);
  }

  let corpo = {};
  try { corpo = await r.json(); } catch { /* sem JSON */ }
  return { ok: r.ok, status: r.status, ...corpo };
}

async function sair() {
  const s = lerSessao();
  if (s) {
    await enviar("/api/auth/logout", { refresh_token: s.refresh_token }, {
      headers: { Authorization: `Bearer ${s.access_token}` }
    });
  }
  limparSessao();
  location.href = "index.html";
}

// Mostra a caixa de aviso (verde se ok, vermelha se erro).
function mostrarAviso(texto, ok = true) {
  const aviso = document.getElementById("aviso");
  aviso.textContent = texto;
  aviso.classList.toggle("erro", !ok);
  aviso.classList.remove("d-none");
  return aviso;
}
