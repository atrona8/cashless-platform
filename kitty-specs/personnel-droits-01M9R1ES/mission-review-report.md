# Rapport de revue post-fusion : `personnel-droits-01M9R1ES`

**Relecteur** : Claude (orchestrateur), avec trois relecteurs distincts (sous-agents, modèle sonnet) pour la base,
l'API d'identité et le domaine vendeurs, passerelle, back-office et contrat ; synthèse et vérifications croisées par
l'orchestrateur.
**Date** : 2026-12-15
**Mission** : `personnel-droits-01M9R1ES` (mission E, personnel et droits : « qui gère qui », connexion du personnel)
**Base** : `51cadff30` (feat avant le squash) ; **squash** `67e7c81b1` ; **dans `main`** : PR #70, `8a858bedd`
**Lots relus** : WP01 à WP14 (14 lots approuvés, 7 refusés une fois chacun, aucun arbitrage, aucune auto-approbation)
**Méthode** : lecture seule. Aucun test n'a été relancé pour cette revue : la base Docker est arrêtée. Les preuves
d'exécution sont la batterie locale complète du 15/12 (avant l'acceptation) et la CI GitHub de la PR #70, verte au
3e passage.

---

## Résultats des contrôles bloquants

Les portes 1 à 3 du gabarit concernent le dépôt de Spec Kitty lui-même ; elles sont transposées aux contrôles de ce
projet.

- **Contrat** : `node tools/contract-stability/check.mjs` donne 586 différences, 586 admises, 0 refusée. Le job
  « Stabilité du contrat » de la CI est vert, ainsi que les types TypeScript et Dart à jour et `x-roles`.
  **PASS.**
- **Architecture** : `apps/api/test/unit/architecture.spec.ts` et le lint sont verts en CI (job `ledger`).
  **PASS.**
- **Bout en bout** : il n'y a pas de dépôt e2e séparé. Les parcours `staff-login-journey`, `staff-rights-matrix`,
  `staff-secrets`, `payment-journey` et les balayages d'isolement sont verts en CI (`jest-api` 1 à 4).
  **PASS.**
- **Matrice des tickets** : `spec.md` ne cite aucun ticket GitHub, donc il n'y a pas de `issue-matrix.json`.
  **Sans objet.**

---

## Couverture des exigences (synthèse des trois relectures)

