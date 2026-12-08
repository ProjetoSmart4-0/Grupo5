"""
SMART 4.0 - Planta N2 - Grupo 5
Suite de integracao (PyTest) do auth-gateway - Sprint 3.

Valida o bloqueio de chamadas nao autorizadas (401/403) e o fluxo
principal (login -> rota autorizada -> refresh -> logout).

Instalar:  py -m pip install pytest requests PyJWT
Executar:  py -m pytest tests/test_integration.py -v
Outro alvo: set "BASE_URL=http://localhost:8080" && py -m pytest tests -v

Sem pytest instalado tambem funciona: py tests/test_integration.py
O JWT_SECRET e a TEST_LOGIN_PASSWORD sao lidos de services/auth-gateway/.env.
"""

import os
import sys
import time
import uuid
from pathlib import Path

import jwt
import requests

RAIZ = Path(__file__).resolve().parent.parent
ARQUIVO_ENV = RAIZ / "services" / "auth-gateway" / ".env"


def ler_env(nome):
    if os.environ.get(nome):
        return os.environ[nome]
    if ARQUIVO_ENV.exists():
        for linha in ARQUIVO_ENV.read_text(encoding="utf-8").splitlines():
            if linha.strip().startswith(nome + "="):
                return linha.split("=", 1)[1].strip().strip('"').strip("'")
    return None


BASE_URL = (ler_env("BASE_URL") or "http://localhost:3000").rstrip("/")
SEGREDO = ler_env("JWT_SECRET")
SENHA = ler_env("TEST_LOGIN_PASSWORD")
TIMEOUT = 15


def token(role, origem="unidade1-grupo5", segundos=3600, algoritmo="HS256", **extras):
    agora = int(time.time())
    payload = {"sub": origem, "role": role, "origem": origem,
               "jti": str(uuid.uuid4()), "iat": agora, "exp": agora + segundos}
    payload.update(extras)
    payload = {k: v for k, v in payload.items() if v is not None}
    return jwt.encode(payload, SEGREDO, algorithm=algoritmo)


def chamar(metodo, caminho, tok=None, corpo=None):
    headers = {"Authorization": f"Bearer {tok}"} if tok else {}
    return requests.request(metodo, BASE_URL + caminho, headers=headers,
                            json=corpo, timeout=TIMEOUT)


def liberado(status):
    return status not in (401, 403)


# --------------------------------------------------------------- autenticacao

def test_health():
    assert requests.get(BASE_URL + "/health", timeout=TIMEOUT).status_code == 200


def test_sem_token_401():
    assert chamar("GET", "/api/v1/test/admin").status_code == 401


def test_token_invalido_401():
    assert chamar("GET", "/api/v1/test/admin", "token-invalido").status_code == 401


def test_token_expirado_401():
    assert chamar("GET", "/api/v1/test/admin", token("ADMIN", segundos=-10)).status_code == 401


def test_assinatura_errada_401():
    falso = jwt.encode({"sub": "unidade1-grupo5", "role": "ADMIN", "origem": "unidade1-grupo5",
                        "exp": int(time.time()) + 600}, "x" * 64, algorithm="HS256")
    assert chamar("GET", "/api/v1/test/admin", falso).status_code == 401


def test_algoritmo_hs384_401():
    assert chamar("GET", "/api/v1/test/admin", token("ADMIN", algoritmo="HS384")).status_code == 401


def test_origem_fora_da_whitelist_401():
    t = token("ADMIN", origem="grupo-externo")
    assert chamar("GET", "/api/v1/test/admin", t).status_code == 401


def test_token_sem_origem_401():
    t = jwt.encode({"sub": "unidade1-grupo5", "role": "ADMIN",
                    "exp": int(time.time()) + 600}, SEGREDO, algorithm="HS256")
    assert chamar("GET", "/api/v1/test/admin", t).status_code == 401


# --------------------------------------------------------------- RBAC por rota

PERFIS = ["OPERATOR", "ENGINEER", "MANAGER", "ADMIN"]

# (metodo, caminho, corpo, perfis liberados)
MATRIZ = [
    ("GET", "/api/v1/telemetry/status", None, {"OPERATOR", "ENGINEER", "ADMIN"}),
    ("POST", "/api/v1/telemetry/commands", {"command": "START"}, {"OPERATOR", "ADMIN"}),
    ("POST", "/api/v1/telemetry/ingest", {}, {"ADMIN"}),
    ("GET", "/api/v1/cobot/status", None, {"OPERATOR", "ENGINEER", "ADMIN"}),
    ("POST", "/api/v1/cobot/gripper/grip", {}, {"ENGINEER", "ADMIN"}),
    ("GET", "/api/v1/mes/oee", None, {"MANAGER", "ADMIN"}),
    ("POST", "/api/v1/mes/orders", {"block_type": "UNICO", "base_color": "PRETA", "boxes": []}, {"MANAGER", "ADMIN"}),
    ("PATCH", "/api/v1/mes/pieces/QR123/inspect", {"status": "INSPECTED_OK"}, {"ENGINEER", "ADMIN"}),
    ("GET", "/api/mes/oee", None, {"MANAGER", "ADMIN"}),
    ("GET", "/api/v1/test/admin", None, {"ADMIN"}),
]


