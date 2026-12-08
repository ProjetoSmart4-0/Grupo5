# Etapa 6 - Validacao do auth-gateway no Docker (Grupo 5 - SMART 4.0)
#
# Uso (PowerShell, na raiz do projeto, com o Docker Desktop aberto):
#   powershell -ExecutionPolicy Bypass -File .\scripts\docker-validar.ps1
#   powershell -ExecutionPolicy Bypass -File .\scripts\docker-validar.ps1 -ManterRodando
#
# Faz: build da imagem, sobe o conteiner na porta 8080, testa /health, roda as
# suites (Node, matriz RBAC, PyTest), testa tokens Python, mede latencia e salva
# tudo em docs\evidence\sprint3\docker\ (nenhum token ou segredo e gravado).

param([switch]$ManterRodando)

$ErrorActionPreference = "Continue"
$env:NO_COLOR = "1"
$env:FORCE_COLOR = "0"

$raiz = Split-Path -Parent $PSScriptRoot
$gw = Join-Path $raiz "services\auth-gateway"
$saida = Join-Path $raiz "docs\evidence\sprint3\docker"
New-Item -ItemType Directory -Force -Path $saida | Out-Null

$imagem = "smart40-auth-gateway"
$conteiner = "smart40-gateway"
$url = "http://localhost:8080"
$resultados = New-Object System.Collections.ArrayList

function Executar($titulo, $comando, $arquivo) {
  Write-Host ""
  Write-Host "==== $titulo ====" -ForegroundColor Cyan
  Write-Host "> $comando"
  $log = Join-Path $saida $arquivo
  $inicio = Get-Date
  cmd /c "$comando 2>&1" | ForEach-Object { Write-Host $_; $_ } | Out-File -Encoding utf8 $log
  $codigo = $LASTEXITCODE
  $seg = [math]::Round(((Get-Date) - $inicio).TotalSeconds, 1)
  $status = if ($codigo -eq 0) { "PASS" } else { "FAIL" }
  $cor = if ($codigo -eq 0) { "Green" } else { "Red" }
  Write-Host "[$status] $titulo ($seg s)" -ForegroundColor $cor
  [void]$resultados.Add([pscustomobject]@{ Etapa = $titulo; Resultado = $status; Log = $arquivo; Codigo = $codigo })
  return $codigo
}

function Registrar($titulo, $ok, $arquivo, $detalhe) {
  $status = if ($ok) { "PASS" } else { "FAIL" }
  [void]$resultados.Add([pscustomobject]@{ Etapa = $titulo; Resultado = $status; Log = $arquivo; Codigo = $detalhe })
}

Set-Location $gw

# ---------------------------------------------------------------- 6.3 Docker
if ((Executar "6.3 Docker instalado e ativo" "docker version" "01-docker-version.txt") -ne 0) {
  Write-Host "Abra o Docker Desktop, aguarde 'Engine running' e execute novamente." -ForegroundColor Yellow
  exit 1
}

# ---------------------------------------------------------------- 6.4 .env e dependencias
if (-not (Test-Path ".env")) {
  Write-Host "Criando .env local (segredo aleatorio, nao sera exibido)..."
  node scripts/configurar-env-local.js
}

$envTexto = Get-Content ".env" -Raw
if ($envTexto -notmatch "(?m)^TEST_LOGIN_PASSWORD=\S+") {
  Write-Host "AVISO: o .env nao tem TEST_LOGIN_PASSWORD/AUTH_USERS (versao antiga)." -ForegroundColor Yellow
  Write-Host "Os testes de login (29-33) serao pulados. Para inclui-los: node scripts/configurar-env-local.js --forcar" -ForegroundColor Yellow
}

if (-not (Test-Path "node_modules\express\package.json") -or -not (Test-Path "node_modules\jsonwebtoken\package.json")) {
  if ((Executar "Dependencias de teste (npm ci)" "npm ci" "02-npm-ci.txt") -ne 0) {
    Write-Host "npm ci falhou. Feche o VS Code/explorador que estiver usando node_modules, apague services\auth-gateway\node_modules e execute novamente." -ForegroundColor Red
    exit 1
  }
}

