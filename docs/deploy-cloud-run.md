# Deploy do auth-gateway no GCP Cloud Run — Grupo 5

Pré-requisitos: projeto GCP com faturamento ativo, permissão de Editor (ou Cloud Run Admin + Secret Manager Admin + Cloud Build Editor) e o [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) instalado.

Comandos para o **PowerShell** do Windows, executados na raiz do repositório. O script `services/auth-gateway/deploy/deploy-cloudrun.ps1` executa os passos 3 a 6 automaticamente.

## 1. Login e projeto

```powershell
gcloud auth login
gcloud config set project SEU_PROJECT_ID
gcloud config set run/region southamerica-east1
```

A região `southamerica-east1` (São Paulo) reduz a latência para a bancada e ajuda na meta de p95 < 200 ms.

## 2. Ativar as APIs

```powershell
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
```

## 3. Criar os segredos (nunca no Git)

```powershell
cd services\auth-gateway

# JWT_SECRET gerado e enviado direto ao Secret Manager (não aparece na tela)
node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | gcloud secrets create jwt-secret --data-file=-

# Contas de login dos 5 grupos (somente hashes no segredo)
npm run usuarios
gcloud secrets create auth-users --data-file=credenciais-local\auth-users.json
```

As senhas de cada grupo ficam em `credenciais-local\credenciais-unidade1-grupoN.txt`. Entregue cada arquivo ao grupo correspondente por canal privado. Nunca envie por print, e-mail aberto ou repositório.

## 4. Permitir que o Cloud Run leia os segredos

```powershell
$NUM = gcloud projects describe (gcloud config get-value project) --format="value(projectNumber)"
$SA = "serviceAccount:$NUM-compute@developer.gserviceaccount.com"
gcloud secrets add-iam-policy-binding jwt-secret --member=$SA --role=roles/secretmanager.secretAccessor
gcloud secrets add-iam-policy-binding auth-users --member=$SA --role=roles/secretmanager.secretAccessor
```

## 5. Deploy (Cloud Build constrói a imagem a partir do Dockerfile)

```powershell
gcloud run deploy auth-gateway `
  --source . `
  --allow-unauthenticated `
  --port 8080 `
  --min-instances 0 --max-instances 3 `
  --set-secrets "JWT_SECRET=jwt-secret:latest,AUTH_USERS=auth-users:latest" `
  --set-env-vars "ACCESS_TOKEN_TTL=1h,REFRESH_TOKEN_TTL=7d"
```

- `--allow-unauthenticated` é necessário porque a autenticação é feita pelo próprio Gateway (JWT). Sem essa opção, o Google bloquearia a SPA antes do Gateway.
- O Cloud Run escala de 0 a N instâncias. Para evitar o atraso da primeira requisição (cold start) durante a homologação, use `--min-instances 1` (gera custo).

Ao terminar, o comando mostra a URL HTTPS (`https://auth-gateway-xxxxx.southamerica-east1.run.app`).

## 6. Conectar os microsserviços (quando os grupos publicarem)

```powershell
gcloud run services update auth-gateway --update-env-vars "IOT_SERVICE_URL=https://...,COBOT_SERVICE_URL=https://...,MES_SERVICE_URL=https://..."
```

Use somente o endereço base (sem caminho). O Gateway repassa o caminho completo, por exemplo `/api/v1/mes/oee`.

## 7. Validar e gerar evidências

```powershell
$URL = gcloud run services describe auth-gateway --format="value(status.url)"
curl.exe -i "$URL/health"

# Suíte automatizada contra a nuvem (login com a senha do grupo 5)
$env:BASE_URL = $URL
npm test
node scripts\medir-latencia.js --url "$URL/health" --n 200 --saida ..\..\docs\evidence\sprint3\latencia-cloudrun.md
Remove-Item Env:BASE_URL
```

Atenção: os testes 1 a 25 assinam tokens com o `JWT_SECRET` do `.env` local. Contra o Cloud Run eles só funcionam se o `.env` tiver o mesmo segredo do Secret Manager. Alternativa sem expor o segredo: use a coleção Postman com o ambiente `cloudrun`, que faz login pelas rotas `/api/auth/*`.

Evidências: print do `gcloud run deploy` (URL), do `/health` com cadeado HTTPS no navegador, do Postman Runner e do relatório de latência. Salve em `docs/evidence/sprint3/`.

## 8. Rotação dos tokens (Semana 8)

1. Crie uma nova versão do segredo: `node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | gcloud secrets versions add jwt-secret --data-file=-`
2. Janela de transição (opcional): crie o segredo `jwt-secret-anterior` com o valor antigo e publique com `--update-secrets "JWT_SECRET=jwt-secret:latest,JWT_SECRET_ANTERIOR=jwt-secret-anterior:latest"`.
3. Emita o novo conjunto: `npm run usuarios`, `gcloud secrets versions add auth-users --data-file=credenciais-local\auth-users.json` e redistribua as senhas.
4. Fim da janela: `gcloud run services update auth-gateway --remove-secrets JWT_SECRET_ANTERIOR`. Todos os tokens antigos passam a receber 401.
5. Revogação imediata de tudo (incidente): `gcloud run services update auth-gateway --update-env-vars "TOKENS_VALIDOS_APOS=2026-12-07T12:00:00Z"`.
6. Revalide: Postman (401/403), broker 4001 (G1) e registre em `docs/evidence/sprint3/rotacao-tokens.md`.

## 9. CORS

Com o rewrite da Vercel (ver `docs/integracao-grupos.md`), a SPA chama `/api/*` no próprio domínio e não há CORS. Somente se algum cliente precisar chamar a URL do Cloud Run direto do navegador: `--update-env-vars "CORS_ORIGINS=https://app-do-g4.vercel.app"`.
