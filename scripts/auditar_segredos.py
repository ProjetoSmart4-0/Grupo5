"""
SMART 4.0 - Planta N2 - Grupo 5
Auditoria de segredos: arvore atual + historico do Git.

Procura tokens JWT, JWT_SECRET com valor, strings de conexao (Neon/Postgres),
variaveis VITE_ com valores sensiveis, chaves privadas e chaves do Google, e
verifica exports do Postman e screenshots (lista para revisao manual).
Os valores encontrados sao MASCARADOS no relatorio.

Uso (na raiz do repositorio CLONADO):
  py scripts/auditar_segredos.py
  py scripts/auditar_segredos.py --saida docs/evidence/sprint3/git-secrets-audit-resultado.md

Codigo de saida: 0 = nenhum achado, 1 = achados para revisar.
"""

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

IGNORAR_PASTAS = {".git", "node_modules", "__pycache__", ".venv", ".pytest_cache"}
PASTAS_LOCAIS = {"tokens-local", "credenciais-local"}  # devem existir so localmente
IMAGENS = {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp", ".pdf"}

PADROES = {
    "Token JWT": re.compile(r"eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{10,}"),
    "JWT_SECRET com valor": re.compile(r"JWT_SECRET(?:_ANTERIOR)?\s*[=:]\s*['\"]?([A-Za-z0-9+/_\-]{16,})"),
    "String de conexao Postgres/Neon": re.compile(r"postgres(?:ql)?://[^:\s'\"]+:[^@\s'\"]+@[^\s'\"]+"),
    "Variavel VITE_ sensivel": re.compile(
        r"VITE_[A-Z0-9_]*(?:SECRET|TOKEN|KEY|SENHA|PASSWORD|DATABASE|DB_URL)[A-Z0-9_]*\s*[=:]\s*['\"]?[^\s'\"]{6,}"),
    "Chave privada": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "Chave de API Google": re.compile(r"AIza[0-9A-Za-z_\-]{35}"),
    "Service account GCP": re.compile(r"\"private_key_id\"\s*:\s*\"[0-9a-f]{20,}\""),
    "Senha em texto": re.compile(
        r"(?i)(?:TEST_LOGIN_PASSWORD\s*=\s*[^\s'\"]{8,}|(?:senha|password)\"?\s*[=:]\s*['\"][^'\"\s]{8,}['\"])"),
}

# Valores que sao apenas exemplos/placeholders e nao segredos reais.
PERMITIDOS = re.compile(
    r"(?i)(COLOQUE|SUBSTITU|TROQUE|ALTERE|CHANGE_?ME|SEU_|EXEMPLO|example|placeholder|xxxxx|\$\{|process\.env|os\.environ|"
    r"senha-errada|senhaHash|segredo\b|\{\{senha\}\}|format: password)"
)


def mascarar(texto):
    texto = texto.strip()
    return texto[:12] + "…" + f"({len(texto)} caracteres)" if len(texto) > 16 else "***"


def procurar(texto):
    achados = []
    for nome, padrao in PADROES.items():
        for m in padrao.finditer(texto):
            linha_inteira = texto[texto.rfind("\n", 0, m.start()) + 1: texto.find("\n", m.end())]
            if PERMITIDOS.search(linha_inteira):
                continue
            achados.append((nome, mascarar(m.group(0)), texto.count("\n", 0, m.start()) + 1))
    return achados


def git(*args):
    try:
        r = subprocess.run(["git", *args], cwd=RAIZ, capture_output=True, text=True,
                           encoding="utf-8", errors="replace")
        return r.returncode, r.stdout
    except FileNotFoundError:
        return 127, ""


def arquivos_da_arvore():
    for caminho in RAIZ.rglob("*"):
        partes = set(caminho.relative_to(RAIZ).parts)
        if caminho.is_file() and not partes & IGNORAR_PASTAS and not partes & PASTAS_LOCAIS:
            yield caminho


def auditar_arvore():
    achados, imagens, postman = [], [], []
    for arq in arquivos_da_arvore():
        rel = arq.relative_to(RAIZ).as_posix()
        if arq.name == ".env" or (arq.name.startswith(".env.") and arq.name != ".env.example"):
            continue  # tratado na verificacao do .gitignore
        if arq.suffix.lower() in IMAGENS:
            imagens.append(rel)
            continue
        if arq.name.endswith(".py") and arq.name == "auditar_segredos.py":
            continue
        try:
            texto = arq.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        if "postman" in arq.name.lower() and arq.suffix == ".json":
            postman.append(rel)
            try:
                dados = json.loads(texto)
                for v in dados.get("values", []) + dados.get("variable", []):
                    if v.get("value") and re.search(r"(?i)token|refresh|senha|secret", v.get("key", "")):
                        achados.append((rel, "Valor preenchido em export do Postman", f"chave {v['key']}", "-"))
            except json.JSONDecodeError:
                pass
        for nome, valor, linha in procurar(texto):
            achados.append((rel, nome, valor, linha))
    return achados, imagens, postman


def auditar_historico():
    codigo, _ = git("rev-parse", "--is-inside-work-tree")
    if codigo != 0:
        return None
    _, total = git("rev-list", "--all", "--count")
    _, log = git("log", "--all", "-p", "--no-color", "--format=@@COMMIT %h %ad", "--date=short")
    achados, commit = [], "?"
    for bloco in log.split("\n"):
        if bloco.startswith("@@COMMIT "):
            commit = bloco[9:]
            continue
        if bloco.startswith("+") and not bloco.startswith("+++"):
            for nome, valor, _ in procurar(bloco[1:]):
                achados.append((commit, nome, valor))
    # Arquivos sensiveis que ja foram versionados alguma vez
    _, nomes = git("log", "--all", "--name-only", "--format=")
    sensiveis = sorted({n for n in nomes.splitlines() if re.search(
        r"(^|/)\.env$|(^|/)\.env\.(?!example)|tokens-local|credenciais-local", n)})
    return {"commits": total.strip(), "achados": achados, "arquivos_sensiveis": sensiveis}


def verificar_gitignore():
    codigo, _ = git("rev-parse", "--is-inside-work-tree")
    if codigo != 0:
        return None
    resultado = {}
    for caminho in ["services/auth-gateway/.env", "tokens-local/x.json",
                    "services/auth-gateway/credenciais-local/auth-users.json"]:
        c, _ = git("check-ignore", "-q", caminho)
        resultado[caminho] = c == 0
    _, rastreados = git("ls-files")
    resultado["rastreados_sensiveis"] = [f for f in rastreados.splitlines() if re.search(
        r"(^|/)\.env$|tokens-local|credenciais-local", f)]
    return resultado


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--saida")
    args = parser.parse_args()

    arvore, imagens, postman = auditar_arvore()
    historico = auditar_historico()
    ignore = verificar_gitignore()

    linhas = [
        "# Resultado automatico da auditoria de segredos",
        "",
        f"- Data e hora: {datetime.now().strftime('%d/%m/%Y %H:%M')}",
        f"- Raiz: `{RAIZ.name}`",
        f"- Repositorio Git: {'sim' if historico is not None else 'NAO (pasta extraida de ZIP: historico nao verificado)'}",
        "",
        "## 1. Arvore atual",
        "",
    ]
    if arvore:
        linhas += ["| Arquivo | Tipo | Valor (mascarado) | Linha |", "|---|---|---|---|"]
        linhas += [f"| `{a}` | {t} | `{v}` | {l} |" for a, t, v, l in arvore]
    else:
        linhas.append("Nenhum segredo encontrado nos arquivos de texto.")

    linhas += ["", "## 2. Exports do Postman", ""]
    linhas.append("\n".join(f"- `{p}`" for p in postman) or "Nenhum export encontrado.")
    linhas += ["", "## 3. Imagens e PDFs (revisao manual obrigatoria)", "",
               "Ferramentas de texto nao leem imagens. Abrir cada arquivo e confirmar que nao aparece token, senha ou chave.", ""]
    linhas.append("\n".join(f"- [ ] `{i}`" for i in imagens) or "Nenhuma imagem encontrada.")

    linhas += ["", "## 4. Historico do Git", ""]
    if historico is None:
        linhas.append("NAO VERIFICADO: execute novamente dentro do repositorio clonado (git clone).")
    else:
        linhas.append(f"Commits analisados: {historico['commits']}")
        linhas.append("")
        if historico["achados"]:
            linhas += ["| Commit | Tipo | Valor (mascarado) |", "|---|---|---|"]
            linhas += [f"| {c} | {t} | `{v}` |" for c, t, v in historico["achados"]]
        else:
            linhas.append("Nenhum segredo encontrado nas linhas adicionadas do historico.")
        linhas += ["", "Arquivos sensiveis ja versionados: " +
                   (", ".join(f"`{a}`" for a in historico["arquivos_sensiveis"]) or "nenhum")]

    linhas += ["", "## 5. Protecao pelo .gitignore", ""]
    if ignore is None:
        linhas.append("NAO VERIFICADO (sem repositorio Git).")
    else:
        for caminho, ok in ignore.items():
            if caminho != "rastreados_sensiveis":
                linhas.append(f"- `{caminho}`: {'ignorado' if ok else 'NAO IGNORADO'}")
        linhas.append(f"- Arquivos sensiveis rastreados agora: {ignore['rastreados_sensiveis'] or 'nenhum'}")

    total = len(arvore) + (len(historico["achados"]) + len(historico["arquivos_sensiveis"]) if historico else 0)
    if total:
        resultado = "FAIL"
    elif historico is None or imagens:
        resultado = "PASS WITH LIMITATION"
    else:
        resultado = "PASS"
    linhas += ["", f"## Resultado: {resultado}", ""]
    if historico is None:
        linhas.append("Limitacao: historico do Git nao analisado.")
    if imagens:
        linhas.append("Limitacao: imagens precisam de revisao manual (marcar os itens da secao 3).")
    linhas.append("")
    linhas.append("Se um segredo real aparecer no historico: revogue/troque o segredo (rotacao). Apagar o arquivo nao remove o vazamento.")

    relatorio = "\n".join(linhas) + "\n"
    print(relatorio)
    if args.saida:
        Path(args.saida).write_text(relatorio, encoding="utf-8")
        print(f"Relatorio salvo em {args.saida}")
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
