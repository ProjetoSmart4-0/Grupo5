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

### Pendências de ratificação

| Item | Grupo responsável | Situação |
|---|---|---|
| Envelope de telemetria e comandos; divergência de RBAC (G1 libera MANAGER na leitura e ENGINEER nos comandos) | G1 | Aguardando decisão conjunta |
| Rotas do cobot e remoção do segredo padrão no código | G2 | RBAC já compatível |
| Proteção do mes-service (hoje sem autenticação) e perfis por rota | G3 | Proposta do G5 |
| `vercel.json` com um único rewrite para o Gateway, login via `/api/auth/*`, remover `VITE_API_TOKEN`/`VITE_WS_TOKEN` | G4 | Ajuste necessário |

## Versão 0.2.0 — Sprint 2

- Documentação das rotas de saúde e teste administrativo.
- Definição das respostas HTTP 401 e 403.
- Documentação inicial das rotas de Telemetria e MES.
- Validação JWT HS256.

## Versão 0.1.0 — Sprint 1

- Criação do contrato inicial OpenAPI.
- Definição da estrutura inicial das APIs.
