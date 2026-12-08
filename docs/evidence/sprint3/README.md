# Evidências — Sprint 3

## SMART 4.0 — Planta N2 — Grupo 5

### Objetivo

Registrar as evidências relacionadas à autenticação JWT, autorização RBAC, contratos OpenAPI, segurança, integração e implantação do API Gateway.

### Controle de atividades

Situação em 08/12/2026. "Implementado" significa que o código existe; a evidência ainda precisa ser registrada com data, versão e resultado.

| Atividade | Data | Versão | Resultado | Evidência |
|---|---|---|---|---|
| Validação JWT HS256 | — | 0.3.0 | Implementado | `testes-seguranca.md` |
| Testes HTTP 401 | — | 0.3.0 | Implementado | `testes-seguranca.md`, `matriz-rbac-*.md` |
| Testes HTTP 403 | — | 0.3.0 | Implementado | `matriz-rbac-*.md` |
| Testes HTTP 200 | — | 0.3.0 | Implementado | `testes-seguranca.md` |
| Login / refresh / logout | — | 0.3.0 | Implementado | testes 26–33 |
| Roteamento para IoT, Cobot e MES | 01/12/2026 | 0.3.0 | PASS — G1, G2 e G3 aceitam o token do Gateway; dados pelo Gateway | `integracao/teste-integracao-nuvem.md` |
| Front G4 pelo Gateway (login/refresh/logout) | 01/12/2026 | 0.3.0 | PASS | `integracao/teste-integracao-nuvem.md` |
| 401 do serviço vira 502 (sessão preservada) | 08/12/2026 | 0.3.0 | PASS — 5 testes em `proxy.test.js` | `integracao/teste-integracao-nuvem.md` |
| Validação OpenAPI | 30/11/2026 | 0.3.0 | Refs e x-rbac conferidos; lint no CI pendente | `validacao-openapi.png` |
| Whitelist de comandos | — | — | Pendente (G1 + G5) | — |
| Broker WebSocket 4001 | — | — | Pendente (G1 + G5) | `wscat-4001.png` |
| Auditoria de segredos | 30/11/2026 | base 5e795e2 | PASS (árvore + histórico); `VITE_` do G4 pendente | `git-secrets-audit.md`, `auditoria-historico.md` |
| Docker local | — | 0.3.0 | PASS — 16/16 etapas | `docker/`, `prints/11-docker-16-etapas.png` |
| Deploy na nuvem (Render, ADR-001) | 30/11/2026 | 0.3.0 (`8b01cdf`) | PASS — https://smart40-auth-gateway.onrender.com, 16/16 testes de bloqueio | `render/teste-nuvem-render.md` |
| Testes de CORS | 01/12/2026 | — | PASS — front do G4 usa rewrite único para o Gateway (mesma origem, sem CORS) | `integracao/teste-integracao-nuvem.md` |
| Rotatividade de tokens | — | 0.3.0 | Implementado; execução na Semana 8 | `rotacao-tokens.md` |
| Monitoramento de latência | — | 0.3.0 | Script pronto | `latencia-*.md` |

### Classificação dos resultados

- PASS: atividade validada com sucesso.
- PASS WITH LIMITATION: atividade validada com limitações registradas.
- BLOCKED: atividade impedida por uma dependência ou bloqueio.
- FAIL: atividade executada sem atingir o resultado esperado.

### Regras de segurança

Nenhum token, segredo ou credencial deverá ser incluído nas evidências.

Cada teste deverá conter data, hora, versão, resultado esperado e resultado obtido.

A escrita nos CLPs depende de autorização formal do responsável pela automação.
