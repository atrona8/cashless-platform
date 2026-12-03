#!/usr/bin/env bash
# Vérifie sans navigateur qu'une personne de démo obtient un jeton que l'API accepte.
# Usage : bash tools/keycloak/verifier-jeton.sh <identifiant> [--altere]
#   API=http://localhost:3999 (défaut) ; --altere : change un caractère de la signature (attendu : 401).
# DÉMONSTRATION seulement. Le client temporaire `cashless-verif` (flux direct) n'existe que le temps du script :
# il est créé puis supprimé (trap), jamais présent dans le royaume importé.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
USER_NAME="${1:?identifiant manquant (ex. orga.demo)}"
ALTERE="${2:-}"
API="${API:-http://localhost:3999}"
KC=http://localhost:8180
CONTAINER=cashless-keycloak
KCADM=(docker exec "$CONTAINER" /opt/keycloak/bin/kcadm.sh)
[ -f .env ] && set -a && . ./.env && set +a
: "${CASHLESS_DEMO_PASSWORD:?mot de passe de démo absent (tools/keycloak/.env)}"

CLIENT_ID=""
nettoyer() {
  # Supprime le client temporaire même en cas d'échec.
  if [ -n "$CLIENT_ID" ]; then
    "${KCADM[@]}" delete "clients/$CLIENT_ID" -r cashless >/dev/null 2>&1 || echo "ATTENTION : client cashless-verif non supprimé" >&2
  fi
}
trap nettoyer EXIT

"${KCADM[@]}" config credentials --server "$KC" --realm master \
  --user "${KC_BOOTSTRAP_ADMIN_USERNAME:-admin}" --password "${KC_BOOTSTRAP_ADMIN_PASSWORD:?mot de passe admin absent}" >/dev/null
# Un client laissé par un essai interrompu est retiré d'abord.
for old in $("${KCADM[@]}" get clients -r cashless -q clientId=cashless-verif --fields id --format csv --noquotes); do
  "${KCADM[@]}" delete "clients/$old" -r cashless >/dev/null
done
CLIENT_ID="$("${KCADM[@]}" create clients -r cashless -i \
  -s clientId=cashless-verif -s enabled=true -s publicClient=true \
  -s directAccessGrantsEnabled=true -s standardFlowEnabled=false)"
"${KCADM[@]}" create "clients/$CLIENT_ID/protocol-mappers/models" -r cashless \
  -s name=audience-cashless-api -s protocol=openid-connect -s protocolMapper=oidc-audience-mapper \
  -s 'config."included.custom.audience"=cashless-api' -s 'config."access.token.claim"=true' >/dev/null

TOKEN="$(curl -s -X POST "$KC/realms/cashless/protocol/openid-connect/token" \
  -d grant_type=password -d client_id=cashless-verif \
  --data-urlencode "username=$USER_NAME" --data-urlencode "password=$CASHLESS_DEMO_PASSWORD" \
  | python3 -c 'import sys,json; print(json.load(sys.stdin).get("access_token",""))')"
[ -n "$TOKEN" ] || { echo "Aucun jeton obtenu pour $USER_NAME" >&2; exit 1; }

if [ "$ALTERE" = "--altere" ]; then
  # Change le premier caractère de la signature : jeton invalide.
  TOKEN="$(python3 - "$TOKEN" <<'PY'
import sys
h, p, s = sys.argv[1].split('.')
print('.'.join([h, p, ('A' if s[0] != 'A' else 'B') + s[1:]]))
PY
)"
fi

REPONSE="$(mktemp)"
CODE="$(curl -s -o "$REPONSE" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$API/v1/staff/me")"
echo "HTTP $CODE"
python3 - "$REPONSE" <<'PY'
import sys, json
raw = open(sys.argv[1]).read()
try:
    d = json.loads(raw)
except ValueError:
    print(raw[:200]); sys.exit(0)
if 'display_name' in d:
    print('display_name :', d['display_name'])
    print('rôles        :', [a.get('role') for a in d.get('assignments', [])] or 'aucun')
else:
    print(raw[:200])
PY
rm -f "$REPONSE"
