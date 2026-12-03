# Note aux équipes : back-office web, premier lot (mission `back-office-web`)

Version du 3 décembre 2026. Application du personnel `apps/back-office` (Next.js 15) : connexion Keycloak, menus selon les
rôles, écrans de lecture et **une seule écriture** (classer une anomalie). Le contrat (`packages/contracts/openapi.yaml`) est
inchangé et fait foi. Le back-office n'accorde aucun droit : l'API juge, les menus masqués ne sont qu'un confort.

## 1. Lancer la démonstration

Sur **Google Chrome** (Safari refuse le cookie `Secure` en `http://localhost`, OP-N232).

1. **Keycloak** : `docker compose -f tools/keycloak/docker-compose.yml up -d` (démarrage à froid d'environ 55 s). Ne jamais
   lancer `down` sur un Keycloak partagé.
2. **API reliée à Keycloak** : `OIDC_ISSUER=http://localhost:8180/realms/cashless` (voir `tools/keycloak/README.md`, « Relier
   l'API »). Santé : `GET /v1/health`.
3. **Personnel et données** : `seed-staff.ts`, puis `seed-backoffice-demo.ts` (README de Keycloak) ; une personne absente
   d'`app_user` reçoit `401 UNAUTHENTICATED`.
4. **Back-office** : copier `apps/back-office/.env.example` en `.env.local`, renseigner `BO_API_BASE_URL` (ex.
   `http://localhost:80/v1`), puis `npx next build` et `npx next start -p 3100` dans `apps/back-office`.
5. **Parcours automatique** : `BO_E2E_PASSWORD_<IDENTIFIANT>` pour chaque personne (ex. `BO_E2E_PASSWORD_ORGA_DEMO`), puis
   `npx playwright test e2e/demo` (`BO_E2E_CHANNEL=chrome` si Chromium de Playwright manque pour le système).

## 2. Identifiants de démonstration

Quatre personnes : `orga.demo`, `presta.demo`, `superviseur.demo`, `sansrole.demo`. Mots de passe et secret du client :
`tools/keycloak/README.md` (valeurs publiques de démonstration, jamais en production). Aucun mot de passe dans le code des
tests : ils se lisent de l'environnement.

## 3. Ce que le premier lot montre, et ne montre pas

Montre : événements et fiche (configuration en vigueur), ventes (« charger la suite ») et détail, anomalies (classer), recherche
(bracelet, portefeuille, client par numéro masqué), terminaux, modèles de téléphone, demandes à deux personnes, finances de
l'événement (relevé, soldes restants, caisses, versements, rapprochement, export comptable), français et anglais.

Ne montre pas : aucune autre écriture (pas de création ni de modification), pas d'approbation des demandes, pas de solde de
clôture dans le relevé (l'API ne le sert pas, OP-N234). Données de démo à compléter : OP-N233.

## 4. Opérations relayées

Le navigateur ne parle qu'au back-office ; le serveur garde les jetons et relaie une **liste fermée** d'opérations vers l'API :
`kitty-specs/back-office-web-01M8W82D/contracts/bff-operations.md`. Aucun jeton n'atteint le navigateur (vérifié par le
parcours : cookies, stockages, réponses).

## 5. Fichiers à faire relire par une personne

L'agent qui a écrit le code ne vaut pas relecture indépendante : `apps/back-office/src/server/auth/**`,
`src/server/session/**`, `src/app/api/bff/**`, `src/server/bff/**`, `src/server/api-client.ts` et
`tools/keycloak/realm-cashless.json`.

## 6. Limites d'exploitation

Sessions en mémoire d'une instance (OP-N230), Keycloak de démonstration (OP-N231), limites de la connexion (OP-N232).
