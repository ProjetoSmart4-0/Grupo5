# Matriz RBAC por rota e por papel - Sprint 3

- Data e hora: 30/11/2026, 14:48:56
- Alvo: http://localhost:8080
- Total: 58 | Aprovados: 58 | Falhas: 0
- Resultado: PASS

"liberado" = o Gateway nao bloqueou (HTTP 501 enquanto o servico nao estiver integrado).

| Rota | Cenario | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| GET /api/iot/telemetry | sem token | 401 | 401 | PASS |
| GET /api/iot/telemetry | token invalido | 401 | 401 | PASS |
| GET /api/iot/telemetry | OPERATOR | liberado | 501 | PASS |
| GET /api/iot/telemetry | ENGINEER | liberado | 501 | PASS |
| GET /api/iot/telemetry | MANAGER | 403 | 403 | PASS |
| GET /api/iot/telemetry | ADMIN | liberado | 501 | PASS |
| POST /api/iot/commands | sem token | 401 | 401 | PASS |
| POST /api/iot/commands | token invalido | 401 | 401 | PASS |
| POST /api/iot/commands | OPERATOR | liberado | 501 | PASS |
| POST /api/iot/commands | ENGINEER | 403 | 403 | PASS |
| POST /api/iot/commands | MANAGER | 403 | 403 | PASS |
| POST /api/iot/commands | ADMIN | liberado | 501 | PASS |
| POST /api/iot/config | sem token | 401 | 401 | PASS |
| POST /api/iot/config | token invalido | 401 | 401 | PASS |
| POST /api/iot/config | OPERATOR | 403 | 403 | PASS |
| POST /api/iot/config | ENGINEER | liberado | 501 | PASS |
| POST /api/iot/config | MANAGER | 403 | 403 | PASS |
| POST /api/iot/config | ADMIN | liberado | 501 | PASS |
| GET /api/cobot/status | sem token | 401 | 401 | PASS |
| GET /api/cobot/status | token invalido | 401 | 401 | PASS |
| GET /api/cobot/status | OPERATOR | liberado | 501 | PASS |
| GET /api/cobot/status | ENGINEER | liberado | 501 | PASS |
| GET /api/cobot/status | MANAGER | 403 | 403 | PASS |
| GET /api/cobot/status | ADMIN | liberado | 501 | PASS |
| POST /api/cobot/commands | sem token | 401 | 401 | PASS |
| POST /api/cobot/commands | token invalido | 401 | 401 | PASS |
| POST /api/cobot/commands | OPERATOR | 403 | 403 | PASS |
| POST /api/cobot/commands | ENGINEER | liberado | 501 | PASS |
| POST /api/cobot/commands | MANAGER | 403 | 403 | PASS |
| POST /api/cobot/commands | ADMIN | liberado | 501 | PASS |
| GET /api/mes/oee | sem token | 401 | 401 | PASS |
| GET /api/mes/oee | token invalido | 401 | 401 | PASS |
| GET /api/mes/oee | OPERATOR | 403 | 403 | PASS |
| GET /api/mes/oee | ENGINEER | 403 | 403 | PASS |
| GET /api/mes/oee | MANAGER | liberado | 501 | PASS |
| GET /api/mes/oee | ADMIN | liberado | 501 | PASS |
| GET /api/mes/orders | sem token | 401 | 401 | PASS |
| GET /api/mes/orders | token invalido | 401 | 401 | PASS |
| GET /api/mes/orders | OPERATOR | 403 | 403 | PASS |
| GET /api/mes/orders | ENGINEER | 403 | 403 | PASS |
| GET /api/mes/orders | MANAGER | liberado | 501 | PASS |
| GET /api/mes/orders | ADMIN | liberado | 501 | PASS |
| POST /api/mes/orders | sem token | 401 | 401 | PASS |
| POST /api/mes/orders | token invalido | 401 | 401 | PASS |
| POST /api/mes/orders | OPERATOR | 403 | 403 | PASS |
| POST /api/mes/orders | ENGINEER | 403 | 403 | PASS |
| POST /api/mes/orders | MANAGER | liberado | 501 | PASS |
| POST /api/mes/orders | ADMIN | liberado | 501 | PASS |
| GET /api/v1/test/admin | sem token | 401 | 401 | PASS |
| GET /api/v1/test/admin | token invalido | 401 | 401 | PASS |
| GET /api/v1/test/admin | OPERATOR | 403 | 403 | PASS |
| GET /api/v1/test/admin | ENGINEER | 403 | 403 | PASS |
| GET /api/v1/test/admin | MANAGER | 403 | 403 | PASS |
| GET /api/v1/test/admin | ADMIN | liberado | 200 | PASS |
| POST /api/iot/commands | OPERATOR EMERGENCY_STOP | liberado | 501 | PASS |
| POST /api/iot/commands | ENGINEER EMERGENCY_STOP | liberado | 501 | PASS |
| POST /api/iot/commands | MANAGER EMERGENCY_STOP | liberado | 501 | PASS |
| POST /api/iot/commands | ADMIN EMERGENCY_STOP | liberado | 501 | PASS |
