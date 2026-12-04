# Notes d'architecture : mission back-office-ecritures-01M90MS5

> État : **plan finalisé le 04/12/2026 (`0eda0082`, `3aece676`), non implémenté**. Sources : `plan.md`, `research.md` R-01 à R-09, `data-model.md`, `contracts/session.md`, `contracts/bff-operations.md`.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié) : liste fermée du relais portée de 24 à **51 opérations** (27 de plus, dont 18 écritures avec clé d'idempotence obligatoire, aucune route nouvelle au contrat) ; garde d'authentification récente (`write-guard.ts`) ; routes `/auth/reauth`, `/auth/callback` ; CSP stricte à nonce (`middleware.ts`) ; écrans `approvals`, `devices`, `media`, `kyc`, `config`, `psp`, `statements`.
- **Base `cashless_bo`** (nouvelle, sur le serveur PostgreSQL existant) : tables `staff_session` et `pending_login` ; identifiant de session haché (SHA-256), jetons chiffrés AES-256-GCM (clés `BO_SESSION_KEYS`, rotation sans déconnexion). Séparée des bases du grand livre : aucun droit croisé.
- **Rôle `cashless_bo_app`** (nouveau) : `CONNECT` sur `cashless_bo` et SELECT, INSERT, UPDATE, DELETE sur les deux tables seulement ; migrations par un rôle propriétaire distinct (`db:migrate`).
- **Keycloak** : sans changement de composant ; demande `max_age=300` et `prompt=login` à la réauthentification (à vérifier sur le royaume de démonstration, R-04).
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

Écarts de sécurité : aucun affaiblissement prévu ; ADR-310 et ADR-312 points 1 et 2 levés, point 3 (`id_token_hint`, ADR-311) reste nommé jusqu'au choix du serveur d'identité de production ; ADR-317 à écrire au dernier lot (hors périmètre de ce passage).

Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`) : `apps/back-office/src/server/session/**`, `src/server/auth/**`, `src/middleware.ts`, `src/app/api/bff/**`, `apps/back-office/db/**`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (modifié), base de sessions `cashless_bo` (nouveau magasin, hors grand livre), table « Décisions notables » ; `docs/08-pile-logicielle.md` section 2 (`pg` 8.23.1 et `@types/pg` 8.23.1).

## Nécessaire pour cette mission ? Oui : nouvelle base et nouveau rôle, nouvelle dépendance, resserrement de la sécurité des sessions ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan ; à recaler sur le code à la review ; proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : le porteur pour les décisions du plan (04/12/2026, synthèse technique confirmée) ; documents en attente de confirmation du porteur.
