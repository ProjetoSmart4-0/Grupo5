"""
SMART 4.0 - Planta N2 - Grupo 5
Gerador de tokens JWT de teste (HS256, validade de 24 horas).

Uso:
  py generate-test-tokens.py --origem unidade1-grupo5 --perfil ADMIN
  py generate-test-tokens.py --origem unidade1-grupo5 --perfil ADMIN --expirado
  py generate-test-tokens.py --todos      (5 grupos x 4 perfis = 20 tokens)

Os tokens ficam em tokens-local/ (ignorada pelo Git). Nunca publique tokens
em prints, exports do Postman ou no repositorio.
"""

import os
import sys
import json
import uuid
import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    import jwt
except ImportError:
    print("Instale a biblioteca: py -m pip install PyJWT")
    sys.exit(1)


# Define os quatro perfis autorizados pelo RBAC.
PERFIS = ("OPERATOR", "ENGINEER", "MANAGER", "ADMIN")

# Define as cinco origens previstas na Sprint 3.
ORIGENS = tuple(f"unidade1-grupo{i}" for i in range(1, 6))

PASTA_TOKENS = Path(__file__).resolve().parent / "tokens-local"


# Carrega o segredo JWT sem armazená-lo no código.
def carregar_segredo():
    caminho_env = (
        Path(__file__).resolve().parent / "services" / "auth-gateway" / ".env"
    )

    segredo = os.environ.get("JWT_SECRET")

    if not segredo and caminho_env.exists():
        for linha in caminho_env.read_text(encoding="utf-8").splitlines():
            if linha.strip().startswith("JWT_SECRET="):
                segredo = linha.split("=", 1)[1].strip().strip('"').strip("'")
                break

    if not segredo or len(segredo) < 32:
        sys.exit("Configure um JWT_SECRET seguro.")

    return segredo


# Gera um JWT com identificação, perfil, origem, validade e identificador único.
def gerar_token(perfil, origem, segredo, expirado=False):
    agora = datetime.now(timezone.utc)

    expiracao = (
        agora - timedelta(seconds=1) if expirado else agora + timedelta(hours=24)
    )

    payload = {
        "sub": origem,
        "role": perfil,
        "origem": origem,
        "tipo": "access",
        # jti permite revogar um token específico no Gateway.
        "jti": str(uuid.uuid4()),
        "iat": agora,
        "exp": expiracao,
    }

    return jwt.encode(payload, segredo, algorithm="HS256")


def salvar(origem, perfil, token, expirado):
    PASTA_TOKENS.mkdir(exist_ok=True)
    sufixo = "-expirado" if expirado else ""
    arquivo = PASTA_TOKENS / f"{origem}-{perfil}{sufixo}.json"
    arquivo.write_text(json.dumps({"token": token}, indent=2), encoding="utf-8")
    return arquivo


def main():
    parser = argparse.ArgumentParser(description="Gerador JWT - Sprint 3")
    parser.add_argument("--origem", choices=ORIGENS)
    parser.add_argument("--perfil", choices=PERFIS)
    parser.add_argument("--expirado", action="store_true")
    parser.add_argument(
        "--todos",
        action="store_true",
        help="gera um token de 24h para cada grupo e perfil",
    )
    args = parser.parse_args()

    if not args.todos and not (args.origem and args.perfil):
        parser.error("informe --origem e --perfil, ou use --todos")

    segredo = carregar_segredo()

    combinacoes = (
        [(o, p) for o in ORIGENS for p in PERFIS]
        if args.todos
        else [(args.origem, args.perfil)]
    )

    print("SMART 4.0 - Gerador JWT - Sprint 3")
    print("Algoritmo: HS256 | Validade:", "Expirado" if args.expirado else "24 horas")

    # Exibe apenas informações não secretas.
    for origem, perfil in combinacoes:
        token = gerar_token(perfil, origem, segredo, args.expirado)
        arquivo = salvar(origem, perfil, token, args.expirado)
        print(f"  {origem:16} {perfil:9} -> tokens-local/{arquivo.name}")

    print(f"{len(combinacoes)} token(s) gerado(s) com sucesso.")


if __name__ == "__main__":
    main()
