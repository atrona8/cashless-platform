# Research — Back-office web, premier lot

Phase 0 du plan, 02/12/2026. Format : décision, raison, alternatives.

## R-01 — Routes nécessaires : toutes servies

- **Décision** : le premier lot n'utilise que des opérations déjà servies par `apps/api` ; liste fermée dans
  `contracts/bff-operations.md`. Les finances (US8) s'appuient sur `getPartyStatement`, `getEventRemainingBalances`,
  `listCashSessions`, `getCashSession`, `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`,
  `exportAccounting`, toutes présentes dans les contrôleurs (`apps/api/src/statements`, `closing`, `cash-sessions`,
  `payouts`, `reconciliation`).
- **Raison** : C-001 (contrat inchangé, consigne du 05/11/2026).
- **Alternatives** : ajouter une route d'agrégat « tableau financier » : écartée (changement de contrat).
- `ledger_id` d'un événement : champ `Event.ledger_id` (pas de route supplémentaire).

## R-02 — Lien jeton ↔ personne

- **Décision** : l'API lit `iss` et `sub` du jeton et les cherche dans `app_user(issuer, subject)` ; les rôles du
  jeton ne sont jamais lus (`apps/api/src/identity/oidc-verifier.ts`, R-11 A3). Les personnes de démo sont donc créées
  dans Keycloak **avec des identifiants fixes** (royaume exporté) et dans `app_user` / `role_assignment` par
  `tools/demo-data/seed-staff.ts`, avec `issuer` = émetteur Keycloak.
- **Raison** : aucun changement côté API ; les rôles restent en base, gérés par l'API.
- **Alternatives** : mappeur de rôles Keycloak : inutile, l'API l'ignorerait.

## R-03 — Keycloak

- **Décision** : Keycloak 26 (image officielle `quay.io/keycloak/keycloak`, version exacte figée au lot), royaume
  `cashless` importé au démarrage ; client confidentiel `cashless-back-office` (code + PKCE S256, pas de flux
  implicite ni direct) ; mappeur d'audience `cashless-api` (`OIDC_AUDIENCE` de l'API) ; jetons d'accès de 5 min,
  session SSO de 8 h ; `KC_HOSTNAME` fixe pour que `iss` soit identique vu du navigateur, du back-office et de l'API.
- **Raison** : décision du porteur (`01M8W83JNBPVS2Z6M1265C27BT`).
- **Point d'attention** : l'API exige une JWKS en `https` en configuration de production (`config.ts`) ; la
  démonstration tourne en configuration de développement. La mise en production de Keycloak (TLS, base persistante,
  comptes) n'est pas dans ce lot : à reporter (voir R-10).

## R-04 — Session côté serveur

- **Décision** : identifiant de session aléatoire de 256 bits, cookie `__Host-bo_sid` (`HttpOnly`, `Secure`,
  `SameSite=Lax`, `Path=/`), jetons gardés dans un magasin **en mémoire** côté serveur ; durée d'inactivité 30 min,
  durée maximale alignée sur la session Keycloak ; rafraîchissement par le jeton de rafraîchissement côté serveur ;
  déconnexion : suppression locale + `end_session_endpoint` Keycloak avec `id_token_hint`.
- **Raison** : NFR-001 (aucun jeton lisible en JavaScript) ; décision `01M8W8BV58D68BYM1B1D5T8HGT`.
- **Alternatives** : cookie chiffré portant les jetons (taille > 4 Ko avec Keycloak, révocation impossible côté
  serveur) ; Redis (dépendance écartée par ADR-78).
- **Limite** : une seule instance ; un redémarrage déconnecte tout le monde. Sans effet sur la sécurité ; magasin
  partagé à choisir avant la production (point ouvert à créer, voir R-10).
- **CSRF** : `SameSite=Lax` + les écritures relayées (classement, recherche par numéro) exigent un en-tête
  `X-Requested-With` posé par le client axios et une vérification de `Origin`.

## R-05 — Relais à liste fermée

- **Décision** : `POST/GET /api/bff/{operationId}` ; seule la liste de `contracts/bff-operations.md` passe ; le reste
  rend 404. Le relais ne décide d'aucun droit : il transmet, l'API juge (NFR-002). Pas de CORS sur l'API.
