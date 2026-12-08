# Resultado automatico da auditoria de segredos

- Data e hora: 30/11/2026 17:22
- Raiz: `Grupo5-main`
- Repositorio Git: NAO (pasta extraida de ZIP: historico nao verificado)

## 1. Arvore atual

Nenhum segredo encontrado nos arquivos de texto.

## 2. Exports do Postman

- `tests/postman/cloudrun.postman_environment.json`
- `tests/postman/docker.postman_environment.json`
- `tests/postman/local.postman_environment.json`
- `tests/postman/smart40-grupo5.postman_collection.json`

## 3. Imagens e PDFs (revisao manual obrigatoria)

Ferramentas de texto nao leem imagens. Abrir cada arquivo e confirmar que nao aparece token, senha ou chave.

- [ ] `docs/evidence/sprint2/testes-seguranca-gateway.png`

## 4. Historico do Git

NAO VERIFICADO: execute novamente dentro do repositorio clonado (git clone).

## 5. Protecao pelo .gitignore

NAO VERIFICADO (sem repositorio Git).

## Resultado: PASS WITH LIMITATION

Limitacao: historico do Git nao analisado.
Limitacao: imagens precisam de revisao manual (marcar os itens da secao 3).

Se um segredo real aparecer no historico: revogue/troque o segredo (rotacao). Apagar o arquivo nao remove o vazamento.
