#!/usr/bin/env bash
# Vérifie le thème de connexion `cashless` (mission 14c, WP10) sur une instance JETABLE de Keycloak.
# Usage : bash tools/keycloak/verifier-theme.sh        (Docker doit être démarré)
# Lance le conteneur `kc-theme-14c` sur 127.0.0.1:8181 (royaume et thème montés en lecture seule), contrôle la page
# de connexion, puis supprime TOUJOURS ce conteneur, et lui seul. Ne vise jamais `cashless-keycloak` ni le port 8180.
# Contrôles : (a) #username, #password, #kc-login ; (b) href/src relatifs ou en http://localhost:8181 ;
# (c) cashless.css référencée ; (d) le thème n'ajoute aucun <script> par rapport au parent keycloak.v2.
# Valeurs de démonstration publiques seulement (.env, sinon .env.example). Échoue (code != 0) au premier écart.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

NAME="kc-theme-14c"
PORT=8181
BASE="http://localhost:${PORT}"
IMAGE="quay.io/keycloak/keycloak:26.8.2"
ENV_FILE=".env"; [ -f "$ENV_FILE" ] || ENV_FILE=".env.example"
set -a; . "./$ENV_FILE"; set +a
WORK="$(mktemp -d)"

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true   # uniquement le conteneur jetable
  rm -rf "$WORK"
}
trap cleanup EXIT

if docker ps -a --format '{{.Names}}' | grep -qx "$NAME"; then
  echo "Un conteneur $NAME existe déjà : suppression (c'est le jetable de ce script)." >&2
  docker rm -f "$NAME" >/dev/null
fi

docker run -d --name "$NAME" -p "127.0.0.1:${PORT}:${PORT}" \
  -e KC_BOOTSTRAP_ADMIN_USERNAME="$KC_BOOTSTRAP_ADMIN_USERNAME" \
  -e KC_BOOTSTRAP_ADMIN_PASSWORD="$KC_BOOTSTRAP_ADMIN_PASSWORD" \
  -e KC_HOSTNAME="$BASE" \
  -e CASHLESS_BO_CLIENT_SECRET="$CASHLESS_BO_CLIENT_SECRET" \
  -e CASHLESS_DEMO_PASSWORD="$CASHLESS_DEMO_PASSWORD" \
  -v "$PWD/realm-cashless.json:/opt/keycloak/data/import/realm-cashless.json:ro" \
  -v "$PWD/themes/cashless:/opt/keycloak/themes/cashless:ro" \
  "$IMAGE" start-dev --import-realm --http-port="$PORT" >/dev/null

echo "Attente du royaume cashless (180 s au plus)..."
ready=0
for _ in $(seq 1 90); do
  if curl -fsS -o /dev/null "$BASE/realms/cashless/.well-known/openid-configuration" 2>/dev/null; then ready=1; break; fi
  sleep 2
done
[ "$ready" = 1 ] || { echo "ECHEC : Keycloak n'est pas prêt." >&2; docker logs --tail 30 "$NAME" >&2; exit 1; }

AUTH_URL="$BASE/realms/cashless/protocol/openid-connect/auth?client_id=cashless-back-office&response_type=code&scope=openid&redirect_uri=http%3A%2F%2Flocalhost%3A3100%2Fauth%2Fcallback&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256&state=verif"
curl -fsSL -o "$WORK/cashless.html" "$AUTH_URL"

# Même page avec le thème parent, sur ce royaume jetable seulement (pour comparer les scripts).
TOKEN="$(curl -fsS -d client_id=admin-cli -d grant_type=password -d username="$KC_BOOTSTRAP_ADMIN_USERNAME" \
  --data-urlencode password="$KC_BOOTSTRAP_ADMIN_PASSWORD" \
  "$BASE/realms/master/protocol/openid-connect/token" | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["access_token"])')"
curl -fsS -X PUT -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"loginTheme":"keycloak.v2"}' "$BASE/admin/realms/cashless"
curl -fsSL -o "$WORK/parent.html" "$AUTH_URL"

python3 -I - "$WORK/cashless.html" "$WORK/parent.html" "$BASE" <<'PY'
import collections, re, sys

page = open(sys.argv[1], encoding="utf-8").read()
parent = open(sys.argv[2], encoding="utf-8").read()
base = sys.argv[3]
errors = []

# (a) champs et bouton de connexion
for ident in ("username", "password", "kc-login"):
    if not re.search(r'\bid="%s"' % re.escape(ident), page):
        errors.append("(a) id=\"%s\" absent" % ident)

# (b) toutes les ressources ont l'origine du serveur d'identité
for attr, url in re.findall(r'\b(href|src)="([^"]*)"', page):
    if url.startswith(("http://", "https://", "//")) and not url.startswith(base):
        errors.append("(b) %s externe : %s" % (attr, url))

# (c) la feuille du thème est référencée
if not re.search(r'href="[^"]*/cashless/css/cashless\.css"', page):
    errors.append("(c) cashless.css non référencée")

# (d) le thème n'ajoute aucune balise <script> par rapport au parent (même page, autre thème)
def scripts(html):
    # Keycloak sert les ressources héritées du parent sous le chemin du thème courant
    # (/login/cashless/... au lieu de /login/keycloak.v2/...) : le nom du thème est neutralisé.
    def norm(t):
        t = re.sub(r"\s+", " ", t)
        return re.sub(r"/login/(?:cashless|keycloak\.v2)/", "/login/<theme>/", t)
    return collections.Counter(norm(t) for t in re.findall(r"<script\b[^>]*>", html))
extra = scripts(page) - scripts(parent)
for tag, n in extra.items():
    errors.append("(d) <script> ajouté par le thème (x%d) : %s" % (n, tag))

# information : balises du parent absentes de la page du thème (à justifier, par exemple darkMode=false)
for tag, n in (scripts(parent) - scripts(page)).items():
    print("INFO : <script> du parent absent du thème (x%d) : %s" % (n, tag))

if errors:
    print("ECHEC :\n  " + "\n  ".join(errors))
    sys.exit(1)
print("OK : (a) champs présents, (b) ressources de l'origine %s, (c) cashless.css référencée, "
      "(d) aucun script ajouté (%d balises, parent : %d)."
      % (base, sum(scripts(page).values()), sum(scripts(parent).values())))
PY
echo "Thème vérifié ; suppression du conteneur $NAME."
