# Quickstart — Back-office web, premier lot

Poste local (macOS), depuis la racine du dépôt. Commandes Spec Kitty sous `LC_ALL=C`.

## 1. Keycloak

```bash
docker compose -f tools/keycloak/docker-compose.yml up -d   # Keycloak 26 sur http://localhost:8180
# royaume « cashless » importé ; personnes de démo : voir tools/keycloak/README.md
```

L'émetteur est `http://localhost:8180/realms/cashless` ; il doit être le même pour le navigateur, le back-office et
l'API (`KC_HOSTNAME`).

## 2. API partagée reliée à Keycloak

Dans les réglages de démarrage de `exports/cashless-api` (ne jamais arrêter l'API partagée par `pkill`) :

```
OIDC_ISSUER=http://localhost:8180/realms/cashless
OIDC_AUDIENCE=cashless-api
OIDC_JWKS_URI=http://localhost:8180/realms/cashless/protocol/openid-connect/certs
```

Puis lier les personnes de démo à l'API :

```bash
npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts   # app_user + role_assignment aux sujets fixes du royaume
```

## 3. Back-office

```bash
cp apps/back-office/.env.example apps/back-office/.env.local   # BO_OIDC_*, BO_API_BASE_URL, BO_SESSION_*
npm install
npm run dev -w @cashless/back-office    # http://localhost:3100
```

## 4. Vérifications

```bash
npm test -w @cashless/back-office          # écrans, relais, session, i18n, garde de production
npm run e2e -w @cashless/back-office       # parcours de démo (Playwright) contre Keycloak et l'API réels
```

## 5. Parcours de démonstration (04/12/2026)

Navigateur : **Chrome** (ou Firefox). Safari refuse un cookie `Secure` sur `http://localhost` (analyse C3).

1. Personne organisatrice (FR) : connexion → événements → détail `LIVE` → ventes (page suivante, détail) → anomalies
   (classer une anomalie classable) → finances (relevé organisateur, soldes restants, caisses, export comptable).
2. Personne du prestataire (EN) : connexion → terminaux (badge NFC) → modèles → recherche (bracelet, numéro) →
   demandes en attente → relevé prestataire.
3. Personne sans rôle : écran « aucun accès ». Déconnexion : retour à la page de connexion Keycloak.
