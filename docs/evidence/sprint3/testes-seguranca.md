# Relatório de testes de segurança — Sprint 3

## Identificação

- Projeto: SMART 4.0 — Planta N2
- Grupo: 5
- Data e hora: preencher
- Versão/commit: preencher
- Responsável: preencher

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

## Resultados — suíte Node (`security.test.js`, 33 testes)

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
| 12–14 | `/api/iot`, `/api/cobot`, `/api/mes` sem token | 401 | | | |
| 15 | OPERATOR lê telemetria | liberado | | | |
| 16 | MANAGER lê telemetria | 403 | | | |
| 17 | OPERATOR aciona o robô | 403 | | | |
| 18 | ENGINEER aciona o robô | liberado | | | |
| 19 | ENGINEER envia comando operacional | 403 | | | |
| 20 | OPERATOR lê OEE | 403 | | | |
| 21 | MANAGER cria ordem de produção | liberado | | | |
| 22 | EMERGENCY_STOP por MANAGER | liberado | | | |
| 23 | EMERGENCY_STOP sem token | 401 | | | |
| 24 | Desvio de rota com `..` | 403 | | | |
| 25 | Perfil desconhecido em rota real | 403 | | | |
| 26 | Login sem campos | 400 | | | |
| 27 | Login com senha errada | 401 | | | |
| 28 | Login de usuário inexistente | 401 | | | |
| 29 | Login válido | 200 | | | |
| 30 | Refresh token usado como access | 401 | | | |
| 31 | Refresh válido / refresh reutilizado | 200 / 401 | | | |
| 32 | Token após logout | 401 | | | |
| 33 | `/api/auth/me` | 200 | | | |

"liberado" = o Gateway não respondeu 401/403 (HTTP 501 enquanto o microsserviço não estiver integrado).

## Outras suítes

| Suíte | Total | Local | Docker | Cloud Run | Evidência |
|---|---|---|---|---|---|
| Matriz RBAC (`matriz-rbac.js`) | 58 | | | | `matriz-rbac-*.md` |
| PyTest (`test_integration.py`) | 44 | | | | `pytest-*.png` |
| Postman (36 requests) | 78 asserções | | | | `postman-runner.png` |
| Latência p95 < 200 ms | — | | | | `latencia-*.md` |
| Broker WebSocket 4001 (G1) | — | — | — | | `wscat-4001.png` |

## Conclusão

Preencher após a execução. Os testes com microsserviços ainda não integrados validam o bloqueio do Gateway (401/403) e não substituem os testes integrados conjuntos com G2, G3 e G4 nas rotas reais.