| Exigence | Tests principaux | Adéquation |
|---|---|---|
| FR-006, FR-008, C-006 : « qui gère qui » (ADR-358) | `unit/identity/role-rules*.spec.ts`, `integration/identity/users.spec.ts`, `end-to-end/staff-rights-matrix.spec.ts`, `tests_role_scope_bound.sql` | ADEQUATE |
| FR-007, NFR-003 : désactiver et réactiver | `user-lifecycle.spec.ts`, `tests_staff_rights.sql:211-278`, `tests_platform_reactivate.sql` | ADEQUATE en base. PARTIAL pour le suivi Keycloak (RISK-2) et la borne d'ADR-371 (DRIFT-1) |
| NFR-001 : refus sans oracle | `users-scope.spec.ts`, `staff-session.spec.ts`, refus neutres en base (CL001, `no_data_found`, `REFUSED`) | ADEQUATE |
| FR-009, FR-010, NFR-005 : activation du caissier | `cashier-activation.spec.ts`, `tests_staff_login.sql` | ADEQUATE |
| FR-011, FR-012 : PIN des vendeurs tiré ou choisi, jamais tapé (ADR-307) | `vendors.spec.ts:110,133` (`pin` dans le corps refusé en 422), `vendor-pin-mode.spec.ts`, `vendor-activation.spec.ts`, `vendor-pin-change.spec.ts` | ADEQUATE. Le mode à plusieurs participations (ADR-368) n'a qu'un cas : PARTIAL |
| FR-013 : session du caissier liée au terminal (ADR-361) | `staff-session.spec.ts:253`, `tests_staff_login.sql:732-771`, passerelle `staff-session-binding.spec.ts` | ADEQUATE |
| FR-014 : déblocage depuis un terminal sans session (ADR-367) | `cashier-unlock.spec.ts:280`, `vendor-unlock.spec.ts`, CHECK `approval_token_use_one_caller` (`0129:950-955`) | ADEQUATE |
| FR-015 : jeton d'approbation lié à l'action et au terminal (ADR-362) | `approval-token.spec.ts`, `onsite.spec.ts`, `tests_staff_login.sql:831-946` | ADEQUATE |
| FR-016 : ORG-12, code montré une seule fois | `back-office/test/ui/cashier-access/org12-*.test.tsx`, `staff-secrets.spec.ts` | ADEQUATE |
| FR-018 : écran Utilisateurs cohérent avec l'API | `back-office/test/ui/staff/*` | ADEQUATE |
| FR-003 : l'organisateur gère les vendeurs de ses commerçants | création testée ; aucune lecture possible | PARTIAL (DRIFT-2) |
| NFR-002 : aucun secret exposé | `staff-secrets.spec.ts`, `payment-secrets.spec.ts`, `tests_edge_staff_session.sql:107-111` (rien de secret répliqué) | ADEQUATE |
| NFR-006 : cinq langues | tests i18n du back-office, 0 clé manquante | ADEQUATE |
| SC-001 : matrice de droits | `staff-rights-matrix.spec.ts` (5 administrateurs × 8 colonnes × 6 actions) | ADEQUATE |
| C-005 : droits EXECUTE dans `post-roles.sql` seulement | `tests_execute_grants.sql` ; aucune migration ne nomme un rôle `cashless_*` | ADEQUATE |
| Délai réseau du royaume `cashless-terminal` | aucun test | MISSING (RISK-3) |

---

## Écarts au plan et à la spécification

### DRIFT-1 : la borne d'ADR-371 ne tient en base qu'avec une session de prestataire

**Type** : écart de sécurité, défense en profondeur. **Gravité** : MEDIUM. **Référence** : ADR-371, OP-N344.

**Preuve** :
- `0131_reactivate_platform_merchant_parent.sql:25` accepte `user_scope_check(...) = 'MANAGES'`.
- Dans `0128_staff_rights.sql`, `user_scope_check` donne `MANAGES` à un `PLATFORM_ADMIN` dès que la cible a **un**
  rôle `OPERATOR_ADMIN`, quand `app.operator_id` est vide (`cu` et `t` ne filtrent alors rien).
- Le troisième terme, « tous les rôles actifs sont `OPERATOR_ADMIN` », ne contraint donc rien dans ce cas.

**Analyse** :
- Par l'API, la transaction pose toujours le prestataire de la route (`user-lifecycle.controller.ts:67-75`). Avec une
  session de prestataire, `cu` est vide pour un acteur de la plateforme, et la borne tient. Aucune exploitation par
  l'API n'est démontrée.
- Un appel direct à la base sans prestataire pourrait en revanche réactiver une personne qui cumule
  `OPERATOR_ADMIN` et un autre rôle. C'est plus large que la borne écrite dans l'ADR.
- `tests_platform_reactivate.sql` pose toujours `app.operator_id`, donc le cas sans prestataire n'est pas testé.

**Suite proposée** : resserrer la borne. C'est un renforcement : règle 1 de `CLAUDE.md`, « se fait, puis se
consigne ». Il suffit d'exiger, pour un acteur de la plateforme, que le premier terme ne s'applique pas, plus un test
pgTAP sans session de prestataire.

### DRIFT-2 : l'organisateur écrit les vendeurs mais ne peut pas les lire

**Type** : exigence couverte à moitié, écart non consigné. **Gravité** : MEDIUM. **Référence** : FR-003.

**Preuve** :
- `createVendor`, `setVendorPin` et `setVendorStatus` ont `x-roles: [ORGANIZER_ADMIN, MERCHANT_ADMIN]`
  (`openapi.yaml:2179`, `:2311`).
