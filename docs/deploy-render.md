# Deploy do auth-gateway no Render — Grupo 5

Decisão e limitações: `docs/decisions/adr-001-plataforma-render.md`. Configuração versionada: `render.yaml` (raiz do repositório).

## 1. Preparar as contas de login (no computador, uma vez)

```powershell
cd services\auth-gateway
node scripts\gerar-usuarios.js
```

Gera em `services\auth-gateway\credenciais-local\` (ignorada pelo Git):

- `auth-users.json` → valor da variável `AUTH_USERS` (só hashes scrypt);
- `credenciais-unidade1-grupoN.txt` → senhas para entregar a cada grupo por canal privado.

## 2. Criar o serviço pelo Blueprint

1. Acessar https://dashboard.render.com e entrar com a conta do GitHub (sem cartão).
2. **New → Blueprint** → conectar o repositório `ProjetoSmart4-0/Grupo5` e escolher a branch (`sprint3/gateway-auth-rbac` até o merge do PR; depois `main`).
3. O Render lê o `render.yaml` e pede os valores marcados com `sync: false`:
   - `AUTH_USERS`: colar o conteúdo de `auth-users.json`;
   - `IOT_SERVICE_URL`, `COBOT_SERVICE_URL`, `MES_SERVICE_URL`: deixar vazio por enquanto (o Gateway responde 501).
4. **Apply**. O Render gera o `JWT_SECRET`, constrói a imagem pelo `Dockerfile` e publica em `https://smart40-auth-gateway.onrender.com` (o nome pode receber um sufixo).

## 3. Validar e gerar evidências

```powershell
$URL = "https://smart40-auth-gateway.onrender.com"
curl.exe -i "$URL/health"

# Latência (acordado): 200 requisições
node scripts\medir-latencia.js --url "$URL/health" --n 200 --saida ..\..\docs\evidence\sprint3\latencia-render.md
```

Postman: importar `tests/postman/render.postman_environment.json`, colocar a senha do `admin.grupo5` (arquivo de credenciais) no campo `senha` e rodar o Runner.

Evidências em `docs/evidence/sprint3/render/`: print do deploy "Live", `/health` com cadeado HTTPS, Postman Runner e relatório de latência. Nenhum token ou senha nos prints.

## 4. Manter acordado (evita o spin-down de 15 min)

Criar um monitor gratuito (cron-job.org ou UptimeRobot) chamando `GET https://.../health` a cada 10 minutos.

## 5. Ligar os serviços dos grupos

Painel do serviço → **Environment** → preencher `IOT_SERVICE_URL`, `COBOT_SERVICE_URL`, `MES_SERVICE_URL` com a URL base de cada serviço (sem caminho) → **Save changes** (reinicia o serviço).

## 6. Compartilhar o JWT_SECRET (G1 e G2)

Painel → **Environment** → `JWT_SECRET` → revelar e copiar → enviar só ao responsável de cada grupo por mensagem privada. Nunca em grupo, print ou repositório.

## 7. Rotação dos tokens

1. Copiar o valor atual do `JWT_SECRET` para uma nova variável `JWT_SECRET_ANTERIOR`.
2. Trocar o `JWT_SECRET` por um valor novo: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
3. Rodar `node scripts\gerar-usuarios.js` de novo, atualizar `AUTH_USERS` e redistribuir as senhas.
4. Ao fim da janela de transição, apagar `JWT_SECRET_ANTERIOR`. Para revogação imediata de tudo, definir `TOKENS_VALIDOS_APOS` com a data/hora atual (ISO).
5. Avisar G1 e G2 do novo segredo e revalidar o Postman.
