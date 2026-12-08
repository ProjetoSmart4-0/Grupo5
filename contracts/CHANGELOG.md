# Changelog — Contratos SMART 4.0 (Planta N2)

Processo API-first: toda mudança de rota ou payload exige Pull Request revisado pelos grupos consumidores antes do merge.

## Versão 0.3.0 — Sprint 3 (aguardando ratificação → tag `sprint3-v1`)

### Adicionado

- Rotas de autenticação do Grupo 5: `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Rotas reais do G1 (`/api/v1/telemetry/*`), G2 (`/api/v1/cobot/*`) e G3 (`/api/v1/mes/*`), com 35 operações e `x-rbac` em cada uma.
- Extensão `x-rbac` em cada operação com os perfis autorizados (igual à matriz de `src/rbac.js`).
- Respostas padronizadas: 400, 401, 403, 429, 501, 502 e 504.
- Comando `EMERGENCY_STOP` (e `EMERGENCY`) com bypass auditável em `POST /api/v1/telemetry/commands`.
- Servidores: local (3000), Docker (8080) e Cloud Run.
- Claims JWT: `sub`, `role`, `origem`, `exp` (obrigatórias); `iat`, `jti`, `usuario`, `tipo` (opcionais).

### Alinhado com os repositórios dos grupos (30/11/2026)

- Levantamento do código de G1, G2, G3 e G4: os serviços usam `/api/v1/telemetry/*` (G1 iot-service), `/api/v1/cobot/*` (G2 cobot-service) e `/api/v1/mes/*` (G3 mes-service).
- O contrato e o Gateway passaram a usar esses **caminhos reais**. A renomeação para `/api/iot`, `/api/cobot` e `/api/mes` feita mais cedo na 0.3.0 foi desfeita.
- Os prefixos curtos `/api/iot`, `/api/cobot` e `/api/mes` continuam aceitos e são traduzidos pelo Gateway (ex.: `/api/mes/oee` → `/api/v1/mes/oee`).
- Rotas de streaming (SSE) aceitam o token pela URL (`?token=` ou `?access_token=`), porque o `EventSource` do navegador não envia cabeçalhos. O token também é repassado ao serviço no cabeçalho `Authorization`.
- `ComandoPlanta` segue o formato do G1 (`command`: START, STOP, RESET, EMERGENCY, EMERGENCY_STOP). `NovaOrdemProducao` segue o formato do G3 (`block_type`, `base_color`, `boxes`).

### Integração na nuvem (01/12 e 08/12/2026)

- Gateway no Render com `IOT_SERVICE_URL`, `COBOT_SERVICE_URL` e `MES_SERVICE_URL` configuradas. Os quatro grupos aceitam os tokens do Gateway (testes em `docs/evidence/sprint3/integracao/`).
- **502 quando o serviço recusa um token já validado** (antes era repassado o 401). Um serviço com `JWT_SECRET` diferente fazia o front do G4 encerrar a sessão; agora o usuário continua logado e o erro aponta o serviço com problema. Teste em `services/auth-gateway/proxy.test.js`.
- Servidor do Render adicionado ao contrato; Cloud Run fica como plano B.
- `scripts/token-borda.py`: token do Gateway para agentes de borda (login + renovação automática).
- Workflow `keep-alive.yml`: chama o `/health` do Gateway e dos serviços a cada 10 min.

### Pendências de ratificação

| Item | Grupo responsável | Situação |
|---|---|---|
| Matriz de perfis do G1 | G1 | Resolvido: G1 adotou a matriz do roteiro (`RBAC_PROFILE=roteiro`) |
| `JWT_SECRET` igual ao do Gateway | G1, G2, G3 | Resolvido em 01/12 (tokens aceitos pelos três serviços) |
| Remover o segredo padrão do código e exigir login em `GET /api/v1/cobot/inspections` | G2 | Pendente (não bloqueia a integração) |
| Proteção do mes-service | G3 | Resolvido: valida JWT HS256 e o tipo `access` |
| `vercel.json` com um único rewrite para o Gateway e login via `/api/auth/*` | G4 | Resolvido: front publicado usa o Gateway |
| Telemetria real da bancada (CLP e robô) | G1, G2 | Aguardando conexão com a máquina |

## Versão 0.2.0 — Sprint 2

- Documentação das rotas de saúde e teste administrativo.
- Definição das respostas HTTP 401 e 403.
- Documentação inicial das rotas de Telemetria e MES.
- Validação JWT HS256.

## Versão 0.1.0 — Sprint 1

- Criação do contrato inicial OpenAPI.
- Definição da estrutura inicial das APIs.
