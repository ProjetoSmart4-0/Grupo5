# ADR-001 — Plataforma de nuvem do auth-gateway: Render

- Data: 30/11/2026
- Situação: **aceita**
- Grupo: 5 — API Gateway, IAM, Segurança RBAC & Cloud
- Contexto da decisão: o professor liberou a escolha da plataforma de nuvem (o guia sugeria GCP Cloud Run).

## Contexto

O auth-gateway precisa:

- rodar o contêiner Docker já validado (16/16 etapas no Docker local);
- ter HTTPS automático e variáveis de ambiente secretas;
- fazer deploy a partir do GitHub (CI/CD);
- suportar respostas em streaming (SSE do MES);
- ter custo zero e **não exigir cartão de crédito** dos alunos.

Outros grupos da turma já usam o Render: o broker do G1 está em `onrender.com` e o cobot-service do G2 é configurado no Render.

## Opções avaliadas (30/11/2026)

| Opção | Cartão | Prós | Contras |
|---|---|---|---|
| **Render (Free)** | Não | Docker, HTTPS, deploy por push, mesma plataforma dos outros grupos, segredo gerado pela plataforma | Dorme após 15 min sem tráfego (~1 min para acordar); 750 h/mês por workspace; pode reiniciar; sem região na América do Sul |
| GCP Cloud Run | Sim (verificação) | Sugerido no roteiro, região São Paulo, escala 0..N com partida rápida, Secret Manager | Exige cartão para o teste gratuito |
| Azure for Students | Não (e-mail acadêmico) | US$ 100 em créditos | Elegibilidade do e-mail incerta; configuração nova na véspera da entrega |
| Railway (Free) | Não | Simples | US$ 1/mês de uso não mantém o serviço no ar |
| Fly.io | Sim | Boa rede | Sem plano gratuito para novos usuários |

## Decisão

Publicar o auth-gateway no **Render, plano Free, região `virginia`**, como Web Service Docker definido em `render.yaml` (Blueprint versionado no repositório).

- `JWT_SECRET` gerado pelo Render (`generateValue`, 256 bits): nenhum aluno vê ou copia a chave.
- `AUTH_USERS` (somente hashes scrypt) informado no painel.
- Deploy automático a cada commit na branch configurada.
- O material do Cloud Run (`docs/deploy-cloud-run.md`, `deploy-cloudrun.ps1`) fica como alternativa caso a turma obtenha um projeto GCP.

## Consequências e limitações (registrar nas evidências)

1. **Spin-down:** sem tráfego por 15 min, o serviço dorme e a primeira requisição leva cerca de 1 min. Mitigação: ping em `/health` a cada 10 min (cron-job.org ou UptimeRobot). Um serviço sempre ligado usa ~720 h, dentro das 750 h do workspace do G5.
2. **Reinício a qualquer momento:** a lista de revogação em memória (logout/refresh) se perde no reinício. A revogação em massa (`TOKENS_VALIDOS_APOS`) e a rotação do `JWT_SECRET` continuam valendo.
3. **Latência:** a região mais próxima do Brasil é `virginia`. A meta de p95 < 200 ms é medida com o serviço acordado. Se ficar perto do limite, registrar PASS WITH LIMITATION.
4. **Segredo compartilhado:** G1 e G2 validam o JWT por conta própria. O dono do serviço no Render copia o `JWT_SECRET` do painel e entrega por canal privado.
5. **Recursos:** 0,1 CPU e 512 MB no plano Free, suficientes para o gateway (proxy leve).
