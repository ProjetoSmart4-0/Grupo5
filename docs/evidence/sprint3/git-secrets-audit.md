# Auditoria de segredos — Sprint 3

## Identificação

- Projeto: SMART 4.0 — Planta N2
- Grupo: 5 — API Gateway, IAM, Segurança RBAC & Cloud
- Data: 30/11/2026 (árvore atual e histórico do Git)
- Versão/commit: repositório `ProjetoSmart4-0/Grupo5` (público), base `5e795e2` + branch `sprint3/gateway-auth-rbac`
- Responsável: preencher
- Ferramenta: `scripts/auditar_segredos.py` (padrões: JWT, `JWT_SECRET`, `postgres://` / Neon, `VITE_` sensíveis, chaves privadas, chaves Google, senhas em texto, `unidade1-` em tokens; valores sempre mascarados)

## Objetivo

Verificar se existem credenciais, tokens, strings de conexão ou informações sensíveis no repositório (arquivos atuais e histórico), em screenshots, exports do Postman e variáveis `VITE_`.

## Resultados

| Verificação | Resultado | Observação |
|---|---|---|
| Proteção do arquivo `.env` | PASS | `.gitignore`, `.dockerignore` e `.gcloudignore` excluem `.env` e `.env.*` (exceto `.env.example`, sem valores) |
| Proteção dos tokens locais | PASS | `tokens-local/` e `credenciais-local/` no `.gitignore`, `.dockerignore` e `.gcloudignore` |
| Revisão dos arquivos atuais (texto) | PASS | 0 ocorrências (`auditoria-arvore-atual.md`, 30/11/2026) |
| Revisão do histórico Git | PASS | 7 commits (19/10 a 24/11/2026), todas as linhas adicionadas analisadas: 0 segredos; nenhum `.env`, token ou credencial jamais versionado (`auditoria-historico.md`). Um alerta no commit 2399130 era o placeholder `SUBSTITUA_...` do `.env.example` (falso positivo, verificado) |
| Revisão de screenshots | PASS | `docs/evidence/sprint2/testes-seguranca-gateway.png` revisada visualmente: mostra apenas nomes e resultados dos testes |
| Revisão de exports do Postman | PASS | `tests/postman/*.json` sem valores: `senha` vazia (tipo secret) e tokens só em variáveis de execução, apagados no request "99 Limpeza" |
| Revisão de variáveis `VITE_` | PASS (G5) | Nenhuma `VITE_` no repositório do G5. Repositório da SPA (G4): pendente, auditoria conjunta |
| Revisão de strings de conexão | PASS (G5) | Nenhuma `postgres://` no repositório do G5. A string do Neon fica só no Secret Manager do G3 |

## Medidas preventivas

- Segredos somente em variáveis de ambiente (`.env` local e Secret Manager no Cloud Run).
- `.env` gerado por script (`npm run env:local`) com segredo aleatório; nunca copiado entre computadores.
- Senhas de login guardadas apenas como hash scrypt (`AUTH_USERS`).
- `.dockerignore` e `.gcloudignore` impedem que segredos entrem na imagem ou no upload do Cloud Build.
- O gerador de tokens e os scripts nunca imprimem tokens ou segredos no terminal.
- Modelos de configuração (`.env.example`, ambientes Postman) sem valores.
- Workflow `security-tests.yml` usa um segredo descartável gerado dentro do próprio job.

## Ocorrências identificadas

Nenhum segredo real. Único alerta: placeholder `SUBSTITUA_...` em `services/auth-gateway/.env.example` (commits 2399130 a f51b75d), que não é credencial e não exige rotação.

Como o repositório é **público**, qualquer segredo que entrar no histórico deve ser tratado como vazado: trocar imediatamente, sem depender da remoção do arquivo.

## Conclusão

Repositório do Grupo 5: **PASS**. Árvore atual, histórico do Git, screenshot e exports do Postman sem segredos. Pendente apenas a auditoria conjunta das variáveis `VITE_` no repositório da SPA (G4).

Caso apareça um segredo real no histórico: trocar o segredo imediatamente (ver "Rotação dos tokens" em `docs/deploy-cloud-run.md`) e registrar o incidente. Apagar o arquivo não resolve um vazamento anterior.

Resultado final (repositório G5): **PASS**.
