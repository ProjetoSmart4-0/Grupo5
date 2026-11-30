# Changelog — Contratos SMART 4.0 (Planta N2)

Processo API-first: toda mudança de rota ou payload exige Pull Request revisado pelos grupos consumidores antes do merge.

## Versão 0.3.0 — Sprint 3 (aguardando ratificação → tag `sprint3-v1`)

### Adicionado

- Rotas de autenticação do Grupo 5: `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Rotas do Grupo 1 (IoT): `GET /api/iot/telemetry`, `POST /api/iot/commands`, `POST /api/iot/config`.
- Rotas do Grupo 2 (Cobot): `GET /api/cobot/status`, `POST /api/cobot/commands`.
- Rotas do Grupo 3 (MES): `GET /api/mes/oee`, `GET /api/mes/oee/stream` (SSE), `GET /api/mes/orders`, `POST /api/mes/orders`.
- Extensão `x-rbac` em cada operação com os perfis autorizados (igual à matriz de `src/rbac.js`).
- Respostas padronizadas: 400, 401, 403, 429, 501, 502 e 504.
- Comando `EMERGENCY_STOP` com bypass auditável em `POST /api/iot/commands`.
- Servidores: local (3000), Docker (8080) e Cloud Run.
- Claims JWT: `sub`, `role`, `origem`, `exp` (obrigatórias); `iat`, `jti`, `usuario`, `tipo` (opcionais).

### Alterado (quebra de compatibilidade — exige revisão dos consumidores)

- `/api/v1/telemetry/status` → `/api/iot/telemetry`.
- `/api/v1/telemetry/commands` → `/api/iot/commands`.
- `/api/v1/mes/oee/dashboard` → `/api/mes/oee`.
- Motivo: alinhar com os prefixos do roteiro da Sprint 3 e com os rewrites do `vercel.json` do Grupo 4 (`/api/auth/*`, `/api/iot/*`, `/api/cobot/*`, `/api/mes/*`).

### Pendências de ratificação

| Item | Grupo responsável | Situação |
|---|---|---|
| Envelope de telemetria (`TelemetriaEnvelope`) e comandos (`ComandoPlanta`) | G1 | Proposta do G5 |
| Estado e comandos do cobot (`EstadoCobot`, `ComandoCobot`) | G2 | Proposta do G5 |
| OEE, SSE e ordens de produção | G3 | Proposta do G5 |
| Rewrites `/api/*` no `vercel.json` e fluxo de login na SPA | G4 | Proposta do G5 |

## Versão 0.2.0 — Sprint 2

- Documentação das rotas de saúde e teste administrativo.
- Definição das respostas HTTP 401 e 403.
- Documentação inicial das rotas de Telemetria e MES.
- Validação JWT HS256.

## Versão 0.1.0 — Sprint 1

- Criação do contrato inicial OpenAPI.
- Definição da estrutura inicial das APIs.
