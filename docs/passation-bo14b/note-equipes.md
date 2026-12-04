# Note aux équipes : back-office web, second lot (mission `back-office-ecritures`)

Version du 4 décembre 2026. Ce lot (WP12) rend les écrans d'écriture atteignables, décrit le parcours de démonstration
et consigne ce qui est prouvé et ce qui ne l'est pas. **Le parcours Playwright n'a pas été exécuté par l'agent** (il
exige l'API partagée et Keycloak permanents, interdits à l'agent) : tout ce qui suit est classé « prouvé » ou
« écrit, à lancer ».

## 1. Ce que le second lot ajoute

Cinq familles d'écritures par `useWrite` + `WriteDialog` (clé d'idempotence par action) : décision des demandes à deux
(WP05), terminaux (WP06), bracelets (WP07), identification des festivaliers (WP08), configuration et PSP (WP09, WP10),
relevé bancaire (WP11) ; réauthentification de moins de 5 min pour toute écriture (`401 REAUTH_REQUIRED` sans appel à
l'API) ; session de 12 h au plus ; 20 connexions en cours par adresse ; sessions en PostgreSQL chiffrées ; CSP à nonce.
Menus ajoutés : Bracelets (`listMedia`), Configuration (`listOrganizerConfigVersions`), Paiements en ligne
(`listPspConfigurations`).

**Choix du menu Configuration** : une seule opération, `listOrganizerConfigVersions`. Ses rôles (PLATFORM_ADMIN,
OPERATOR_ADMIN, ORGANIZER_ADMIN) couvrent l'union des trois niveaux ; `NavEntry` n'est donc pas étendu. Prouvé par
`test/ui/shell/nav-ecritures.test.tsx` (union des rôles et menus par rôle, FR et EN).

## 2. Variables d'environnement et refus de démarrage en production

| Variable                        | Rôle                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `BO_SESSION_STORE`              | `pg` (défaut) ou `memory` ; `memory` refusé en production                                    |
| `BO_SESSION_DATABASE_URL`       | URL `postgres://` du rôle `cashless_bo_app`, obligatoire avec `pg`                           |
| `BO_SESSION_KEYS`               | `k1:<base64 32 octets>[,k2:…]` ; la première chiffre ; clé `k0` (démo) refusée en production |
| `BO_TRUSTED_PROXY_HOPS`         | 0 à 5 ; **au moins 1 en production** (décision du porteur du 04/12/2026)                     |
| `BO_SESSION_DATABASE_OWNER_URL` | propriétaire, pour `npm run db:migrate` et le recul d'`auth_time` (local seulement)          |

Démarrage refusé en production : magasin `memory`, clé de démonstration, absence de clés ou d'URL de base, URL non
https ou hôte de test, secret du client trop court ou de démonstration, variable `BO_TEST_*`, `BO_TRUSTED_PROXY_HOPS`
à 0. Preuve : `test/server/config/**` (WP01, WP04). Le back-office se déploie derrière un proxy ou un équilibreur qui pose
`X-Forwarded-For`.

## 3. Lancer le parcours

1. Keycloak et API de démonstration démarrés (note du premier lot, `docs/passation-bo/note-equipes.md` §1), personnel et
   données posés par `seed-staff.ts` et `seed-backoffice-demo.ts`.
2. Base des sessions locale : `BO_SESSION_DATABASE_OWNER_URL=postgres://postgres@127.0.0.1:5433/cashless_bo npm run
db:create` puis `npm run db:migrate` (dans `apps/back-office`).
3. Back-office lancé avec `BO_SESSION_STORE=pg`, `BO_SESSION_DATABASE_URL`, `BO_SESSION_KEYS` (`openssl rand -base64 32`).
4. Mots de passe : `BO_E2E_PASSWORD_ORGA_DEMO`, `_PRESTA_DEMO`, `_SUPERVISEUR_DEMO` ; recul d'`auth_time` :
   `BO_SESSION_DATABASE_OWNER_URL` ; captures et mesures hors du dépôt : `BO_E2E_CAPTURES`.
5. `npx playwright test e2e/demo/ecritures.spec.ts` (`BO_E2E_CHANNEL=chrome` si besoin), **une seule fois**.

Comptes et identifiants de démonstration : `tools/export/files/DONNEES-DEMO.md` (prestataire A, événement A, portefeuille
d'Awa Diop) et `tools/keycloak/README.md` (comptes `orga.demo`, `presta.demo`, `superviseur.demo`). Les données se
régénèrent **par l'API** (scripts de `tools/demo-data/`), jamais par `INSERT`. Le CSV de démonstration
(`e2e/demo/files/releve-demo.csv`) ne contient aucune donnée réelle.

Le parcours (7 tests, en série) : 1 bracelet (perdu, récupéré, liste noire, demande de réintégration), 2 décision (A sans
bouton, B approuve en moins de 60 s : SC-001/002), 3 terminal (suspendre, réactiver, révoquer, motif trop court refusé),
4 identification puis demande de révocation, 5 configuration (valeur hors bornes refusée en face de la clé) puis brouillon
PSP et demande d'activation, 6 relevé (import CSV, rattachement), 7 réauthentification. Chaque étape contrôle l'absence de
jeton (réponses, cookies, stockages) et de clé de traduction brute ; NFR-002 : pour une écriture de chaque famille, bouton
absent **et** refus 403 de l'API par le relais (`relayPost`). Les durées d'écriture (NFR-005, 95e centile sous 2 s, hors
réauthentification) sont écrites dans `BO_E2E_CAPTURES/passage<N>-ecritures-mesures.json` ; l'assertion de fin échoue si le
95e centile dépasse 2 s.

**Réauthentification après 5 min (méthode retenue : a)** : la constante `REAUTH_MAX_AGE_SECONDS = 300` n'est pas
réglable. Le test recule de 6 min `staff_session.auth_time` (ou `created_at` de 12 h 01 pour le plafond de session) de la
ligne repérée par le SHA-256 du cookie `__Host-bo_sid`, dans la base **locale** (`backdateSession`, refus si
`BO_ENV=production`, si l'hôte n'est pas local ou si la base n'est pas `cashless_bo` / `cashless_bo_test_<lane>`). Il
attend ensuite : un 401 puis un seul 200 sur la même opération, la **même** clé d'idempotence, la fenêtre `prompt=login`,
`sub` différent : session supprimée en base, plus de 12 h : session supprimée.

## 4. Ce qui est prouvé, et ce qui ne l'est pas

Prouvé par l'agent (04/12/2026) :

- Menus par rôle, FR et EN : `npx jest test/ui/shell --selectProjects ui` (mutation : remplacer l'opération d'une entrée
  fait échouer 3 tests).
- Garde et recul d'`auth_time` sur une base locale jetable (`cashless_bo_test_l`) : `test/ui/shell/ecritures-support.test.ts`
  (la ligne du cookie seule est reculée de 6 min ; refus en production, base distante, base du grand livre ; mutation sur
  le refus de production).
- **CSP en navigateur** (Chrome, serveur `next start` en `BO_ENV=production`, base de test locale) : page rendue et
  hydratée, aucune erreur de politique en console, tous les scripts portent le nonce ; la seule erreur en console est un 404
  de `favicon.ico`. Aucune redirection de langue sur `/_next/static`, `/_next/data` et `/_next/image`.
- **`/auth/reauth/done` avec le nonce** : la page émet son script (production, nonce de l'en-tête `x-nonce`), le
  `postMessage` `bo-reauth-done` est reçu par la page d'origine, même origine.

Écrit, **à lancer** (non exécuté : API partagée et Keycloak permanents) : le parcours `ecritures.spec.ts` (compilé et
listé : `npx playwright test e2e/demo/ecritures.spec.ts --list`), donc SC-001 à SC-004, NFR-002 en bout en bout, NFR-005
et NFR-006 (redémarrage non joué) ne sont pas encore mesurés. Les sélecteurs ont été écrits d'après le code des écrans :
un échec au premier lancement est probable sur des détails (libellés, ordre des lignes) et se corrige dans le seul
fichier du parcours.

**Vérification de Keycloak (`auth_time` avec `max_age`)** : `tools/keycloak/verifier-auth-time.sh` (nouveau) ouvre une
autorisation `prompt=login&max_age=300`, échoue si `auth_time` manque ou dépasse 300 s, puis vérifie que `max_age=0`
impose une nouvelle connexion ; il ne modifie aucun réglage et n'affiche aucun jeton. **Non exécuté** (Keycloak
permanent). Le royaume importé ne redéfinit pas les portées : Keycloak 26.8.2 applique ses portées par défaut, dont celle
qui ajoute `auth_time`. `realm-cashless.json` n'a donc pas été modifié. Le back-office refuse de toute façon une
réauthentification sans `auth_time`.

## 5. Défauts constatés (non corrigés ici)

1. **WP03, `src/middleware.ts`** : `/_next/webpack-hmr` (sans extension) est redirigé `307` vers
   `/fr/_next/webpack-hmr` (constaté sur le serveur de production, même code en développement). Effet : le rechargement à
   chaud du serveur de développement échoue ; aucun effet en production. Correction : ajouter `_next` au motif
   `NO_REDIRECT` (ou au `matcher`). À faire par le propriétaire de WP03.
2. **WP11, `statement-lines.tsx`** : la requête des lignes partait avant le contrôle du droit. **Corrigé ici** (retouche
   hors carte demandée par la fiche) : le composant interne n'est monté qu'avec `listStatementLines` ; test
   `test/ui/shell/statement-lines-droit.test.tsx` (mutation vérifiée : sans la correction, la requête part pour
   SUPERVISOR).
3. Limites connues des lots : révocation d'identification, identifiant non listé par l'API (WP08, demande à deux `202`) ;
   hypothèses de statut des bracelets (WP07, la politique « perdu puis retrouvé » dépend du réglage de l'événement, le
   statut rendu par le serveur fait foi) ; manques communs repris à la fin par l'orchestrateur (`errors.CONFLICT_STATE`).

## 6. Fichiers à faire relire par une personne

L'agent qui a écrit le code ne vaut pas relecture indépendante (règle 4) : cryptographie des jetons de session
(`src/server/session/crypto.ts`, `pg-store.ts`, `pool.ts`, `config.ts`), droits de la base `cashless_bo`
(`db/grants.sql`), garde de réauthentification (`src/server/bff/write-guard.ts`, `src/server/auth/reauth.ts`,
`src/app/auth/callback/**`, `src/app/auth/reauth/**`), `src/middleware.ts` et `src/server/security/csp.ts`,
`features/psp/create-psp-dialog.tsx` (`secret_ref`), `features/kyc/**`, et le script `e2e/demo/ecritures-support.ts`
(recul d'`auth_time`, local seulement).

## 7. Écarts de sécurité

Aucun écart qui affaiblit la sécurité n'a été codé par ce lot. Le recul d'`auth_time` ne passe que par la base locale de
test ; le code livré ne contient aucun réglage de la fenêtre de 5 min ni interrupteur de production.
