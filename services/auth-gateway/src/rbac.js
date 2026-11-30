// Matriz RBAC por rota (fonte: docs/decisions/rbac_whitelist_v1.md).
// Os caminhos sao os REAIS dos microsservicos:
//   G1 iot-service  -> /api/v1/telemetry/*
//   G2 cobot-service -> /api/v1/cobot/*
//   G3 mes-service  -> /api/v1/mes/*
// A primeira politica que combinar metodo + caminho e aplicada.
// Rotas sem politica sao permitidas somente ao ADMIN (negacao por padrao).

const LEITURA = ["GET", "HEAD"];
const ESCRITA = ["POST", "PUT", "PATCH", "DELETE"];

// Prefixos curtos (estilo do roteiro / rewrites da Vercel) traduzidos
// para o caminho real do servico. Ex.: /api/mes/oee -> /api/v1/mes/oee
const ALIASES = {
  "/api/iot": "/api/v1/telemetry",
  "/api/cobot": "/api/v1/cobot",
  "/api/mes": "/api/v1/mes"
};

const POLITICAS = [
  // ------------------------------------------------------------ G1 IoT
  {
    prefixo: "/api/v1/telemetry/commands",
    metodos: ["POST"],
    perfis: ["OPERATOR", "ADMIN"],
    descricao: "Comandos operacionais (EMERGENCY_STOP tem bypass auditavel)"
  },
  {
    prefixo: "/api/v1/telemetry/ingest",
    metodos: ESCRITA,
    perfis: ["ADMIN"],
    descricao: "Ingestao da borda (a borda usa X-API-Key direto no iot-service)"
  },
  {
    prefixo: "/api/v1/telemetry/config",
    metodos: ESCRITA,
    perfis: ["ENGINEER", "ADMIN"],
    descricao: "Configuracao tecnica da planta"
  },
  {
    prefixo: "/api/v1/telemetry",
    metodos: LEITURA,
    perfis: ["OPERATOR", "ENGINEER", "ADMIN"],
    descricao: "Leitura de telemetria (status, historico, stream)"
  },

  // ------------------------------------------------------------ G2 Cobot
  {
    prefixo: "/api/v1/cobot",
    metodos: LEITURA,
    perfis: ["OPERATOR", "ENGINEER", "ADMIN"],
    descricao: "Estado do robo UR, garra, inspecoes e streams"
  },
  {
    prefixo: "/api/v1/cobot",
    metodos: ESCRITA,
    perfis: ["ENGINEER", "ADMIN"],
    descricao: "Acionamento, garra, rotinas e registro de inspecao"
  },

  // ------------------------------------------------------------ G3 MES
  {
    padrao: /^\/api\/v1\/mes\/orders\/[^/]+\/pieces$/,
    metodos: ["POST"],
    perfis: ["ENGINEER", "MANAGER", "ADMIN"],
    descricao: "Processamento de peca da ordem (automacao/inspecao)"
  },
  {
    prefixo: "/api/v1/mes/pieces",
    metodos: ESCRITA,
    perfis: ["ENGINEER", "ADMIN"],
    descricao: "Inspecao, expedicao e eventos de peca"
  },
  {
    prefixo: "/api/v1/mes/orders",
    metodos: ESCRITA,
    perfis: ["MANAGER", "ADMIN"],
    descricao: "Ordens de producao (loja e gestor)"
  },
  {
    prefixo: "/api/v1/mes",
    metodos: LEITURA,
    perfis: ["MANAGER", "ADMIN"],
    descricao: "Ordens, estoque, pecas, OEE e SSE"
  }
];

function prefixoCasa(caminho, prefixo) {
  return caminho === prefixo || caminho.startsWith(prefixo + "/");
}

function politicaCasa(p, metodo, caminho) {
  if (!p.metodos.includes(metodo)) {
    return false;
  }

  return p.padrao ? p.padrao.test(caminho) : prefixoCasa(caminho, p.prefixo);
}

function encontrarPolitica(metodo, caminho) {
  return POLITICAS.find((p) => politicaCasa(p, metodo, caminho)) || null;
}

function perfisPermitidos(metodo, caminho) {
  const politica = encontrarPolitica(metodo, caminho);
  return politica ? politica.perfis : ["ADMIN"];
}

// Converte um prefixo curto no caminho real (ou devolve o proprio caminho).
function caminhoCanonico(caminho) {
  for (const [curto, real] of Object.entries(ALIASES)) {
    if (prefixoCasa(caminho, curto)) {
      return real + caminho.slice(curto.length);
    }
  }

  return caminho;
}

// Rotas de streaming (SSE): o EventSource do navegador nao envia cabecalhos,
// entao o token pode vir na URL (?token= ou ?access_token=) somente nelas.
function ehStreaming(caminho) {
  return /\/(events|stream)(\/|$)/.test(caminho);
}

module.exports = {
  ALIASES,
  POLITICAS,
  prefixoCasa,
  encontrarPolitica,
  perfisPermitidos,
  caminhoCanonico,
  ehStreaming
};
