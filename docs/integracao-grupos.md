# Integração com os demais grupos — auth-gateway (Grupo 5)

Levantamento feito em 30/11/2026 lendo os repositórios da organização `ProjetoSmart4-0` e os roteiros da Sprint 3.

URL do Gateway: `https://auth-gateway-XXXXX.southamerica-east1.run.app` (preencher após o deploy).

## Como uma requisição passa pelo Gateway

```
Navegador (SPA G4) ──/api/...──► Vercel (rewrite único) ──► auth-gateway G5 ──► serviço do grupo
                                                             1. confere o JWT (401)
                                                             2. confere o perfil (403)
                                                             3. repassa com X-User-*
```

| Caminho | Serviço | Repositório |
|---|---|---|
| `/api/auth/*` | auth-gateway (G5) | `Grupo5` |
| `/api/v1/telemetry/*` (ou `/api/iot/*`) | iot-service (G1) | `IoT-CLP-Siemens-e-Ingest-de-Telemetria-Borda-` |
| `/api/v1/cobot/*` (ou `/api/cobot/*`) | cobot-service (G2) | `Robo-Colaborativo-Vis-o-e-Rastreabilidade-` |
| `/api/v1/mes/*` (ou `/api/mes/*`) | mes-service (G3) | `MES---Database-Serveless-SQL-` |

## Regras para todos

1. **Mesmo segredo JWT.** Os serviços que validam o token por conta própria (hoje G1 e G2) precisam usar o **mesmo `JWT_SECRET` do Gateway**, entregue pelo G5 por canal privado. Nunca no Git e nunca com valor padrão no código.
2. **Identidade já validada.** O Gateway repassa `Authorization` e também `X-User-Sub`, `X-User-Role`, `X-User-Origem`, `X-User-Usuario` e `X-Request-Id`. Cabeçalhos `X-User-*` vindos do navegador são descartados.
3. **Caminho completo.** `GET /api/v1/mes/oee` no Gateway chega como `GET {MES_SERVICE_URL}/api/v1/mes/oee`. Informe ao G5 só a URL base do serviço.
4. **Streaming (SSE).** O token pode vir na URL (`?token=` ou `?access_token=`) somente em rotas `.../events` e `.../stream`. O Gateway também o repassa no cabeçalho `Authorization`.
5. **Contrato.** Mudança de rota ou payload → PR em `contracts/openapi-spec.yaml` com revisão do G5 e dos consumidores.
6. **Credenciais de teste.** Cada grupo recebe 4 contas (`operator.grupoN`, `engineer.grupoN`, `manager.grupoN`, `admin.grupoN`) por canal privado.

## G1 — IoT, CLP e borda

O que existe: Node-RED com outbox SQLite, MQTT/HiveMQ e `iot-service` (FastAPI) com `/api/v1/telemetry/status`, `/history`, `/commands` e `/ingest` (X-API-Key). Já valida JWT.

Ajustes combinados:

- `JWT_SECRET` igual ao do Gateway.
- Divergência de perfis: o `iot-service` libera leitura ao MANAGER e comandos ao ENGINEER; a matriz do roteiro não libera. Decidir juntos e alinhar os dois lados.
- EMERGENCY_STOP: o Gateway aceita `{"command": "EMERGENCY_STOP"}` e `{"command": "EMERGENCY"}` de qualquer perfil autenticado, com log auditável. A whitelist de origens na borda deve tratar o comando como bypass.
- Teste conjunto do código **4001** no broker WebSocket com token inválido (wscat).

## G2 — Cobot UR e visão

O que existe: `cobot-service` (FastAPI) com `/api/v1/cobot/*` (e aliases `/api/cobot/*`), RBAC próprio compatível com o do Gateway e SSE com `?access_token=`.

Ajustes combinados:

- **Remover o segredo padrão** `"dev-only-secret-nao-usar-em-producao"` de `cobot_service_app.py` (e o de `auth.py`). Sem `JWT_SECRET`, o serviço deve recusar iniciar. Como o repositório é público, qualquer pessoa conseguiria gerar tokens válidos com o valor padrão.
- `JWT_SECRET` igual ao do Gateway.
- Informar a URL pública do serviço (Render ou Cloud Run) para `COBOT_SERVICE_URL`.

## G3 — MES, Neon e OEE

O que existe: `mes-service` (FastAPI) com `/api/v1/mes/*`. **Sem autenticação nas rotas** (registrado no `INTEGRACAO_GRUPO4.md`).

Ajustes combinados:

- O acesso deve ser **somente pelo Gateway**. A URL do serviço não pode ser divulgada ao front, e o ideal é o serviço conferir o `Authorization` (mesmo `JWT_SECRET`) ou ao menos um segredo compartilhado com o Gateway.
- Perfis aplicados pelo Gateway: leitura e ordens → MANAGER/ADMIN; inspeção e expedição de peças → ENGINEER/ADMIN; processamento de peça da ordem → ENGINEER/MANAGER/ADMIN. Confirmar.
- `DATABASE_URL` do Neon somente no ambiente do serviço. Nunca no front nem em `VITE_`.

## G4 — SPA React na Vercel

O que existe: `vercel.json` com **um rewrite por serviço** (direto para cada um) e token em `VITE_API_TOKEN` / `VITE_WS_TOKEN`.

Ajustes combinados:

1. **Um único rewrite para o Gateway**, preservando o caminho:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://auth-gateway-XXXXX.southamerica-east1.run.app/api/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

   Os rewrites atuais mandam o tráfego direto aos serviços, sem passar pela verificação de token. Eles também cortam o prefixo (`/api/auth/login` chegaria como `/login`).

2. **Chamar os caminhos reais:** `/api/v1/mes/oee`, `/api/v1/mes/orders`, `/api/v1/mes/events`. Hoje o `ManagerDashboard` usa `/api/mes/v1/mes/...`, que não existe.
3. **Login em vez de token fixo:** remover `VITE_API_TOKEN` e `VITE_WS_TOKEN`. Variáveis `VITE_` vão para o JavaScript público, e as regras do projeto proíbem tokens nelas. Fluxo:
   - `POST /api/auth/login` com `{ "usuario", "senha" }` → guardar `access_token` (memória) e `refresh_token`.
   - Enviar `Authorization: Bearer <access_token>` em todas as chamadas `/api/*`.
   - Ao receber 401, chamar `POST /api/auth/refresh` uma vez e repetir. Se falhar de novo, voltar ao login.
   - SSE: `new EventSource('/api/v1/mes/events?token=' + accessToken)`.
   - Sair: `POST /api/auth/logout` com o refresh token no corpo.
   - Usar o `role` da resposta só para esconder botões. Quem decide o acesso é o Gateway (403).
4. **Telemetria em tempo real:** o Gateway não faz proxy de WebSocket. A IHM conecta direto no broker WSS do G1 (`/api/iot/ws/telemetry` não existe no `iot-service`). Combinar com o G1 o endereço e o token do broker.