- `listVendors` et `getVendor` restent à `[OPERATOR_ADMIN, MERCHANT_ADMIN]` (`openapi.yaml:2139`, `:2240`).
- MCH-04 n'est ouvert qu'au profil MCH (`screen-map.json:1033-1043`).

**Analyse** : l'organisateur peut créer un vendeur et changer son PIN sans pouvoir le lister ni le voir. Le
back-office n'a aucun chemin pour ce cas. Aucun ADR ni OP ne consigne cet écart (règle 3 de `CLAUDE.md`).

**Suite proposée** : décision du porteur, à prendre avant tout code, car c'est l'ouverture d'un droit de lecture
(règle 1). Deux options : ouvrir la lecture à `ORGANIZER_ADMIN` pour ses commerçants internes, ou consigner l'écart.

---

## Risques

### RISK-1 : compte miroir orphelin si l'écriture en base échoue après la création dans Keycloak

**Type** : échec silencieux. **Gravité** : MEDIUM. **Lieu** : `apps/api/src/identity/cashier-access/staff-mirror.ts:30-39`.

**Déroulé** :
- `createMirror` réussit dans Keycloak, avec pour nom d'utilisateur l'`app_user.id`.
- `staff_mirror_upsert` échoue ensuite.
- Le `catch {}` rend `null` : aucune ligne n'est écrite, donc le travailleur de rapprochement, qui ne lit que des
  lignes existantes, ne retrouve pas le compte.
- Chaque nouvel essai reçoit un 409 de Keycloak (`REJECTED`), donc `null` à nouveau. Le caissier reste bloqué :
  l'activation répond 503, sans cause visible.

Une erreur SQL avalée laisse en plus la transaction dans l'état « annulée » (25P02). Le commentaire « le rapprochement
le rattrape » est inexact pour la création.

**Suite proposée** :
- Écrire la ligne du miroir **avant** l'appel externe (en attente), puis la compléter après.
- Ou retrouver le compte par son nom d'utilisateur sur un 409.
- Dans tous les cas, ne pas avaler l'erreur SQL.

### RISK-2 : réactivation dans le royaume `cashless` sans rattrapage

**Type** : échec silencieux. **Gravité** : MEDIUM. **Lieu** : `apps/api/src/identity/users/user-lifecycle.service.ts:181-188`.

Si l'appel Keycloak de réactivation échoue, la base répond succès mais le compte reste désactivé dans Keycloak.
Seule une alerte est écrite, et aucun travailleur ne rattrape ce cas : seul le royaume des terminaux en a un. La
désactivation reste sûre, car le principal est relu en base à chaque requête. Le cas n'est pas consigné.

**Suite proposée** : un rattrapage (travailleur ou état « à synchroniser »), ou consigner la limite.

### RISK-3 : le délai réseau du royaume des terminaux n'est protégé par aucun test

**Type** : trou de test. **Gravité** : MEDIUM. **Lieu** : `terminal-identity.ts:165-168`.

Le délai existe : entre 1 et 15 s, 5 s par défaut. Mais `terminal-admin-bounds.spec.ts:297-305` ne vérifie que
`maxRedirects` et `maxContentLength`. Retirer `timeout:` ne fait échouer aucun test.

### RISK-4 : processus `vendor-pin`, coupure à 2 s alors que le changement est déjà validé

**Type** : échec silencieux. **Gravité** : LOW à MEDIUM. **Lieu** : `vendor-pin.client.ts:23,229-232` et
`vendor-pin/vendor-pin-change.service.ts:89-129`.

L'API coupe l'appel à 2 s, sans relance, alors que le processus continue (2 argon2 et 3 transactions). Sous charge,
le PIN peut être changé, ou le code d'activation consommé, pendant que le vendeur reçoit une erreur. S'il rejoue
avec l'ancien PIN, cet essai compte comme faux et le rapproche du blocage. Aucun test ne couvre ce cas.

### Risques LOW

