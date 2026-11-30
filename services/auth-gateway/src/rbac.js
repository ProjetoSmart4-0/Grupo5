// Matriz RBAC por rota (fonte: docs/decisions/rbac_whitelist_v1.md).
// A primeira politica que combinar metodo + prefixo e aplicada.
// Rotas sem politica sao permitidas somente ao ADMIN (negacao por padrao).

const LEITURA = ["GET", "HEAD"];
const ESCRITA = ["POST", "PUT", "PATCH", "DELETE"];

const POLITICAS = [
  {
    prefixo: "/api/iot/commands",
    metodos: ["POST"],
    perfis: ["OPERATOR", "ADMIN"],
    descricao: "Comandos operacionais basicos (EMERGENCY_STOP tem bypass auditavel)"
  },
  {
    prefixo: "/api/iot/config",
    metodos: ESCRITA,
    perfis: ["ENGINEER", "ADMIN"],
    descricao: "Configuracao tecnica da planta"
  },
  {
    prefixo: "/api/iot",
    metodos: LEITURA,
    perfis: ["OPERATOR", "ENGINEER", "ADMIN"],
    descricao: "Leitura de telemetria"
  },
  {
    prefixo: "/api/cobot",
    metodos: LEITURA,
    perfis: ["OPERATOR", "ENGINEER", "ADMIN"],
    descricao: "Leitura do estado do cobot UR"
  },
  {
    prefixo: "/api/cobot",
    metodos: ESCRITA,
    perfis: ["ENGINEER", "ADMIN"],
    descricao: "Acionamento e calibracao do robo UR"
  },
  {
    prefixo: "/api/mes",
    metodos: LEITURA,
    perfis: ["MANAGER", "ADMIN"],
    descricao: "Relatorios, OEE e SSE"
  },
  {
    prefixo: "/api/mes/orders",
    metodos: ESCRITA,
    perfis: ["MANAGER", "ADMIN"],
    descricao: "Ordens de producao"
  }
];

function prefixoCasa(caminho, prefixo) {
  return caminho === prefixo || caminho.startsWith(prefixo + "/");
}

function encontrarPolitica(metodo, caminho) {
  return (
    POLITICAS.find(
      (p) => p.metodos.includes(metodo) && prefixoCasa(caminho, p.prefixo)
    ) || null
  );
}

function perfisPermitidos(metodo, caminho) {
  const politica = encontrarPolitica(metodo, caminho);
  return politica ? politica.perfis : ["ADMIN"];
}

module.exports = { POLITICAS, prefixoCasa, encontrarPolitica, perfisPermitidos };
