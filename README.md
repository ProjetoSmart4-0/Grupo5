# SMART 4.0 — Planta N2 · Grupo 5

**API Gateway, IAM, Segurança RBAC & Infraestrutura Cloud** — Pilar 4: Segurança e Integração

O `auth-gateway` é a portaria digital da plataforma. Ele autentica (JWT HMAC-SHA256), autoriza (RBAC com OPERATOR, ENGINEER, MANAGER e ADMIN) e encaminha as chamadas para os microsserviços de IoT (G1), Cobot (G2) e MES (G3). A SPA do G4 o acessa pelo rewrite `/api/*` da Vercel.

```
SPA (Vercel, G4) ──/api/*──► auth-gateway (Render, G5)   ──► /api/v1/telemetry → G1 iot-service
                               JWT HS256 + RBAC + logs     ──► /api/v1/cobot     → G2 cobot-service
                                                           ──► /api/v1/mes       → G3 mes-service (Neon)
```

## Portal de login

https://smart40-auth-gateway.onrender.com/ — telas de login e painel (visual criado pelo grupo) servidas pelo próprio gateway, na mesma origem da API:

- `index.html`: login em `POST /api/auth/login`; mensagens para 400, 401 e 429.
- `painel.html`: usuário, perfil, grupo e validade da sessão (`/api/auth/me`), teste de acesso RBAC ao vivo (somente leitura: telemetria, robô, OEE e área ADMIN → 200/403/501), renovação automática do token e logout com revogação.
- Contas distribuídas pelo Grupo 5 (sem cadastro aberto). Cadastro com aprovação do ADMIN, confirmação por e-mail e recuperação de senha ficam para a Sprint 4 (protótipo do grupo com bcrypt + PostgreSQL + Gmail).

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `contracts/openapi-spec.yaml` | Contrato OpenAPI 3.0 (fonte única de verdade) + `CHANGELOG.md` |
| `services/auth-gateway/` | Gateway Node.js/Express (`server.js`, `src/`, `Dockerfile`) |
| `services/auth-gateway/src/rbac.js` | Matriz RBAC por rota |
| `services/auth-gateway/public/` | Portal de login (index.html, painel.html, app.js, style.css) |
| `services/auth-gateway/security.test.js` | Suíte de segurança (44 testes, `node --test`) |
| `services/auth-gateway/proxy.test.js` | Testes do repasse aos serviços (5 testes, inclui 401 do serviço → 502) |
| `scripts/token-borda.py` | Token do Gateway para agentes de borda (login + renovação), sem dependências |
| `.github/workflows/keep-alive.yml` | Chama o `/health` a cada 10 min para o Render não dormir |
| `services/auth-gateway/scripts/` | `.env` local, contas de login, matriz RBAC, latência |
| `generate-test-tokens.py` | Tokens de teste de 24h (`unidade1-grupo1` a `unidade1-grupo5`) |
| `tests/test_integration.py` | Suíte PyTest de integração |
| `tests/postman/` | Coleção Postman + ambientes (local, docker, cloudrun) sem valores |
| `scripts/auditar_segredos.py` | Auditoria de segredos (árvore e histórico do Git) |
| `docs/decisions/` | `rbac.md`, `rbac_whitelist_v1.md`, `adr-001-plataforma-render.md` |
| `render.yaml` | Blueprint do deploy no Render (plataforma escolhida, ADR-001) |
| `docs/deploy-render.md` | Deploy no Render, evidências e rotação dos tokens |
| `docs/deploy-cloud-run.md` | Alternativa: deploy no GCP Cloud Run |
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
npm test                          # 49 testes (44 de segurança + 5 do proxy)
node scripts\matriz-rbac.js       # 88 verificações rota x papel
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
| `GET /api/v1/telemetry/*` (G1) | OPERATOR, ENGINEER, ADMIN |
| `POST /api/v1/telemetry/commands` (G1) | OPERATOR, ADMIN (EMERGENCY_STOP: qualquer perfil, auditado) |
| `GET /api/v1/cobot/*` (G2) | OPERATOR, ENGINEER, ADMIN |
| `POST /api/v1/cobot/*` (G2) | ENGINEER, ADMIN |
| `GET /api/v1/mes/*` (G3: ordens, estoque, OEE, SSE) | MANAGER, ADMIN |
| `POST/PATCH /api/v1/mes/orders` (G3) | MANAGER, ADMIN |
| `PATCH /api/v1/mes/pieces/*` (G3: inspeção, expedição) | ENGINEER, ADMIN |

Prefixos curtos (`/api/iot`, `/api/cobot`, `/api/mes`) são traduzidos para os caminhos reais. Em rotas SSE o token pode vir na URL (`?token=`).

Detalhes, payloads e códigos HTTP: `contracts/openapi-spec.yaml`.

## Variáveis de ambiente

Veja `services/auth-gateway/.env.example`. Principais: `JWT_SECRET` (obrigatória, ≥ 32 caracteres), `AUTH_USERS`, `IOT_SERVICE_URL`, `COBOT_SERVICE_URL`, `MES_SERVICE_URL`, `JWT_SECRET_ANTERIOR` e `TOKENS_VALIDOS_APOS` (rotação/revogação), `CORS_ORIGINS`.

## Regras de segurança do projeto

- Nenhum segredo, token ou credencial em Git, screenshots, exports do Postman ou variáveis `VITE_`.
- A emergência física e os intertravamentos locais prevalecem sobre qualquer comando de software.
- Escrita no CLP somente com autorização formal (escrita) do responsável pela automação.
- Branches curtas com Pull Request revisado. Mudança de rota ou payload exige revisão dos grupos consumidores.