# ---------------------------------------------------------------- 6.5 Build
if ((Executar "6.5 Construir a imagem" "docker build -t $imagem ." "03-docker-build.txt") -ne 0) {
  Write-Host "Falha no build. Veja docs\evidence\sprint3\docker\03-docker-build.txt" -ForegroundColor Red
  exit 1
}
Executar "6.5 Imagem listada" "docker images $imagem" "04-docker-images.txt" | Out-Null

# Confere que nenhum segredo entrou na imagem (.dockerignore)
Executar "6.5 Conteudo da imagem (/app)" "docker run --rm --entrypoint ls $imagem -a /app" "05-imagem-conteudo.txt" | Out-Null
$conteudo = Get-Content (Join-Path $saida "05-imagem-conteudo.txt")
$vazou = @($conteudo | Where-Object { $_ -match '^(\.env|credenciais-local|tokens-local)$' })
Registrar "6.5 Imagem sem .env/credenciais" ($vazou.Count -eq 0) "05-imagem-conteudo.txt" ($vazou -join ",")
if ($vazou.Count -eq 0) { Write-Host "[PASS] Nenhum .env ou credencial dentro da imagem" -ForegroundColor Green }
else { Write-Host "[FAIL] Arquivos sensiveis na imagem: $($vazou -join ', ')" -ForegroundColor Red }

# ---------------------------------------------------------------- 6.6 Executar
cmd /c "docker rm -f $conteiner >nul 2>&1"
Executar "6.6 Executar o conteiner" "docker run -d --name $conteiner -p 8080:8080 --env-file .env -e PORT=8080 $imagem" "06-docker-run.txt" | Out-Null

Write-Host "Aguardando o Gateway responder..."
$ativo = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  $codigo = curl.exe -s -o NUL -w "%{http_code}" "$url/health"
  if ($codigo -eq "200") { $ativo = $true; break }
}
if (-not $ativo) {
  cmd /c "docker logs $conteiner 2>&1" | Out-File -Encoding utf8 (Join-Path $saida "99-docker-logs.txt")
  Write-Host "O conteiner nao respondeu em 30 s. Logs salvos em 99-docker-logs.txt" -ForegroundColor Red
  exit 1
}

# ---------------------------------------------------------------- 6.7 / 6.8
Executar "6.7 Conteiner ativo (docker ps)" "docker ps --filter name=$conteiner" "07-docker-ps.txt" | Out-Null
Executar "6.8 Rota /health" "curl.exe -s -i $url/health" "08-health.txt" | Out-Null

# ---------------------------------------------------------------- 6.9 Testes
$env:BASE_URL = $url
Executar "6.9 Suite Node (security.test.js)" "node --test --test-reporter=spec security.test.js" "09-testes-seguranca.txt" | Out-Null
Executar "6.9 Matriz RBAC por rota e papel" "node scripts/matriz-rbac.js --saida ..\..\docs\evidence\sprint3\docker\10-matriz-rbac.md" "10-matriz-rbac.txt" | Out-Null
Executar "Latencia p95 (/api/v1/test/admin)" "node scripts/medir-latencia.js --url $url/api/v1/test/admin --admin --n 200 --saida ..\..\docs\evidence\sprint3\docker\11-latencia.md" "11-latencia.txt" | Out-Null