- **Raison** : écart qui **renforce** la sécurité (surface réduite) ; consigné ici (règle 1 de `CLAUDE.md`).
- **Alternatives** : relais générique `/v1/*` : écarté (toute route deviendrait appelable avec la session).

## R-06 — Interface : shadcn sans Radix, i18n maison

- **Décision** : composants shadcn copiés **seulement** ceux sans Radix (bouton, carte, tableau, badge, champ,
  bannière), `cn()` écrit localement ; textes dans `src/i18n/fr.json` et `en.json`, petit fournisseur React maison,
  langue dans l'URL (`/fr`, `/en`).
- **Raison** : C-002 (aucune dépendance de plus : ni `@radix-ui/*`, `clsx`, `tailwind-merge`, `class-variance-authority`,
  ni `next-intl`).
- **Alternatives** : `next-intl` (dépendance nouvelle) ; Radix (plusieurs dépendances) : à soumettre au porteur si un
  écran du second lot l'exige.

## R-07 — Menus selon les rôles

- **Décision** : `scripts/gen-operation-roles.mjs` lit `packages/contracts/openapi.yaml` et produit
  `src/generated/operation-roles.ts` (`operationId → x-roles`) ; un test échoue si le fichier n'est plus à jour. Un menu
  s'affiche si la personne a, dans `assignments`, au moins un rôle admis par l'opération de l'écran. La portée
  (`scope_type`, `scope_id`) n'est pas filtrée côté écran : le serveur répond 404/403.
- **Raison** : C-004, FR-002 ; la note 11b demande d'utiliser `x-roles` pour masquer, jamais pour décider.

## R-08 — Aucun faux en production

- **Décision** : `src/server/config.ts` refuse de démarrer quand `BO_ENV=production` si l'émetteur OIDC ou l'URL de
  l'API sont en `http`, si l'émetteur est un hôte de test (`*.test`, `localhost`), ou si une variable de test est
  posée. Test Jest dédié. Les tests d'écrans simulent le relais (pas d'identité) ; Playwright utilise le vrai Keycloak.
- **Raison** : règle 2 de `CLAUDE.md`, C-003.

## R-09 — Chaîne d'approvisionnement (DIRECTIVE_051)

- **Décision** : versions exactes (sans `^`) dans `apps/back-office/package.json`, `package-lock.json` régénéré,
  `npm audit --omit=dev` sans vulnérabilité haute ou critique, `npm audit signatures` sur les paquets ajoutés,
  scripts d'installation relus (`playwright install` télécharge des navigateurs : poste de dev et CI seulement).
  Résultats consignés dans le lot du socle.
- **Paquets ajoutés** : `next`, `react`, `react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `@tanstack/react-query`,
  `axios`, `openid-client` ; en développement : `@testing-library/react`, `@testing-library/jest-dom`,
  `jest-environment-jsdom`, `@playwright/test`, `@types/react`, `@types/react-dom`.
- **Contre-examen adverse** : la passe « adversarial squad » est **reportée** (échéance du 04/12, mission de correction
  accélérée) ; compensée par la relecture indépendante du lot connexion/session et la relecture humaine des fichiers
  listés dans le plan. Aucun constat contesté à ce jour.

## R-10 — Dettes à consigner (pas d'affaiblissement de sécurité)

- Magasin de sessions en mémoire (une instance) : à remplacer avant la production.
- Keycloak en mode développement pour la démonstration (HTTP local, base H2) : passage en production (TLS, base,
  sauvegarde) à planifier avec l'hébergement.
- Les deux sont des limites d'exploitation, pas des écarts de sécurité ; elles iront dans `docs/POINTS_OUVERTS.md` au
  lot qui les introduit.

## R-11 — Formats

- **Décision** : montants en unités mineures du contrat ; XOF sans décimale ; soldes et paiements affichés « UV »,
  argent réel (relevés, versements, caisse) « FCFA » (ADR-275) ; dates en UTC converties par
  `Intl.DateTimeFormat` dans `Event.timezone`.