| # | Constat | Lieu |
|---|---|---|
| L1 | La concurrence des compteurs de PIN et du « dernier `OPERATOR_ADMIN` » n'est prouvée que par la présence de `FOR UPDATE` dans le code. Les 20 essais du test sont faits l'un après l'autre en pgTAP. Jest fait la preuve parallèle pour l'activation du vendeur. | `tests_staff_login.sql:195-199,587` |
| L2 | `fill_merchant_parents` (0128) fait échouer toute la migration si un commerçant n'a pas d'organisateur unique. C'est voulu, mais la liste des fautifs n'apparaît que dans le message d'erreur. | `0128`, section 6 |
| L3 | `identify_staff_mirror` ne compare que le suffixe de l'émetteur (`%/realms/cashless-terminal`). Le vrai contrôle est la signature vérifiée par l'API. | `0129:712` |
| L4 | Oracle antérieur à E : `cashier_activation_code_issue` distingue « inconnu » (`no_data_found`) de « non éligible » (CL041), au sein du prestataire et pour un administrateur. | `0129:43-61` |
| L5 | La révocation des sessions répliquées vers la passerelle, à la désactivation, dépend de l'appel de l'API (`staff_session_revoke_user`). La base ne la déclenche pas d'elle-même ; l'API, elle, refiltre sur le statut. | `0129:781` |
| L6 | Le jeton d'approbation n'est comparé au terminal que pour un appelant terminal. Un jeton émis sur un terminal et présenté par une personne au back-office reste lié à l'action, au corps de la requête, à un usage unique et à 5 min. C'est conforme à ADR-362, dont le texte devrait nommer ce cas. | `approval-binding.ts:38`, `0129:921` |
| L7 | Rien n'interdit que `OIDC_TERMINAL_SESSION_AUDIENCE` soit égal à `OIDC_APPROVAL_AUDIENCE`. La liaison en base (CL091) bloquerait l'usage quand même. | `config.ts` |
| L8 | Le renvoi d'accès retire le PIN dans Keycloak avant la validation de la transaction. Si la transaction est annulée, le PIN est perdu sans nouveau code. C'est un défaut de disponibilité seulement. | `cashier-access.service.ts` |
| L9 | Code mort : `bruteForceStatus` (un droit du compte de service sans aucun usage), `administeredOrganizers`, la branche « envoyé par SMS ou e-mail » du dialogue d'accès (inatteignable, ADR-366), `SMS` et `EMAIL` encore proposés au catalogue des réglages, `identityIssuer` de la passerelle. | divers |
| L10 | La passerelle en production n'exige pas `GATEWAY_TERMINAL_IDENTITY_ISSUER` ni `…_JWKS_URL`. L'échec est fermé (aucun jeton accepté), mais aucun message n'est donné au démarrage. | `startup-guard.ts:183-195` |
| L11 | Tests faibles ou périmés : `tests_role_scope_bound.sql:28-31` (compte des CHECK), `vendor-pin-process.spec.ts:319` (liste des EXECUTE périmée), référence ADR-363 au lieu d'ADR-370 dans `staff-rights-matrix.spec.ts:360`, remise en état sans `finally` dans `staff-session-binding.spec.ts:183-186`. | divers |
| L12 | Le code d'accès du caissier peut être imprimé (`window.print()`). C'est cohérent avec « remis en personne » (ADR-366), mais non nommé. | `cashier-access-dialog.tsx:144` |
| L13 | Le seed de démonstration ne refuse la production que par `NODE_ENV`. Sans clé, il retombe sur la clé de test publique : le code produit est inutilisable, mais il n'y a pas de fuite. | `tools/demo-data/seed-staff.ts:339` |

---

## Échecs silencieux repérés

