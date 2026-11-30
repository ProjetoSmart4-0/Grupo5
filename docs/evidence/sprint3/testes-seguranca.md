# Relatório de testes de segurança — Sprint 3

## Identificação

- Projeto: SMART 4.0 — Planta N2
- Grupo: 5
- Data e hora: 30/11/2026 14:49 (Docker local)
- Versão/commit: auth-gateway 0.3.0 · commit: preencher
- Responsável: preencher
- Docker Engine 29.9.2 · Node.js 20.17.0 (cliente de testes)

## Ambiente

- API Gateway Node.js/Express (auth-gateway 0.3.0).
- Autenticação JWT HS256; RBAC por rota (`src/rbac.js`).
- Ambientes: local (`localhost:3000`), Docker (`localhost:8080`) e Cloud Run.

## Como gerar as evidências

No PowerShell, dentro de `services\auth-gateway`:

```powershell
npm ci
npm run env:local                 # cria o .env (somente na primeira vez)
npm start                         # terminal 1
npm test                          # terminal 2 -> print: testes-node-local.png
node scripts\matriz-rbac.js --saida ..\..\docs\evidence\sprint3\matriz-rbac-local.md
cd ..\..
py -m pip install pytest requests PyJWT
py -m pytest tests\test_integration.py -v   # print: pytest-local.png
```

Docker: repetir com `$env:BASE_URL="http://localhost:8080"` e salvar como `*-docker`.
Postman: importar `tests/postman/` → Runner → print `postman-runner.png`.

## Resultados — suíte Node (`security.test.js`, 41 testes, rotas reais)

| # | Teste | Esperado | Local | Docker | Cloud Run |
|---|---|---|---|---|---|
| 01 | Health | 200 | | | |
| 02 | Sem token | 401 | | | |
| 03 | Token inválido | 401 | | | |
| 04 | Token expirado | 401 | | | |
| 05 | OPERATOR na rota ADMIN | 403 | | | |
| 06 | ADMIN na rota ADMIN | 200 | | | |
| 07 | Token sem origem | 401 | | | |
| 08 | Origem desconhecida | 401 | | | |
| 09 | Token sem expiração | 401 | | | |
| 10 | Perfil desconhecido | 403 | | | |
| 11 | Algoritmo HS384 | 401 | | | |
| 12–14 | `/api/v1/telemetry`, `/api/v1/cobot`, `/api/v1/mes` sem token | 401 | | | |
| 15 | OPERATOR lê telemetria | liberado | | | |
| 16 | MANAGER lê telemetria | 403 | | | |
| 17 | OPERATOR aciona a garra | 403 | | | |
| 18 | ENGINEER aciona a garra | liberado | | | |
| 19 | ENGINEER envia comando operacional | 403 | | | |
| 20 | OPERATOR lê OEE | 403 | | | |
| 21 | MANAGER cria ordem de produção | liberado | | | |
| 22 | EMERGENCY_STOP por MANAGER | liberado | | | |
| 23 | EMERGENCY_STOP sem token | 401 | | | |
| 24 | Desvio de rota com `..` | 403 | | | |
| 25 | Perfil desconhecido em rota real | 403 | | | |
| 26 | Prefixo curto `/api/mes` (MANAGER / OPERATOR) | liberado / 403 | | | |
| 27 | SSE com `?token=` | liberado | | | |
| 28 | SSE do cobot com `?access_token=` | liberado | | | |
| 29 | Token na URL fora de SSE | 401 | | | |
| 30 | SSE com perfil errado | 403 | | | |
| 31 | EMERGENCY (formato G1) por ENGINEER | liberado | | | |
| 32 | Inspeção de peça (ENGINEER / OPERATOR) | liberado / 403 | | | |
| 33 | Ingestão direta da borda (ENGINEER) | 403 | | | |
| 34 | Login sem campos | 400 | | | |
| 35 | Login com senha errada | 401 | | | |
| 36 | Login de usuário inexistente | 401 | | | |
| 37 | Login válido | 200 | | | |
| 38 | Refresh token usado como access | 401 | | | |
| 39 | Refresh válido / refresh reutilizado | 200 / 401 | | | |
| 40 | Token após logout | 401 | | | |
| 41 | `/api/auth/me` | 200 | | | |

"liberado" = o Gateway não respondeu 401/403 (HTTP 501 enquanto o microsserviço não estiver integrado).

## Outras suítes

| Suíte | Total | Local | Docker | Cloud Run | Evidência |
|---|---|---|---|---|---|
| Matriz RBAC (`matriz-rbac.js`) | 88 | | | | `docker/10-matriz-rbac.md` |
| PyTest (`test_integration.py`) | 53 | | | | `docker/14-pytest.txt` |
| Postman (39 requests) | 84 asserções | | | | `postman-runner.png` |
| Latência p95 < 200 ms | 200 req. | | | | `docker/11-latencia.md` |
| Tokens Python no Docker | 5 | | | | `docker/13-tokens-python-docker.txt` |
| Broker WebSocket 4001 (G1) | — | — | — | | `wscat-4001.png` |

## Conclusão

Histórico:

- 30/11/2026 14:49 — Docker local, versão com rotas `/api/iot`: **PASS** (33/33, matriz 58/58, PyTest 44/44, tokens Python 5/5, p95 7,0 ms).
- 30/11/2026 — gateway alinhado às rotas reais dos grupos (`/api/v1/...`), SSE com token na URL e prefixos curtos. A suíte passou a ter 41 testes. Preencher a coluna Docker após reexecutar `scripts\docker-validar.ps1`.

Os testes com microsserviços ainda não integrados validam o bloqueio do Gateway (401/403) e não substituem os testes integrados conjuntos com G1, G2, G3 e G4.
