# Política RBAC e Whitelist — Sprint 3 (v1)

Projeto SMART 4.0 — Planta N2 · Grupo 5 · Situação: **proposta implementada no auth-gateway, aguardando ratificação dos grupos**

## 1. Objetivo

Definir as regras de autenticação, autorização e controle de origens da Planta N2 SMART 4.0, aplicadas pelo auth-gateway antes de encaminhar as requisições aos microsserviços.

## 2. Autenticação JWT

- Algoritmo: HMAC-SHA256 (HS256). Qualquer outro algoritmo é rejeitado (401).
- Claims obrigatórias: `sub` (grupo), `role`, `origem` (igual a `sub`) e `exp`.
- Claims opcionais: `iat`, `jti` (permite revogação individual), `usuario`, `tipo` (`access` ou `refresh`).
- Validade: tokens de teste 24 horas; login → access 1 hora e refresh 7 dias.
- Refresh token não é aceito nas rotas da API e só pode ser usado uma vez.
- Segredo apenas em variável de ambiente (`.env` local e Secret Manager no Cloud Run).

## 3. Matriz RBAC por rota

Fonte única no código: `services/auth-gateway/src/rbac.js`. Fonte única no contrato: extensão `x-rbac` do `openapi-spec.yaml`. As duas foram conferidas (zero divergências).

| Rota (caminho real) | Método | OPERATOR | ENGINEER | MANAGER | ADMIN |
|---|---|---|---|---|---|
| `/api/v1/telemetry/*` (status, histórico, stream) | GET | ✅ | ✅ | ❌ | ✅ |
| `/api/v1/telemetry/commands` | POST | ✅ | ❌ | ❌ | ✅ |
| `/api/v1/telemetry/ingest` (a borda usa X-API-Key direto no G1) | POST | ❌ | ❌ | ❌ | ✅ |
| `/api/v1/cobot/*` (estado, garra, inspeções, streams) | GET | ✅ | ✅ | ❌ | ✅ |
| `/api/v1/cobot/*` (garra, rotinas, inspeção, telemetria) | POST/PUT/PATCH/DELETE | ❌ | ✅ | ❌ | ✅ |
| `/api/v1/mes/*` (ordens, estoque, peças, OEE, SSE) | GET | ❌ | ❌ | ✅ | ✅ |
| `/api/v1/mes/orders` e `/orders/{id}` | POST/PATCH | ❌ | ❌ | ✅ | ✅ |
| `/api/v1/mes/orders/{id}/pieces` | POST | ❌ | ✅ | ✅ | ✅ |
| `/api/v1/mes/pieces/*` (inspeção, expedição) | PATCH/POST | ❌ | ✅ | ❌ | ✅ |
| `/api/auth/login` e `/api/auth/refresh` | POST | pública | pública | pública | pública |
| `/api/auth/me` e `/api/auth/logout` | GET/POST | ✅ | ✅ | ✅ | ✅ |

Os prefixos curtos `/api/iot`, `/api/cobot` e `/api/mes` são traduzidos para os caminhos reais e seguem a mesma matriz.

**Divergência com o G1 (decidir em conjunto):** o `iot-service` libera leitura de telemetria também ao MANAGER e comandos também ao ENGINEER. A matriz acima segue o roteiro (MANAGER = relatórios/OEE; ENGINEER = leitura e configuração).

Regra padrão: rota sem política explícita → somente ADMIN (negação por padrão).

## 4. Whitelist de origens

```
origensPermitidas = ['unidade1-grupo1', 'unidade1-grupo2', 'unidade1-grupo3', 'unidade1-grupo4', 'unidade1-grupo5']
```

- No Gateway: token com `origem` fora da lista → 401, com registro `acesso_negado` no log.
- Na borda (Node-RED, Grupo 1): a mesma lista deve ser aplicada aos comandos recebidos. Validação conjunta G1 + G5 pendente.

## 5. Comando de emergência

- `POST /api/v1/telemetry/commands` com `{"command": "EMERGENCY_STOP"}` ou `{"command": "EMERGENCY"}` passa para **qualquer perfil autenticado** (bypass do RBAC), sempre com registro auditável (`emergency_stop_bypass`, com perfil, origem, IP e request id).
- Sem token, o comando é rejeitado (401). A borda (G1) deve tratar o EMERGENCY_STOP fora da whitelist de comandos.
- A emergência física e os intertravamentos locais prevalecem sobre qualquer comando de software. A aplicação web não substitui o circuito de segurança da Planta N2.
- Escrita no CLP somente com autorização formal (escrita) do responsável pela automação.

## 6. Respostas de segurança

| Código | Situação |
|---|---|
| 200/201/202/204 | Acesso autorizado |
| 400 | Requisição inválida (JSON inválido, campos ausentes, caminho com `%2f`) |
| 401 | Token ausente, inválido, expirado, revogado, algoritmo diferente de HS256 ou claims inválidas |
| 403 | Perfil sem permissão para a rota ou perfil desconhecido |
| 429 | Excesso de tentativas de login |
| 501 | Microsserviço ainda não integrado |
| 502/504 | Microsserviço indisponível ou sem resposta |
| WebSocket 4001 | Token inválido no handshake do broker (responsabilidade do G1, teste com wscat) |

## 7. Rotação e revogação de tokens

| Mecanismo | Como usar | Alcance |
|---|---|---|
| Logout / refresh | `POST /api/auth/logout`; refresh usado é revogado | Token específico, na instância que atendeu |
| Rotação do segredo | Novo `JWT_SECRET`; o antigo vai para `JWT_SECRET_ANTERIOR` durante a transição e depois é removido | Todos os tokens antigos |
| Revogação em massa | `TOKENS_VALIDOS_APOS=<data ISO>` | Todos os tokens emitidos antes da data, em todas as instâncias |

Procedimento da Semana 8 em `docs/deploy-cloud-run.md` (seção "Rotação dos tokens").

## 8. Pendências

- Ratificação da matriz por G1, G2, G3 e G4 (registrar aprovação no PR).
- Validação da whitelist na borda e do código 4001 no broker (G1 + G5).
- Testes 401/403 conjuntos com G2, G3 e G4 nas rotas reais.