| Lieu | Condition | Résultat silencieux | Effet |
|---|---|---|---|
| `staff-mirror.ts:37` | Erreur Keycloak ou SQL à la création du miroir | `null` | Caissier bloqué sans cause visible (RISK-1) |
| `user-lifecycle.service.ts:181-188` | Échec Keycloak à la réactivation | une alerte seulement | Compte désactivé dans Keycloak, actif en base (RISK-2) |
| `staff-mirror-reconcile.worker.ts:57` | Échec par miroir | un compteur seul, sans type d'erreur | Diagnostic difficile (opération idempotente) |
| `vendor-pin.client.ts:229-232` | Délai de 2 s dépassé | `INTERNAL_ERROR` alors que le changement est déjà validé | État différent de ce que voit le vendeur (RISK-4) |

---

## Écarts de sécurité ouverts (règle 4 de `CLAUDE.md`)

Tous sont consignés : ADR-358 à ADR-372 dans `docs/DECISIONS_ADR.md`, OP-N331 à OP-N344 dans
`docs/POINTS_OUVERTS.md`, avec un test de borne. Les relectures ont vérifié que le code reste dans la borne
consignée, sauf DRIFT-1, plus large en base seule.

| OP | ADR | Objet |
|---|---|---|
| OP-N331 | ADR-358 | Portée `EVENT` de `SUPERVISOR` et `CASHIER` imposée par l'API ; contrainte en base inchangée |
| OP-N332 | ADR-359 | Compte de service Keycloak élargi à la désactivation, à la réactivation et au PIN du personnel |
| OP-N333 | ADR-360 | PIN des caissiers et superviseurs vérifié dans le royaume `cashless-terminal` par échange direct |
| OP-N334 | ADR-361 | Jeton du caissier lié au terminal en base, et non par certificat (RFC 8705) |
| OP-N335 | ADR-362 | Jeton d'approbation signé par Keycloak, liaison à l'action tenue en base |
| OP-N336 | — | Valideur sur terminal : `SUPERVISOR` seul (écart de forme, sans affaiblissement) |
| OP-N337 | ADR-363 | Déblocage d'un vendeur par tout `SUPERVISOR` d'un événement de l'organisateur |
| OP-N338 | ADR-364 | `staff_mirror_mark_synced` hors de la liste fermée, EXECUTE à `cashless_maint` seul |
| OP-N339 | ADR-365 | `staff_mirror_subject` hors de la liste fermée |
| OP-N340 | ADR-366 | Code d'accès du caissier remis en personne seulement ; `SMS` et `EMAIL` donnent 409 |
| OP-N341 | ADR-367 | Déblocage depuis un terminal sans session (`unlockVendor`, `unlockCashier`) |
| OP-N342 | ADR-368 | Mode du PIN d'un vendeur à plusieurs participations |
| OP-N343 | ADR-369 | `staff_login_state` hors de la liste fermée |
| OP-N344 | ADR-371 | Réactivation par un `PLATFORM_ADMIN`, bornée aux `OPERATOR_ADMIN` (voir DRIFT-1) |

