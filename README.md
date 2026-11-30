# SMART 4.0 — Planta N2 · Grupo 5

**API Gateway, IAM, Segurança RBAC & Infraestrutura Cloud** — Pilar 4: Segurança e Integração

O `auth-gateway` é a portaria digital da plataforma. Ele autentica (JWT HMAC-SHA256), autoriza (RBAC com OPERATOR, ENGINEER, MANAGER e ADMIN) e encaminha as chamadas para os microsserviços de IoT (G1), Cobot (G2) e MES (G3). A SPA do G4 o acessa pelo rewrite `/api/*` da Vercel.

```
SPA (Vercel, G4) ──/api/*──► auth-gateway (Cloud Run, G5) ──► /api/iot   → G1
                               JWT HS256 + RBAC + logs     ──► /api/cobot → G2
                                                           ──► /api/mes   → G3 (Neon)
```

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `contracts/openapi-spec.yaml` | Contrato OpenAPI 3.0 (fonte única de verdade) + `CHANGELOG.md` |
| `services/auth-gateway/` | Gateway Node.js/Express (`server.js`, `src/`, `Dockerfile`) |
| `services/auth-gateway/src/rbac.js` | Matriz RBAC por rota |
| `services/auth-gateway/security.test.js` | Suíte de segurança (33 testes, `node --test`) |
| `services/auth-gateway/scripts/` | `.env` local, contas de login, matriz RBAC, latência |
| `generate-test-tokens.py` | Tokens de teste de 24h (`unidade1-grupo1` a `unidade1-grupo5`) |
| `tests/test_integration.py` | Suíte PyTest de integração |
| `tests/postman/` | Coleção Postman + ambientes (local, docker, cloudrun) sem valores |
| `scripts/auditar_segredos.py` | Auditoria de segredos (árvore e histórico do Git) |
| `docs/decisions/` | `rbac.md`, `rbac_whitelist_v1.md` |
| `docs/deploy-cloud-run.md` | Deploy, Secret Manager e rotação dos tokens |
| `docs/integracao-grupos.md` | O que cada grupo precisa fazer para integrar |
| `docs/evidence/sprint3/` | Evidências, auditoria e ata de aceite |

## Executar localmente (Windows / PowerShell)

```powershell
cd services\auth-gateway
npm ci
npm run env:local     # cria .env com segredo aleatório e 4 contas de teste
npm start             # http://localhost:3000/health
```

Em outro terminal:

```powershell
cd services\auth-gateway
npm test                          # 33 testes
node scripts\matriz-rbac.js       # 58 verificações rota x papel
```

## Docker

```powershell
cd services\auth-gateway
docker build -t smart40-auth-gateway .
docker run --rm --name smart40-gateway -p 8080:8080 --env-file .env -e PORT=8080 smart40-auth-gateway
$env:BASE_URL="http://localhost:8080"; npm test; Remove-Item Env:BASE_URL
```

## Endpoints

| Rota | Acesso |
|---|---|
| `GET /health` | pública |
| `POST /api/auth/login`, `POST /api/auth/refresh` | pública (credenciais no corpo) |
| `POST /api/auth/logout`, `GET /api/auth/me` | qualquer perfil autenticado |
| `GET /api/iot/*` | OPERATOR, ENGINEER, ADMIN |
| `POST /api/iot/commands` | OPERATOR, ADMIN (EMERGENCY_STOP: qualquer perfil, auditado) |
| `POST /api/iot/config` | ENGINEER, ADMIN |
| `GET /api/cobot/*` | OPERATOR, ENGINEER, ADMIN |
| `POST /api/cobot/*` | ENGINEER, ADMIN |
| `GET /api/mes/*` (OEE, SSE) | MANAGER, ADMIN |
| `POST /api/mes/orders` | MANAGER, ADMIN |

Detalhes, payloads e códigos HTTP: `contracts/openapi-spec.yaml`.

## Variáveis de ambiente

Veja `services/auth-gateway/.env.example`. Principais: `JWT_SECRET` (obrigatória, ≥ 32 caracteres), `AUTH_USERS`, `IOT_SERVICE_URL`, `COBOT_SERVICE_URL`, `MES_SERVICE_URL`, `JWT_SECRET_ANTERIOR` e `TOKENS_VALIDOS_APOS` (rotação/revogação), `CORS_ORIGINS`.

## Regras de segurança do projeto

- Nenhum segredo, token ou credencial em Git, screenshots, exports do Postman ou variáveis `VITE_`.
- A emergência física e os intertravamentos locais prevalecem sobre qualquer comando de software.
- Escrita no CLP somente com autorização formal (escrita) do responsável pela automação.
- Branches curtas com Pull Request revisado. Mudança de rota ou payload exige revisão dos grupos consumidores.
