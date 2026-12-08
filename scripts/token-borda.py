#!/usr/bin/env python3
"""Pega um token de acesso no Gateway do Grupo 5 para um agente de borda.

Uso pensado para a bancada (ex.: agente do robo do G2 enviando telemetria):

    python scripts/token-borda.py --usuario engineer.grupo2
    # pede a senha sem mostrar na tela e imprime SOMENTE o token

    # Windows (PowerShell): guarda o token na variavel que o agente le
    $env:TEST_JWT_TOKEN = python scripts/token-borda.py --usuario engineer.grupo2

    # Manter um arquivo sempre com token valido (renova a cada 50 min):
    python scripts/token-borda.py --usuario engineer.grupo2 --arquivo token.txt --manter

Regras:
- O token vale 1 hora (ACCESS_TOKEN_TTL). Com --manter, o script renova pelo
  /api/auth/refresh antes de vencer, sem pedir a senha de novo.
- Nunca grave senha ou token no Git. O arquivo do --arquivo deve ficar fora do repositorio.
- Use conta de perfil ENGINEER ou ADMIN para escrita no cobot (POST /api/v1/cobot/*).
- So usa a biblioteca padrao do Python (sem pip install).
"""

from __future__ import annotations

import argparse
import getpass
import json
import os
import sys
import time
import urllib.error
import urllib.request

GATEWAY_PADRAO = "https://smart40-auth-gateway.onrender.com"
RENOVAR_A_CADA_S = 50 * 60


def chamar(url: str, corpo: dict, timeout: int = 90) -> dict:
    """POST JSON. O timeout e longo porque o Render gratis pode estar 'acordando'."""
    dados = json.dumps(corpo).encode("utf-8")
    req = urllib.request.Request(
        url, data=dados, method="POST",
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as erro:
        detalhe = erro.read().decode("utf-8", "replace")[:200]
        raise SystemExit(f"Gateway respondeu {erro.code}: {detalhe}") from None
    except urllib.error.URLError as erro:
        raise SystemExit(f"Nao foi possivel falar com o Gateway: {erro.reason}") from None


def login(base: str, usuario: str, senha: str) -> dict:
    return chamar(f"{base}/api/auth/login", {"usuario": usuario, "senha": senha})


def renovar(base: str, refresh_token: str) -> dict:
    return chamar(f"{base}/api/auth/refresh", {"refresh_token": refresh_token})


def gravar(caminho: str, token: str) -> None:
    temporario = caminho + ".tmp"
    with open(temporario, "w", encoding="utf-8") as f:
        f.write(token)
    os.replace(temporario, caminho)


def main() -> int:
    p = argparse.ArgumentParser(description="Token do Gateway G5 para agentes de borda")
    p.add_argument("--gateway", default=os.getenv("GATEWAY_URL", GATEWAY_PADRAO))
    p.add_argument("--usuario", required=True, help="ex.: engineer.grupo2")
    p.add_argument("--arquivo", help="grava o token neste arquivo em vez de imprimir")
    p.add_argument("--manter", action="store_true",
                   help="com --arquivo: renova o token a cada 50 min ate Ctrl+C")
    args = p.parse_args()

    if args.manter and not args.arquivo:
        p.error("--manter precisa de --arquivo")

    base = args.gateway.rstrip("/")
    senha = os.getenv("GATEWAY_SENHA") or getpass.getpass(f"Senha de {args.usuario}: ")
    sessao = login(base, args.usuario, senha)
    del senha

    print(f"Login ok: perfil {sessao.get('role', '?')}, token vale "
          f"{sessao.get('expires_in', 3600)} s.", file=sys.stderr)

    if not args.arquivo:
        print(sessao["access_token"])
        return 0

    gravar(args.arquivo, sessao["access_token"])
    print(f"Token gravado em {args.arquivo}.", file=sys.stderr)

    while args.manter:
        try:
            time.sleep(RENOVAR_A_CADA_S)
        except KeyboardInterrupt:
            print("Encerrado.", file=sys.stderr)
            return 0
        sessao = renovar(base, sessao["refresh_token"])
        gravar(args.arquivo, sessao["access_token"])
        print(time.strftime("%H:%M:%S"), "token renovado.", file=sys.stderr)

    return 0


if __name__ == "__main__":
    sys.exit(main())
