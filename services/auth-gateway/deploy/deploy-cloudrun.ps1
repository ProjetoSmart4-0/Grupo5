# Deploy do auth-gateway no Cloud Run (Grupo 5 - SMART 4.0).
# Uso (PowerShell, dentro de services\auth-gateway):
#   .\deploy\deploy-cloudrun.ps1 -ProjectId SEU_PROJECT_ID
#   .\deploy\deploy-cloudrun.ps1 -ProjectId SEU_PROJECT_ID -CriarSegredos
#
# -CriarSegredos: cria jwt-secret e auth-users (somente na primeira vez).
# Detalhes e rotacao: docs\deploy-cloud-run.md

param(
  [Parameter(Mandatory = $true)][string]$ProjectId,
  [string]$Regiao = "southamerica-east1",
  [string]$Servico = "auth-gateway",
  [switch]$CriarSegredos,
  [int]$MinInstancias = 0
)

$ErrorActionPreference = "Stop"

gcloud config set project $ProjectId | Out-Null
gcloud config set run/region $Regiao | Out-Null

Write-Host "Ativando APIs..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

if ($CriarSegredos) {
  Write-Host "Criando jwt-secret (valor nao exibido)..."
  node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | gcloud secrets create jwt-secret --data-file=-

  Write-Host "Gerando contas dos 5 grupos..."
  node scripts/gerar-usuarios.js
  gcloud secrets create auth-users --data-file=credenciais-local/auth-users.json

  $num = gcloud projects describe $ProjectId --format="value(projectNumber)"
  $sa = "serviceAccount:$num-compute@developer.gserviceaccount.com"

  foreach ($s in @("jwt-secret", "auth-users")) {
    gcloud secrets add-iam-policy-binding $s --member=$sa --role=roles/secretmanager.secretAccessor | Out-Null
  }
}

Write-Host "Publicando $Servico..."
gcloud run deploy $Servico `
  --source . `
  --allow-unauthenticated `
  --port 8080 `
  --min-instances $MinInstancias --max-instances 3 `
  --set-secrets "JWT_SECRET=jwt-secret:latest,AUTH_USERS=auth-users:latest" `
  --set-env-vars "ACCESS_TOKEN_TTL=1h,REFRESH_TOKEN_TTL=7d"

$url = gcloud run services describe $Servico --format="value(status.url)"
Write-Host "URL: $url"
curl.exe -s -i "$url/health"
