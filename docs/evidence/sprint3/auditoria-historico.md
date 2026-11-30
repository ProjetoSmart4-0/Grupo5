# Resultado automatico da auditoria de segredos

- Data e hora: 30/11/2026 14:57
- Raiz: `grupo5`
- Repositorio Git: sim

## 1. Arvore atual

Nenhum segredo encontrado nos arquivos de texto.

## 2. Exports do Postman

- `tests/postman/cloudrun.postman_environment.json`
- `tests/postman/docker.postman_environment.json`
- `tests/postman/local.postman_environment.json`
- `tests/postman/smart40-grupo5.postman_collection.json`

## 3. Imagens e PDFs (revisao manual obrigatoria)

Ferramentas de texto nao leem imagens. Abrir cada arquivo e confirmar que nao aparece token, senha ou chave.

- [x] `docs/evidence/sprint2/testes-seguranca-gateway.png` (revisada em 30/11/2026: mostra apenas nomes e resultados dos testes; nenhum token, senha ou chave)

## 4. Historico do Git

Commits analisados: 7

Nenhum segredo encontrado nas linhas adicionadas do historico.

Arquivos sensiveis ja versionados: nenhum

## 5. Protecao pelo .gitignore

- `services/auth-gateway/.env`: ignorado
- `tokens-local/x.json`: ignorado
- `services/auth-gateway/credenciais-local/auth-users.json`: ignorado
- Arquivos sensiveis rastreados agora: nenhum

## Resultado: PASS

A limitacao automatica (imagem) foi resolvida pela revisao manual acima.


Se um segredo real aparecer no historico: revogue/troque o segredo (rotacao). Apagar o arquivo nao remove o vazamento.

Observacao: a primeira versao do script apontou `JWT_SECRET` com valor no commit 2399130 (`services/auth-gateway/.env.example`). Verificado: era o texto de exemplo `SUBSTITUA_...` (placeholder), presente ate o commit f51b75d, e nao uma chave real. O script passou a reconhecer esse formato.
