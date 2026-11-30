# Prints para o relatório — Sprint 3 (Grupo 5)

Capturados em 30/11/2026. Nenhuma imagem contém senha, token ou segredo.

| Arquivo | O que comprova | Origem dos dados |
|---|---|---|
| `01-portal-login.jpg` | Portal de login do Grupo 5 publicado na nuvem, com o visual criado pelo grupo | https://smart40-auth-gateway.onrender.com/ |
| `02-health-nuvem.jpg` | Gateway ativo na nuvem (`/health` → status ok, versão 0.3.0) | `/health` no Render |
| `03-login-erro.jpg` | Login recusado com usuário inexistente ("Usuário ou senha incorretos.") | Portal na nuvem |
| `04-painel-manager-rbac.jpg` | Login real como MANAGER; RBAC: telemetria 403, robô 403, OEE liberado, ADMIN 403 | Portal na nuvem |
| `05-painel-admin-rbac.jpg` | Login real como ADMIN; todas as rotas liberadas (área ADMIN 200) | Portal na nuvem |
| `06-render-servico-live.jpg` | Serviço Docker no Render (plano Free), repositório, branch, commit `4fa0648` e status Live | Painel do Render |
| `07-nuvem-seguranca-latencia.png` | 16/16 testes de bloqueio na nuvem e latência (p95 167,6 ms rota protegida; 202,6 ms `/health`; 0,7 ms no gateway) | `render/teste-nuvem-render.md` |
| `08-github-actions.jpg` | Workflows de CI (testes de segurança e validação do OpenAPI) concluídos com sucesso | GitHub Actions |
| `09-ci-44-testes.jpg` | Suíte de segurança no CI: 44 testes, 44 aprovados, 0 falhas | Job "testes", commit `4fa0648` |
| `10-pull-request.jpg` | Pull Request #1 da branch `sprint3/gateway-auth-rbac` para `main` | GitHub |
| `11-docker-16-etapas.png` | Validação no Docker: 16/16 etapas, imagem sem segredos, p95 7,0 ms (versão com 33 testes) | `docker/00-resumo.md` |
| `12-auditoria-segredos.png` | Auditoria de segredos do repositório (árvore + histórico): PASS | `git-secrets-audit.md`, `auditoria-historico.md` |

Prints da Sprint 2: `docs/evidence/sprint2/testes-seguranca-gateway.png`.

Observações para o texto do relatório:

- O print do Docker (11) é da execução das 14:49, antes do alinhamento às rotas `/api/v1` (suíte com 33 testes). A suíte atual (44 testes) roda no CI (09) e foi validada na nuvem (07).
- A latência do `/health` (202,6 ms) ficou 2,6 ms acima da meta por causa da distância Brasil ↔ Virgínia; o processamento no gateway é de 0,7 ms (ADR-001).