ADR-370 (réductions de droits de l'`OPERATOR_ADMIN`) et ADR-372 (CHECK `MERCHANT ⇒ parent_id`) sont des
renforcements, sans OP.

**Écarts non consignés relevés par cette revue** : DRIFT-2 (lecture des vendeurs par l'organisateur), RISK-1 et
RISK-2 (absence de rattrapage). Selon la règle 4, un écart non consigné est un constat bloquant. Ces trois points ne
sont pas des affaiblissements de sécurité : DRIFT-2 est un droit manquant, RISK-1 et RISK-2 sont des défauts de
disponibilité. Ils sont donc **à consigner ou à corriger**, et ne bloquent pas la sécurité de ce qui est dans `main`.

---

## Fichiers à faire relire par une personne

L'agent qui a écrit le code ne vaut pas relecture indépendante (règle 4).

- **Base** :
  - `packages/ledger-sql/migrations/0128_staff_rights.sql` (`user_scope_check`, gardes, `retire_out_of_rule_roles`) ;
  - `0129_staff_login.sql` (compteurs de PIN, `staff_session_*`, `approval_token_grant_*`, `approval_token_use`) ;
  - `0130_edge_staff_session.sql` (frontière de réplication) ;
  - `0131_reactivate_platform_merchant_parent.sql` (DRIFT-1) ;
  - `packages/ledger-sql/post-roles.sql`, sections 26 et 27.
- **Keycloak** : `tools/keycloak/realm-cashless-terminal.json`.
- **API** :
  - `apps/api/src/identity/users/role-rules.ts`, `user-lifecycle.service.ts` ;
  - `apps/api/src/identity/staff-accounts/terminal-identity.ts`, `identity-accounts.ts` ;
  - `apps/api/src/identity/staff-session/staff-session.service.ts` ;
  - `apps/api/src/identity/cashier-access/activate.service.ts`, `staff-mirror.ts` ;
  - `apps/api/src/approval/issue/approval-token.service.ts`, `approval-binding.ts`, `approval/onsite/onsite-approval.ts` ;
  - `apps/api/src/vendors/vendor-codes.ts`, `vendor-activation.service.ts`, `vendor-activation.controller.ts` ;
  - `apps/api/src/vendor-pin/vendor-pin-change.service.ts`, `vendor-pin.digester.ts` ;
  - `apps/api/src/config/config.ts`.
- **Passerelle** : `apps/gateway/src/staff/staff-session-binding.ts`, `staff-token.guard.ts`,
  `identity-keys.service.ts`, `replication/reference-store.ts`.
- **Back-office** : `apps/back-office/src/features/vendors/pin-dialog.tsx`,
  `features/cashier-access/cashier-access-dialog.tsx`, `server/bff/operations.ts`.
- **Contrat** : `tools/contract-stability/contract-baseline.json`, `x-roles/roles.json`.

---

## Verdict final

**PASS WITH NOTES**

### Raisons du verdict

- Les exigences de la mission sont couvertes par des tests qui contraignent le comportement réel, avec une base
  réelle, des parcours HTTPS et des balayages d'isolement.
- Les relectures n'ont relevé aucun constat CRITICAL ni HIGH.
- Les écarts de sécurité acceptés sont consignés et tenus dans leur borne, sauf DRIFT-1, qui ne vaut qu'en base
  seule : l'API pose toujours le prestataire.
- La CI GitHub est verte et le code dans `main` est la tête testée.

Les constats MEDIUM (DRIFT-1, DRIFT-2, RISK-1 à RISK-4) ne bloquent pas ce qui est fusionné. Ils demandent une
correction ou une consignation rapide, et DRIFT-2 une décision du porteur.

### Suites non bloquantes, par ordre

1. **DRIFT-1** : resserrer `user_reactivate` pour un acteur de la plateforme, avec un test sans session de
   prestataire. C'est un renforcement, à faire puis à consigner.
2. **DRIFT-2** : décision du porteur. Ouvrir `listVendors` et `getVendor` à `ORGANIZER_ADMIN`, plus un écran, ou
   consigner l'écart.
3. **RISK-1** : écrire la ligne du miroir avant l'appel Keycloak, ou retrouver le compte sur un 409 ; ne plus avaler
   l'erreur SQL.
4. **RISK-2** : rattrapage de la réactivation dans le royaume `cashless`, ou consignation de la limite.
5. **RISK-3** : test qui échoue si `timeout` disparaît de l'appel au royaume des terminaux.
6. **RISK-4** : traiter la coupure après validation dans le processus `vendor-pin` (délai, ou réponse idempotente).
7. **LOW** : L1 à L13 au fil des missions qui touchent ces fichiers.

## Rappel de la rétrospective

Le fichier `retrospective.yaml` a été écrit à la consolidation (`kitty-specs/personnel-droits-01M9R1ES/retrospective.yaml`,
commit `2ba6215b8`). Pour en tirer les enseignements :
- `spec-kitty retrospect summary` donne la vue transverse ;
- `spec-kitty agent retrospect synthesize --mission personnel-droits-01M9R1ES` montre les propositions (à blanc par
  défaut ; `--apply` pour les appliquer).
