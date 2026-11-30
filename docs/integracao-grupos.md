# Integração com os demais grupos — auth-gateway (Grupo 5)

URL do Gateway: `https://auth-gateway-XXXXX.southamerica-east1.run.app` (preencher após o deploy).

## Para todos os grupos

- O Gateway valida o JWT e o perfil **antes** de chamar o seu serviço, e envia a identidade validada nos cabeçalhos:
  - `X-User-Sub`, `X-User-Origem` (ex.: `unidade1-grupo4`), `X-User-Role` (`OPERATOR` | `ENGINEER` | `MANAGER` | `ADMIN`), `X-User-Usuario`, `X-Request-Id`.
  - Cabeçalhos `X-User-*` enviados pelo cliente são descartados, então não podem ser falsificados.
- O cabeçalho `Authorization` original também é repassado (defesa em profundidade).
- O caminho é repassado completo: `GET /api/mes/oee` no Gateway → `GET {MES_SERVICE_URL}/api/mes/oee`.
- Credenciais: cada grupo recebe 4 contas (`operator.grupoN`, `engineer.grupoN`, `manager.grupoN`, `admin.grupoN`) por canal privado. Tokens de 24h para testes podem ser emitidos com `py generate-test-tokens.py --todos`.
- Mudança de rota ou payload: abrir PR alterando `contracts/openapi-spec.yaml` e pedir revisão do G5 e dos consumidores.

## G1 — Borda, telemetria e broker

- Ratificar `TelemetriaEnvelope`, `ComandoPlanta` e a whitelist `origensPermitidas = ['unidade1-grupo1' … 'unidade1-grupo5']`.
- `EMERGENCY_STOP` fora da whitelist de comandos (bypass), com registro auditável na borda.
- Teste do broker com token inválido (deve fechar com código **4001**):

```bash
npx wscat -c "wss://smart40-broker.onrender.com?token=token-invalido"
# esperado: Disconnected (code: 4001, ...)
```

- Evidência conjunta: PR aprovado + print do wscat (sem token válido aparecendo).

## G2 — Cobot

- Publicar o serviço e informar a URL base para `COBOT_SERVICE_URL`.
- RBAC: leitura (GET) → OPERATOR, ENGINEER, ADMIN; acionamento/calibração (POST…) → ENGINEER, ADMIN.
- Teste conjunto: OPERATOR em `POST /api/cobot/commands` → **403**; ENGINEER → serviço responde.

## G3 — MES/OEE (Neon)

- Publicar o serviço e informar a URL base para `MES_SERVICE_URL`. O Gateway suporta SSE (`text/event-stream`) em streaming.
- A string de conexão do Neon fica **somente** no Secret Manager do serviço do G3. Nunca no Git, em prints ou em variáveis `VITE_`.

## G4 — SPA na Vercel

Rewrite no `vercel.json` (a SPA chama `/api/...` no próprio domínio → sem CORS):

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://auth-gateway-XXXXX.southamerica-east1.run.app/api/:path*" }
  ]
}
```

Fluxo de login na SPA:

1. `POST /api/auth/login` com `{ "usuario", "senha" }` → guarda `access_token` (memória) e `refresh_token`.
2. Envia `Authorization: Bearer <access_token>` em todas as chamadas `/api/*`.
3. Ao receber 401, chama `POST /api/auth/refresh` com `{ "refresh_token" }` uma vez e repete a chamada. Se falhar de novo, volta para a tela de login.
4. Sair: `POST /api/auth/logout` com o refresh token no corpo.
5. Usar `role` da resposta só para esconder botões. Quem decide o acesso é o Gateway (403).

Auditoria `VITE_`: nenhuma variável `VITE_` pode conter segredo, token ou senha, porque elas vão para o JavaScript público. O único valor aceitável seria uma URL pública, e com o rewrite nem isso é necessário.