# ---------------------------------------------------------------- 6.10 Python
Set-Location $raiz
$py = Get-Command py -ErrorAction SilentlyContinue
if ($py) {
  cmd /c "py -c `"import jwt, requests, pytest`" >nul 2>&1"
  if ($LASTEXITCODE -ne 0) {
    Executar "Dependencias Python (PyJWT, requests, pytest)" "py -m pip install --user PyJWT requests pytest" "12a-pip-install.txt" | Out-Null
  }
  Executar "6.10 Gerar tokens Python" "py generate-test-tokens.py --todos" "12-tokens-python.txt" | Out-Null
  cmd /c "py generate-test-tokens.py --origem unidade1-grupo5 --perfil ADMIN --expirado >nul 2>&1"

  $teste = @"
import json, urllib.request, urllib.error
def status(arquivo):
    req = urllib.request.Request('$url/api/v1/test/admin')
    if arquivo:
        token = json.load(open('tokens-local/' + arquivo))['token']
        req.add_header('Authorization', 'Bearer ' + token)
    try:
        return urllib.request.urlopen(req).status
    except urllib.error.HTTPError as e:
        return e.code
casos = [('ADMIN (Python)', 'unidade1-grupo5-ADMIN.json', 200),
         ('OPERATOR (Python)', 'unidade1-grupo5-OPERATOR.json', 403),
         ('ADMIN expirado (Python)', 'unidade1-grupo5-ADMIN-expirado.json', 401),
         ('ENGINEER grupo3 (Python)', 'unidade1-grupo3-ENGINEER.json', 403),
         ('Sem token', None, 401)]
falhas = 0
for nome, arq, esperado in casos:
    obtido = status(arq)
    ok = obtido == esperado
    falhas += 0 if ok else 1
    print(f"{'PASS' if ok else 'FAIL'}  {nome:26} esperado {esperado}  obtido {obtido}")
raise SystemExit(1 if falhas else 0)
"@
  $arqPy = Join-Path $env:TEMP "g5_tokens_docker.py"
  Set-Content -Path $arqPy -Value $teste -Encoding UTF8
  Executar "6.10 Tokens Python no Docker" "py `"$arqPy`"" "13-tokens-python-docker.txt" | Out-Null
  Remove-Item $arqPy -ErrorAction SilentlyContinue

  cmd /c "py -c `"import pytest, requests`" >nul 2>&1"
  if ($LASTEXITCODE -eq 0) {
    Executar "PyTest (test_integration.py)" "py -m pytest tests/test_integration.py -q" "14-pytest.txt" | Out-Null
  } else {
    Executar "Suite Python (test_integration.py)" "py tests/test_integration.py" "14-pytest.txt" | Out-Null
  }
} else {
  Write-Host "Python (py) nao encontrado: etapa 6.10 pulada." -ForegroundColor Yellow
}
Remove-Item Env:BASE_URL -ErrorAction SilentlyContinue

# ---------------------------------------------------------------- Logs e encerramento
cmd /c "docker logs $conteiner 2>&1" | Out-File -Encoding utf8 (Join-Path $saida "15-docker-logs-gateway.txt")

if (-not $ManterRodando) {
  Executar "6.11 Encerrar o conteiner" "docker stop $conteiner" "16-docker-stop.txt" | Out-Null
  cmd /c "docker rm $conteiner >nul 2>&1"
}

# ---------------------------------------------------------------- Relatorio
$falhas = @($resultados | Where-Object { $_.Resultado -ne "PASS" }).Count
$geral = if ($falhas -eq 0) { "PASS" } else { "FAIL" }
$versao = (Get-Content (Join-Path $gw "package.json") -Raw | ConvertFrom-Json).version
$dockerVer = (cmd /c "docker version --format {{.Server.Version}} 2>nul")
$nodeVer = (cmd /c "node --version")

$linhas = @(
  "# Validacao do auth-gateway no Docker - Sprint 3",
  "",
  "- Data e hora: $(Get-Date -Format 'dd/MM/yyyy HH:mm:ss')",
  "- Computador: $env:COMPUTERNAME",
  "- Versao do Gateway: $versao",
  "- Docker Engine: $dockerVer | Node.js (testes): $nodeVer",
  "- Imagem: $imagem | Conteiner: $conteiner | URL: $url",
  "- Resultado geral: **$geral** ($($resultados.Count - $falhas)/$($resultados.Count) etapas)",
  "",
  "| Etapa | Resultado | Log |",
  "|---|---|---|"
)
foreach ($r in $resultados) { $linhas += "| $($r.Etapa) | $($r.Resultado) | ``$($r.Log)`` |" }
$linhas += ""
$linhas += "Nenhum token, senha ou segredo foi gravado nestes arquivos."
$linhas | Out-File -Encoding utf8 (Join-Path $saida "00-resumo.md")

Write-Host ""
Write-Host "================ RESUMO ================" -ForegroundColor Cyan
$resultados | Format-Table Etapa, Resultado, Log -AutoSize
$corGeral = if ($geral -eq "PASS") { "Green" } else { "Red" }
Write-Host "Resultado geral: $geral" -ForegroundColor $corGeral
Write-Host "Evidencias em docs\evidence\sprint3\docker\ (tire o print deste resumo)."
