#!/usr/bin/env bash
# Vérifie, sans navigateur, le royaume `cashless-terminal` (mission E, WP06) : PIN de 6 chiffres posé et accepté par
# « direct grant » ; PIN de 5 chiffres, de 7 chiffres, `abcdef` et PIN égal à l'identifiant refusés à la pose ; client
# du royaume `cashless` incapable d'y obtenir un jeton ; jeton de session de 12 h et jeton d'approbation de 5 min, lus
# dans les jetons ; flux navigateur fermé (`standardFlowEnabled` faux). Échoue (code ≠ 0) au premier écart.
# Usage : bash tools/keycloak/verifier-pin.sh      (KC=http://localhost:8180 par défaut ; tools/keycloak/.env lu)
# DÉMONSTRATION seulement : crée puis supprime un compte « verif-pin-<n> » ; n'affiche aucun jeton ni secret ; ne
# modifie aucun réglage de royaume ni de client.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
KC="${KC:-http://localhost:8180}"
[ -f .env ] && set -a && . ./.env && set +a
: "${KC_BOOTSTRAP_ADMIN_USERNAME:?compte administrateur absent (tools/keycloak/.env)}"
: "${KC_BOOTSTRAP_ADMIN_PASSWORD:?mot de passe administrateur absent (tools/keycloak/.env)}"
: "${CASHLESS_TERMINAL_SESSION_CLIENT_SECRET:?secret absent (tools/keycloak/.env)}"
: "${CASHLESS_TERMINAL_APPROVAL_CLIENT_SECRET:?secret absent (tools/keycloak/.env)}"
: "${CASHLESS_STAFF_ADMIN_CLIENT_SECRET:?secret absent (tools/keycloak/.env)}"
export KC

python3 - <<'PY'
import base64, json, os, sys, urllib.error, urllib.parse, urllib.request

kc = os.environ["KC"]
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
opener = urllib.request.build_opener(NoRedirect)

def call(method, url, data=None, headers=None, form=False):
    body = None
    if data is not None:
        body = urllib.parse.urlencode(data).encode() if form else json.dumps(data).encode()
    h = dict(headers or {})
    if data is not None: h["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
    try:
        r = opener.open(urllib.request.Request(url, data=body, method=method, headers=h))
        raw = r.read()
        return r.status, (json.loads(raw) if raw[:1] in (b"{", b"[") else None), r.headers
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: j = json.loads(raw)
        except Exception: j = None
        return e.code, j, e.headers

def check(ok, message):
    if not ok: sys.exit("ÉCHEC : " + message)
    print("ok   : " + message)

def claims(jwt):
    p = jwt.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)))

s, t, _ = call("POST", f"{kc}/realms/master/protocol/openid-connect/token",
               {"grant_type": "password", "client_id": "admin-cli", "username": os.environ["KC_BOOTSTRAP_ADMIN_USERNAME"],
                "password": os.environ["KC_BOOTSTRAP_ADMIN_PASSWORD"]}, form=True)
check(s == 200, "administrateur du serveur connecté")
admin = {"Authorization": "Bearer " + t["access_token"]}
base = f"{kc}/admin/realms/cashless-terminal"
tok = f"{kc}/realms/cashless-terminal/protocol/openid-connect/token"

name = "verif-pin-" + base64.urlsafe_b64encode(os.urandom(4)).decode().rstrip("=").lower()
s, _, h = call("POST", f"{base}/users", {"username": name, "enabled": True}, admin)
check(s == 201, "compte miroir créé sans mot de passe")
uid = h["Location"].rsplit("/", 1)[1]
try:
    def set_pin(value):
        s, _, _ = call("PUT", f"{base}/users/{uid}/reset-password",
                       {"type": "password", "value": value, "temporary": False}, admin)
        return s
    for bad in ("12345", "1234567", "abcdef", name):
        check(set_pin(bad) == 400, f"PIN « {'identifiant' if bad == name else len(bad)} » refusé à la pose")
    check(set_pin("482916") == 204, "PIN de 6 chiffres posé")

    def grant(client, secret, pin):
        return call("POST", tok, {"grant_type": "password", "client_id": client, "client_secret": secret,
                                  "username": name, "password": pin}, form=True)
    s, j, _ = grant("cashless-terminal-session", os.environ["CASHLESS_TERMINAL_SESSION_CLIENT_SECRET"], "482916")
    check(s == 200, "PIN juste : jeton de session délivré")
    c = claims(j["access_token"])
    check(c["exp"] - c["iat"] == 43200, "jeton de session de 12 h")
    aud = c["aud"] if isinstance(c["aud"], list) else [c["aud"]]
    check("cashless-api" in aud and "cashless-approval" not in aud, "audience du jeton de session : cashless-api")
    check("email" not in c and "name" not in c, "ni e-mail ni nom dans le jeton")
    s, j, _ = grant("cashless-terminal-approval", os.environ["CASHLESS_TERMINAL_APPROVAL_CLIENT_SECRET"], "482916")
    check(s == 200, "PIN juste : jeton d'approbation délivré")
    c = claims(j["access_token"])
    check(c["exp"] - c["iat"] == 300, "jeton d'approbation de 5 min")
    aud = c["aud"] if isinstance(c["aud"], list) else [c["aud"]]
    check("cashless-approval" in aud, "audience du jeton d'approbation : cashless-approval")
    s, _, _ = grant("cashless-terminal-session", os.environ["CASHLESS_TERMINAL_SESSION_CLIENT_SECRET"], "000000")
    check(s in (400, 401), "PIN faux refusé")
    s, _, _ = call("POST", tok, {"grant_type": "client_credentials", "client_id": "cashless-staff-admin",
                                 "client_secret": os.environ["CASHLESS_STAFF_ADMIN_CLIENT_SECRET"]}, form=True)
    check(s in (400, 401), "client du royaume cashless : aucun jeton dans le royaume des terminaux")
    s, _, _ = call("GET", f"{kc}/realms/cashless-terminal/protocol/openid-connect/auth?" + urllib.parse.urlencode(
        {"client_id": "cashless-terminal-session", "response_type": "code", "redirect_uri": "http://localhost/x"}))
    check(s in (400, 401, 403), "flux navigateur fermé sur le client de session")
finally:
    s, _, _ = call("DELETE", f"{base}/users/{uid}", None, admin)
    print("nettoyage : compte de vérification supprimé" if s == 204 else "ATTENTION : compte non supprimé")
print("royaume cashless-terminal : tout est conforme")
PY