CASOS_RBAC = [(m, c, b, p, p in ok) for (m, c, b, ok) in MATRIZ for p in PERFIS]


def _caso_rbac(metodo, caminho, corpo, perfil, deve_liberar):
    status = chamar(metodo, caminho, token(perfil), corpo).status_code
    if deve_liberar:
        assert liberado(status), f"{perfil} {metodo} {caminho}: obtido {status}"
    else:
        assert status == 403, f"{perfil} {metodo} {caminho}: esperado 403, obtido {status}"


try:
    import pytest

    @pytest.mark.parametrize("metodo,caminho,corpo,perfil,deve_liberar", CASOS_RBAC,
                             ids=[f"{p}-{m}-{c}" for (m, c, _, p, _) in CASOS_RBAC])
    def test_rbac_por_rota(metodo, caminho, corpo, perfil, deve_liberar):
        _caso_rbac(metodo, caminho, corpo, perfil, deve_liberar)

    pular_login = pytest.mark.skipif(not SENHA, reason="TEST_LOGIN_PASSWORD nao configurado")
except ImportError:  # execucao sem pytest
    pytest = None

    def pular_login(funcao):
        return funcao


def test_rotas_reais_sem_token_401():
    for metodo, caminho, corpo, _ in MATRIZ:
        assert chamar(metodo, caminho, None, corpo).status_code == 401, caminho


def test_sse_token_pela_url():
    r = requests.get(BASE_URL + "/api/v1/mes/events", params={"token": token("MANAGER")},
                     timeout=TIMEOUT, stream=True)
    assert liberado(r.status_code)
    r.close()
    r2 = requests.get(BASE_URL + "/api/v1/mes/oee", params={"token": token("MANAGER")}, timeout=TIMEOUT)
    assert r2.status_code == 401


def test_emergency_stop_sempre_passa():
    for perfil in PERFIS:
        r = chamar("POST", "/api/v1/telemetry/commands", token(perfil), {"command": "EMERGENCY_STOP"})
        assert liberado(r.status_code), f"{perfil}: obtido {r.status_code}"


# --------------------------------------------------------------- fluxo principal

def login(usuario, senha=None):
    return requests.post(BASE_URL + "/api/auth/login",
                         json={"usuario": usuario, "senha": senha or SENHA}, timeout=TIMEOUT)


def test_login_senha_errada_401():
    assert login("admin.grupo5", "senha-errada").status_code == 401


@pular_login
def test_fluxo_completo_login_refresh_logout():
    r = login("operator.grupo5")
    assert r.status_code == 200
    tokens = r.json()
    assert tokens["role"] == "OPERATOR"

    # Rota permitida ao OPERATOR e rota bloqueada.
    assert liberado(chamar("GET", "/api/v1/telemetry/status", tokens["access_token"]).status_code)
    assert chamar("POST", "/api/v1/cobot/gripper/grip", tokens["access_token"],
                  {}).status_code == 403

    # Refresh renova; o refresh antigo nao pode ser reutilizado.
    r2 = requests.post(BASE_URL + "/api/auth/refresh",
                       json={"refresh_token": tokens["refresh_token"]}, timeout=TIMEOUT)
    assert r2.status_code == 200
    novos = r2.json()
    r3 = requests.post(BASE_URL + "/api/auth/refresh",
                       json={"refresh_token": tokens["refresh_token"]}, timeout=TIMEOUT)
    assert r3.status_code == 401

    # Logout revoga o access token.
    r4 = chamar("POST", "/api/auth/logout", novos["access_token"],
                {"refresh_token": novos["refresh_token"]})
    assert r4.status_code == 204
    assert chamar("GET", "/api/auth/me", novos["access_token"]).status_code == 401


# --------------------------------------------------------------- execucao sem pytest

if __name__ == "__main__":
    if not SEGREDO:
        sys.exit("JWT_SECRET nao configurado.")

    testes = [(n, f) for n, f in sorted(globals().items())
              if n.startswith("test_") and callable(f) and n != "test_rbac_por_rota"]
    for caso in CASOS_RBAC:
        nome = f"test_rbac_{caso[3]}_{caso[0]}_{caso[1]}"
        testes.append((nome, lambda c=caso: _caso_rbac(*c)))

    falhas = 0
    for nome, funcao in testes:
        if funcao.__name__ == "test_fluxo_completo_login_refresh_logout" and not SENHA:
            print(f"SKIP {nome}")
            continue
        try:
            funcao()
            print(f"PASS {nome}")
        except AssertionError as erro:
            falhas += 1
            print(f"FAIL {nome}: {erro}")

    print(f"\nTotal: {len(testes)} | Falhas: {falhas}")
    sys.exit(1 if falhas else 0)
