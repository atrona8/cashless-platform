# Notes d'architecture : mission back-office-ecritures-01M90MS5

> État : **implémenté, approuvé (13 lots sur 13, 04/12/2026), en cours de fusion : pas encore dans `main`** (code testé dans la lane l ; revue du 04/12/2026). Sources : `plan.md`, `research.md` R-01 à R-09, `data-model.md`, `contracts/session.md`, `contracts/bff-operations.md`, et le code de la lane l (`apps/back-office`), recalé à la review du 04/12/2026. Décrit par **ADR-317** ; risques restants : **OP-N246**.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, **implémenté**) : liste fermée du relais portée de 24 à **51 opérations** (27 de plus, dont 18 écritures avec clé d'idempotence obligatoire, aucune route nouvelle au contrat ; `packages/contracts` et `apps/api` sans modification, vérifié par `git diff`) ; garde d'authentification récente (`src/server/bff/write-guard.ts`) ; routes `/auth/reauth`, `/auth/reauth/done`, `/auth/callback` ; CSP stricte à nonce (`src/middleware.ts`, `src/server/security/csp.ts`) ; écrans `approvals`, `devices`, `media`, `kyc`, `config`, `psp` et, pour le relevé, l'onglet `finance` (`statement-import.tsx`, `statement-lines.tsx`, `match-dialog.tsx`), et non un écran `statements`.
- **Base `cashless_bo`** (nouvelle, sur le serveur PostgreSQL existant ; migration `db/migrations/001_sessions.sql`, droits `db/grants.sql`) : tables `staff_session` et `pending_login` ; identifiant de session haché (SHA-256), jetons chiffrés AES-256-GCM (clés `BO_SESSION_KEYS`, rotation sans déconnexion). Séparée des bases du grand livre : aucun droit croisé.
- **Rôle `cashless_bo_app`** (nouveau) : `CONNECT` sur `cashless_bo` et SELECT, INSERT, UPDATE, DELETE sur les deux tables seulement ; migrations par un rôle propriétaire distinct (`db:migrate`).
- **Keycloak** : sans changement de composant ni de royaume ; demande `max_age=300` et `prompt=login` à la réauthentification. **Non vérifié sur un Keycloak réel** : le script `tools/keycloak/verifier-auth-time.sh` est écrit, non exécuté (R-04 reste ouvert) ; le back-office refuse de toute façon une réauthentification sans `auth_time`.
- **API centrale** et `packages/contracts` : inchangés (C-001).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Sessions en PostgreSQL, base dédiée et rôle dédié, `pg` 8.23.1 (DM `01M90QNNDJ1AVH3Q8KJVSPC990`) | lève ADR-310 : sessions partagées entre instances et durables au redémarrage ; aucune infrastructure nouvelle | Redis (écarté par ADR-78) ; mémoire ; tables dans la base de l'API (droits croisés) |
| Jetons chiffrés au repos, identifiant haché, identifiant de session en données associées | un vol de base ne donne ni jeton ni cookie utilisable | AWS KMS à chaque lecture ; `pgcrypto` (clé envoyée à la base) |
| Authentification récente contrôlée par le relais (`401 REAUTH_REQUIRED`), fenêtre de réauthentification, même `sub` exigé (DM `01M90MWYEHYSG9KRMH9JJEY2AE`) | FR-011, NFR-003 ; saisie conservée dans la page, rien de personnel stocké côté serveur | redirection pleine page avec action stockée ; contrôle par l'API (changement du contrat) |
| Durée absolue de 12 h, 20 connexions par adresse (DM `01M90PSFKBSPRA8BS3D7ZCYXT5`) | lève ADR-312 points 1 et 2 | statu quo (écart accepté) |
| CSP à nonce par requête | FR-015, demande de la revue post-fusion de la mission 14 | CSP à empreintes ; `unsafe-inline` |
| Table de configuration préremplie avec aperçu des différences (DM `01M90Q4FF3ENKWZZ2F6RVTRH48`) | contenu complet du niveau, le contrat n'expose pas de catalogue | éditeur JSON brut |

## Écarts plan / implémentation (post-review du 04/12/2026)

| Écart | Nature | Où c'est consigné |
|---|---|---|
| Cookie `__Host-bo_login` égal au `state` (clé de `take`), sans identifiant distinct | divergence acceptée avec le plan ; seuls les attributs du cookie sont testés, pas la divergence | ADR-317 point 5, OP-N246 point 4 |
| Proxy de tête obligatoire en production : démarrage refusé si `BO_TRUSTED_PROXY_HOPS` vaut 0 ou manque ; `x-real-ip` jamais cru en production | non prévu au plan ; **renforce** la sécurité (décision du porteur du 04/12/2026, règle 1) ; contrainte de déploiement : proxy ou équilibreur qui pose `X-Forwarded-For` | ADR-317 point 5, OP-N246 point 2 |
| `revoke-kyc.tsx` fondu dans `features/kyc/kyc-panel.tsx` ; révocation = demande à deux (`202`) | fichier du plan non créé | `fiche-implementation.md`, OP-N246 point 6 |
| Formulaires à plusieurs champs (identification, brouillon PSP) hors `WriteDialog` | `useWrite` et `ReauthPrompt` directs | `fiche-implementation.md` |
| Retouche de `src/lib/api/bff-client.ts` par WP09 (`ConfigViolation`, `ApiFailure.violations`, vide par défaut) | hors carte du lot, à garder à la fusion des lanes ; sert l'affichage des refus par clé | `fiche-implementation.md` |
| Écrans de relevé dans l'onglet `finance`, menu Configuration à une seule opération | choix d'implémentation (WP11, WP12) | `note-equipes.md` §1 |

Écarts de sécurité : aucun affaiblissement codé. ADR-310 et ADR-312 points 1 et 2 levés (effectif à la fusion de la mission), point 3 (`id_token_hint`, ADR-311) reste nommé jusqu'au choix du serveur d'identité de production. Risques restants nommés par **ADR-317** et **OP-N246** : **les points 1 (clé `BO_SESSION_KEYS` dans la configuration du processus), 2 (adresse du client dépendante du proxy) et 3 (plafond global de 10 000 connexions en cours) bloquent la production** (décision du porteur du 04/12/2026) ; les points 4 à 7 ne la bloquent pas, dont la dette sans test sur `readJsonBody` (corps lu avant d'être mesuré sans `Content-Length`) et la fenêtre de réauthentification ouverte par `window.open`.

Preuves et lacunes : la CSP en navigateur (Chrome, `next start` en production) et la page `reauth/done` avec nonce sont prouvées par l'agent (`note-equipes.md` §4). **Non exécutés** : le parcours Playwright `ecritures.spec.ts` (donc NFR-002 de bout en bout, NFR-005, NFR-006 par redémarrage) et le script Keycloak. Défaut connu non corrigé : `src/middleware.ts` redirige `/_next/webpack-hmr` (sans effet en production).

Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`) : `apps/back-office/src/server/session/**`, `src/server/auth/**`, `src/middleware.ts`, `src/server/security/csp.ts`, `src/app/api/bff/**`, `src/app/auth/**`, `apps/back-office/db/**`, `features/psp/create-psp-dialog.tsx` (`secret_ref`), `features/kyc/**`, `e2e/demo/ecritures-support.ts`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (modifié), base de sessions `cashless_bo` (nouveau magasin, hors grand livre), table « Décisions notables » ; `docs/08-pile-logicielle.md` section 2 (`pg` 8.23.1 et `@types/pg` 8.23.1).

## Nécessaire pour cette mission ? Oui : nouvelle base et nouveau rôle, nouvelle dépendance, resserrement de la sécurité des sessions, contrainte de déploiement (proxy de tête) ; confirmé par le code ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Complet ? Oui, avec réserves : écarts au plan consignés ci-dessus ; preuves de bout en bout (Playwright, Keycloak) non exécutées ; fichiers à faire relire par une personne listés (aucune relecture indépendante à ce jour) ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Validé par : le porteur pour les décisions du plan (04/12/2026, synthèse technique confirmée) ; documents en attente de confirmation du porteur.
