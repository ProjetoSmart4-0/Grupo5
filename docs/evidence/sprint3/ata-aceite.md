# Ata de aceite — Sprint 3 · Grupo 5

Projeto SMART 4.0 — Planta N2 · Pilar 4: Segurança e Integração

- Data: ____/____/2026
- Versão (tag): `sprint3-v1` · commit: ________
- Participantes: ______________________________________________

## Critérios de aceite (roteiro da Sprint 3, seção 8)

| Critério | Resultado (PASS / PASS WITH LIMITATION / BLOCKED / FAIL) | Evidência |
|---|---|---|
| [PORTÃO 3] Nenhum erro de CORS atribuível à autenticação nos fluxos homologados | | |
| 401 sem token, 403 com papel insuficiente e 4001 com token inválido no broker, em todas as rotas | | |
| Whitelist de comandos ratificada e testada (rejeição registrada; EMERGENCY_STOP sempre passa) | | |
| OpenAPI 3.0 consistente com todas as rotas e payloads implementados (zero divergências) | | |
| Zero segredos em Git, screenshots, exports do Postman ou variáveis `VITE_` | | `git-secrets-audit.md` |
| Autorização escrita de escrita no CLP verificada na evidência do G1 | | |
| Todas as branches curtas com PR revisado antes do merge | | |

## Entregáveis

| Entregável | Situação |
|---|---|
| Spec OpenAPI 3.0 final (tag `sprint3-v1`) | |
| auth-gateway estabilizado no Cloud Run (URL HTTPS) | |
| Matriz RBAC e política de whitelist (`rbac_whitelist_v1.md`) | |
| Relatório de auditoria de segredos (`git-secrets-audit.md`) | |
| Changelog de contratos e revisões de PR | |

## Declaração

O Grupo 5 declara que todas as evidências foram arquivadas em `docs/evidence/sprint3/` com data, versão e resultado, e que nenhum segredo foi exposto em repositório, screenshot ou export.

Assinaturas: ______________________ ______________________ ______________________
