#!/usr/bin/env bash
# Vérifie, sans navigateur, que Keycloak renvoie `auth_time` (jeton d'identité, lu par le relais du back-office, ET
# jeton d'accès, lu par la garde `RecentAuthGuard` de l'API depuis la 14f) pour une autorisation
# `prompt=login&max_age=300` et que `max_age` est respecté. Échoue (code ≠ 0) si `auth_time` manque, s'il est
# plus ancien que 300 s, ou si une seconde autorisation `max_age=0` n'impose pas une nouvelle connexion.
# Usage : bash tools/keycloak/verifier-auth-time.sh [identifiant]   (défaut : orga.demo)
#   Mot de passe : CASHLESS_DEMO_PASSWORD (ou tools/keycloak/.env) ; secret du client : CASHLESS_BO_CLIENT_SECRET.
# DÉMONSTRATION seulement. Ne modifie AUCUN réglage de Keycloak (ni client, ni royaume) : il se connecte comme
# le fait le back-office (code d'autorisation + PKCE, client `cashless-back-office`) et n'affiche aucun jeton.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
USER_NAME="${1:-orga.demo}"
KC="${KC:-http://localhost:8180}"
REDIRECT="http://localhost:3100/auth/callback"
[ -f .env ] && set -a && . ./.env && set +a
: "${CASHLESS_DEMO_PASSWORD:?mot de passe de démo absent (tools/keycloak/.env)}"
: "${CASHLESS_BO_CLIENT_SECRET:?secret du client absent (tools/keycloak/.env)}"
JAR="$(mktemp)"; trap 'rm -f "$JAR"' EXIT

python3 - "$KC" "$REDIRECT" "$USER_NAME" "$JAR" <<'PY'
import base64, hashlib, http.cookiejar, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

kc, redirect, user, _jar = sys.argv[1:5]
secret = os.environ["CASHLESS_BO_CLIENT_SECRET"]
password = os.environ["CASHLESS_DEMO_PASSWORD"]
base = f"{kc}/realms/cashless/protocol/openid-connect"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(NoRedirect, urllib.request.HTTPCookieProcessor(jar))

def b64(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def authorize(max_age, login):
    """Autorisation PKCE ; renvoie (corps du formulaire de connexion | None, code | None, vérificateur)."""
    verifier = b64(os.urandom(32))
    q = {
        "client_id": "cashless-back-office", "response_type": "code", "scope": "openid",
        "redirect_uri": redirect, "state": b64(os.urandom(8)), "nonce": b64(os.urandom(8)),
        "code_challenge": b64(hashlib.sha256(verifier.encode()).digest()), "code_challenge_method": "S256",
        "max_age": str(max_age),
    }
    if login: q["prompt"] = "login"
    try:
        r = opener.open(f"{base}/auth?{urllib.parse.urlencode(q)}")
        return r.read().decode(), None, verifier
    except urllib.error.HTTPError as e:
        loc = e.headers.get("Location", "")
        code = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("code", [None])[0]
        return None, code, verifier

def login_form(html):
    m = re.search(r'<form[^>]*id="kc-form-login"[^>]*action="([^"]+)"', html) or re.search(r'action="([^"]+)"[^>]*id="kc-form-login"', html)
    if not m: sys.exit("formulaire de connexion Keycloak introuvable")
    action = m.group(1).replace("&amp;", "&")
    data = urllib.parse.urlencode({"username": user, "password": password, "credentialId": ""}).encode()
    # Keycloak 26 pose ses cookies de session en `Secure` ; ce Keycloak de démo est en http local, où un client
    # Python ne les renverrait pas (400 à l'envoi du formulaire). Démo localhost seulement.
    for c in jar: c.secure = False
    try:
        opener.open(urllib.request.Request(action, data=data))
        sys.exit("connexion non redirigée : identifiants refusés ?")
    except urllib.error.HTTPError as e:
        loc = e.headers.get("Location", "")
    return urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("code", [None])[0]

def token_claims(code, verifier):
    """Revendications (jeton d'identité, jeton d'accès)."""
    body = urllib.parse.urlencode({
        "grant_type": "authorization_code", "code": code, "redirect_uri": redirect,
        "client_id": "cashless-back-office", "client_secret": secret, "code_verifier": verifier,
    }).encode()
    tok = json.load(urllib.request.build_opener().open(urllib.request.Request(f"{base}/token", data=body)))
    def claims(jwt):
        payload = jwt.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    return claims(tok["id_token"]), claims(tok["access_token"])

# 1. Connexion forcée (prompt=login, max_age=300) : auth_time présent et récent.
html, code, verifier = authorize(300, True)
if html is not None: code = login_form(html)
if not code: sys.exit("aucun code d'autorisation reçu")
claims, access = token_claims(code, verifier)
if "auth_time" not in claims: sys.exit("ECHEC : auth_time absent du jeton d'identité")
# L'API (RecentAuthGuard, 14f) ne voit que le jeton d'accès : sans auth_time, elle refuserait en boucle.
if access.get("auth_time") != claims["auth_time"]:
    sys.exit("ECHEC : auth_time absent du jeton d'accès ou différent de celui du jeton d'identité")
age = time.time() - claims["auth_time"]
if not (-5 <= age <= 300): sys.exit(f"ECHEC : auth_time hors de la fenêtre de 300 s (âge {age:.0f} s)")
print(f"OK : auth_time présent (jetons d'identité et d'accès), âge {age:.0f} s (<= 300 s)")

# 2. max_age=0 sans prompt : Keycloak doit redemander la connexion (formulaire), pas réutiliser la session.
html2, code2, _ = authorize(0, False)
if html2 is None or "kc-form-login" not in html2:
    sys.exit("ECHEC : max_age=0 n'a pas imposé une nouvelle connexion")
print("OK : max_age=0 impose une nouvelle connexion")
PY
