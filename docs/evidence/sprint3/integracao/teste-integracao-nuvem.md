# Teste de integração na nuvem — Gateway G5 com G1, G2, G3 e G4

Ambiente: Gateway no Render (`https://smart40-auth-gateway.onrender.com`) chamando os serviços publicados pelos grupos. As URLs dos serviços estão só nas variáveis do Render (`IOT_SERVICE_URL`, `COBOT_SERVICE_URL`, `MES_SERVICE_URL`).

Todas as chamadas foram feitas **pelo Gateway**, com login real no portal. Nenhum token, senha ou segredo aparece neste arquivo. Só foram feitas leituras: nenhum comando foi enviado para a planta.

## 01/12/2026 — primeira integração

### RBAC no Gateway (login `manager.grupo5`)

| Chamada | Resposta | Quem respondeu |
|---|---|---|
| `GET /api/v1/cobot/status` | 403 "Usuario sem permissao" (~170 ms) | Gateway, antes de chamar o G2 |
| `GET /api/v1/cobot/gripper/status` | 403 | Gateway |
| `GET /api/v1/cobot/inspections` | 403 | Gateway |

O MANAGER não lê o cobot pela matriz do roteiro. O bloqueio acontece no Gateway.

### G2 — cobot-service (login `admin.grupo5`)

| Momento | Chamada | Resposta |
|---|---|---|
| Antes do ajuste do G2 | `GET /api/v1/cobot/status` | 401 do serviço ("Token JWT inválido") — `JWT_SECRET` diferente |
| Depois do ajuste (19:56) | `GET /api/v1/cobot/status` | **200**, robô UR3e online |
| | `GET /api/cobot/status` (alias) | **200** |
| | `GET /api/v1/cobot/gripper/status` | **200**, garra SCHUNK EGH80 |
| | `GET /api/v1/cobot/inspections` | **200** |
| | `GET /api/v1/cobot/telemetry/stream?access_token=…` | **200** `text/event-stream`, eventos chegando |
| | `GET /api/v1/cobot/events/stream?access_token=…` | **200** `text/event-stream`, conectado |

### G3 — mes-service (login `admin.grupo5`)

| Momento | Chamada | Resposta |
|---|---|---|
| Direto no serviço, sem token | `/api/v1/mes/orders`, `/oee` | 401 (serviço protegido) |
| Pelo Gateway | `GET /api/v1/mes/events?token=…` | **200** `text/event-stream`, snapshot das ordens do Neon |
| Depois da migração `order_boxes` | `GET /api/v1/mes/orders` | **200**, 4 ordens |
| | `GET /api/v1/mes/orders/4` | **200** |
| | `GET /api/v1/mes/inventory` | **200**, 10 itens |
| | `GET /api/v1/mes/pieces` | **200**, 5 peças |
| Depois de `OEE_THEORETICAL_PPM=10` e `OEE_TELEMETRY_TIME=timestamp` | `GET /api/v1/mes/oee?inicio=…&fim=…` | 422 "Sem telemetria para calcular disponibilidade no período" — consulta correta, falta telemetria do G1 |

### G1 — iot-service (login `admin.grupo5`)

| Momento | Chamada | Resposta |
|---|---|---|
| Antes do ajuste do G1 | `GET /api/v1/telemetry/whoami` | 401 do serviço ("Token inválido") |
| Depois do ajuste (23:32 UTC) | `GET /api/v1/telemetry/whoami` | **200**, perfil ADMIN reconhecido (leitura, comando e emergência) |
| | `GET /api/v1/telemetry/history` | **200**, lista vazia |
| | `GET /api/v1/telemetry/status` | 404 "Nenhuma telemetria registrada ainda" |

### G4 — front na Vercel

- Todas as chamadas `/api/...` do front chegam ao Gateway (respostas com as mensagens do Gateway).
- Login, refresh e logout seguem o contrato (`/api/auth/login`, `/refresh` com `refresh_token`, `/logout`).
- Nenhum token fixo no JavaScript publicado e nenhum endereço direto de serviço.
- Problema encontrado: com o G2 recusando o token (401), o front renovava a sessão e depois saía sozinho. Corrigido no G2 (mesmo `JWT_SECRET`) e prevenido no Gateway (ver 08/12).

## 08/12/2026 — preparação para a apresentação

- **401 do serviço vira 502 no Gateway.** O token já foi validado pelo Gateway; se o serviço ainda recusa, o problema é de configuração do serviço. Antes, o 401 chegava ao front e encerrava a sessão. Teste automatizado: `services/auth-gateway/proxy.test.js` (5 testes).
- `scripts/token-borda.py` para o agente de borda do G2 obter e renovar o token pelo Gateway.
- Workflow `keep-alive.yml` para manter o Gateway e os serviços acordados.

Resultados dos testes locais nesta versão: `npm test` 49/49 (44 de segurança + 5 do proxy), matriz RBAC 88/88, PyTest 53/53.

## Resumo

| Grupo | Token do Gateway aceito | Dados pelo Gateway |
|---|---|---|
| G1 | Sim | Sim (sem telemetria gravada até 01/12) |
| G2 | Sim | Sim (status, garra, inspeções, SSE) |
| G3 | Sim | Sim (ordens, peças, estoque, SSE; OEE aguarda telemetria) |
| G4 | Login pelo Gateway | Consome tudo por `/api/*` |
