# Validacao do auth-gateway no Docker - Sprint 3

- Data e hora: 30/11/2026 14:49:37
- Computador: LAPTOP-JBSV4I4A
- Versao do Gateway: 0.3.0
- Docker Engine: 29.9.2 | Node.js (testes): v20.17.0
- Imagem: smart40-auth-gateway | Conteiner: smart40-gateway | URL: http://localhost:8080
- Resultado geral: **PASS** (16/16 etapas)

| Etapa | Resultado | Log |
|---|---|---|
| 6.3 Docker instalado e ativo | PASS | `01-docker-version.txt` |
| 6.5 Construir a imagem | PASS | `03-docker-build.txt` |
| 6.5 Imagem listada | PASS | `04-docker-images.txt` |
| 6.5 Conteudo da imagem (/app) | PASS | `05-imagem-conteudo.txt` |
| 6.5 Imagem sem .env/credenciais | PASS | `05-imagem-conteudo.txt` |
| 6.6 Executar o conteiner | PASS | `06-docker-run.txt` |
| 6.7 Conteiner ativo (docker ps) | PASS | `07-docker-ps.txt` |
| 6.8 Rota /health | PASS | `08-health.txt` |
| 6.9 Suite Node (security.test.js) | PASS | `09-testes-seguranca.txt` |
| 6.9 Matriz RBAC por rota e papel | PASS | `10-matriz-rbac.txt` |
| Latencia p95 (/api/v1/test/admin) | PASS | `11-latencia.txt` |
| Dependencias Python (PyJWT, requests, pytest) | PASS | `12a-pip-install.txt` |
| 6.10 Gerar tokens Python | PASS | `12-tokens-python.txt` |
| 6.10 Tokens Python no Docker | PASS | `13-tokens-python-docker.txt` |
| PyTest (test_integration.py) | PASS | `14-pytest.txt` |
| 6.11 Encerrar o conteiner | PASS | `16-docker-stop.txt` |

Nenhum token, senha ou segredo foi gravado nestes arquivos.
