# Evidência — auth-gateway publicado no Render (nuvem)

- Data e hora: 30/11/2026 19:29–19:31 (America/Sao_Paulo)
- URL: https://smart40-auth-gateway.onrender.com (HTTPS, certificado do Render)
- Plataforma: Render, plano Free, região Virginia (ADR-001)
- Código: repositório `ProjetoSmart4-0/Grupo5`, branch `sprint3/gateway-auth-rbac`, commit `8b01cdf` ("Deploy no Render (ADR-001)")
- Configuração: Blueprint `render.yaml` (`smart40-grupo5`), `JWT_SECRET` gerado pelo Render, `AUTH_USERS` com 20 contas (somente hashes scrypt)
- Evento no painel: "Deploy live for 8b01cdf" às 19:29
- Cliente dos testes: navegador no computador do grupo (Brasil), requisições `fetch` à própria URL pública

## 1. Segurança na nuvem (sem credenciais)

| # | Teste | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| 1 | `GET /health` | 200 | 200 | PASS |
| 2 | Sem token — rota ADMIN | 401 | 401 | PASS |
| 3 | Token com assinatura inválida | 401 | 401 | PASS |
| 4 | Token malformado | 401 | 401 | PASS |
| 5 | Sem token — `/api/v1/telemetry` (G1) | 401 | 401 | PASS |
| 6 | Sem token — `/api/v1/cobot` (G2) | 401 | 401 | PASS |
| 7 | Sem token — `/api/v1/mes` (G3) | 401 | 401 | PASS |
| 8 | Sem token — prefixo curto `/api/mes` | 401 | 401 | PASS |
| 9 | SSE sem token | 401 | 401 | PASS |
| 10 | SSE com token inválido na URL | 401 | 401 | PASS |
| 11 | EMERGENCY_STOP sem token | 401 | 401 | PASS |
| 12 | Login sem campos | 400 | 400 | PASS |
| 13 | Login de usuário inexistente | 401 | 401 | PASS |
| 14 | Refresh inválido | 401 | 401 | PASS |
| 15 | JSON inválido | 400 | 400 | PASS |
| 16 | Rota inexistente | 404 | 404 | PASS |

**16/16 PASS.** Cabeçalhos de segurança presentes: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-Request-Id`; `X-Powered-By` removido. Os bloqueios aparecem no log do Render como `acesso_negado`.

## 2. Latência (serviço acordado, 100 requisições cada, após 5 de aquecimento)

| Rota | Status | p50 | p95 | p99 | Máx. |
|---|---|---|---|---|---|
| `GET /health` | 200 (100/100) | 153,8 ms | 202,6 ms | 221,4 ms | 249,0 ms |
| `GET /api/v1/mes/oee` sem token | 401 (100/100) | 151,8 ms | 167,6 ms | 182,1 ms | 228,5 ms |

Tempo de processamento **dentro do gateway** (cabeçalho `X-Response-Time`, 100 amostras): p50 0,4 ms, p95 0,7 ms, máx. 3,6 ms.

**Resultado: PASS WITH LIMITATION.** O p95 da rota protegida ficou abaixo de 200 ms; o do `/health` ficou 2,6 ms acima. Praticamente todo o tempo é a ida e volta Brasil ↔ Virgínia (p50 ≈ 150 ms), já que o gateway processa em menos de 1 ms. Limitação prevista no ADR-001 (o Render não tem região na América do Sul).

## 3. Portal de login (commit `4fa0648`, deploy automático às 19:56)

| Verificação | Esperado | Obtido | Resultado |
|---|---|---|---|
| `GET /` (portal) com estilo, logo e formulário | página carregada | carregada (Bootstrap + Montserrat + logo SENAI) | PASS |
| Login com usuário inexistente pela tela | aviso de erro | "Usuário ou senha incorretos." | PASS |
| `/painel.html`, `/app.js`, `/style.css`, `/logo-senai.png` | 200 | 200 | PASS |
| `/server.js`, `/package.json`, `/.env`, `/src/config.js`, `/render.yaml` | 404 | 404 | PASS |

Fluxo completo (login → painel → teste RBAC → renovação do token → sair) validado em Chrome automatizado contra o gateway local (44/44 na suíte).

**Login real na nuvem:** realizado pelo grupo em 30/11/2026 às 20:46 com a conta `manager.grupo5` (senha entregue por canal privado, não registrada). Confirma que as 20 contas de `AUTH_USERS` foram carregadas no Render. Painel exibido: `manager.grupo5 · MANAGER · unidade1-grupo5`, sessão até 21:46; teste RBAC na nuvem: telemetria (G1) 403, robô (G2) 403, OEE (G3) liberado/501, ADMIN 403 — igual à matriz. Evidência: `portal-painel-manager.jpg` (sem senha nem token).

## 4. Pendências desta evidência

- Coleção Postman com o ambiente `render` (opcional, complementa o login real).
- Monitor de ping a cada 10 min para evitar o spin-down.
- Print do painel "Live" e do `/health` com cadeado no navegador.

Nenhum token, senha ou segredo foi registrado neste arquivo.
