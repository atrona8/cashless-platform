---
work_package_id: WP14
title: 'Clôture : matrice SC-001, isolement, secrets, démo, documents (ADR-363)'
dependencies: [WP05, WP08, WP09, WP11, WP13]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-008
- FR-017
- NFR-001
- NFR-002
- NFR-003
- NFR-005
- C-001
- C-003
- C-004
- C-005
- C-006
- SC-001
- SC-002
- SC-003
- SC-005
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
subtasks: [T067, T068, T069, T070, T071, T072]
phase: Phase 5 - Clôture
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/end-to-end/
create_intent: [packages/ledger-sql/migrations/0131_merchant_parent_check.sql, apps/api/test/integration/end-to-end/staff-rights-matrix.spec.ts, apps/api/test/integration/end-to-end/staff-login-journey.spec.ts, apps/api/test/integration/end-to-end/staff-secrets.spec.ts, apps/api/test/integration/end-to-end/staff-reauth.spec.ts, apps/api/test/integration/end-to-end/staff-demo-cleanup.spec.ts, apps/api/test/integration/end-to-end/x-roles-cases/mission-e.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/mission-e.cases.ts, apps/api/test/integration/invariants-cloture/consignation-e.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0131_merchant_parent_check.sql, packages/ledger-sql/gen_tests.py, packages/ledger-sql/gen_golden.py, apps/api/test/integration/end-to-end/staff-rights-matrix.spec.ts, apps/api/test/integration/end-to-end/staff-login-journey.spec.ts, apps/api/test/integration/end-to-end/staff-secrets.spec.ts, apps/api/test/integration/end-to-end/staff-reauth.spec.ts, apps/api/test/integration/end-to-end/staff-demo-cleanup.spec.ts, apps/api/test/integration/end-to-end/x-roles-cases/mission-e.cases.ts, apps/api/test/integration/end-to-end/x-roles-cases/people.cases.ts, apps/api/test/integration/end-to-end/x-roles-cases/vendors.cases.ts, apps/api/test/integration/end-to-end/x-roles-cases/approvals.cases.ts, apps/api/test/integration/end-to-end/x-roles-cases/registry.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/mission-e.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/registry.ts, apps/api/test/support/mission-11b-operations.ts, apps/api/test/integration/invariants-cloture/consignation-e.spec.ts, apps/api/test/integration/invariants-cloture/consignation.spec.ts, tools/demo-data/seed-staff.ts, docs/SPECIFICATION.md, docs/DECISIONS_ADR.md, docs/POINTS_OUVERTS.md, PRD.md, PROMPTS-A-ENVOYER.md]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP14 : Clôture : matrice SC-001, isolement, secrets, démo, documents (ADR-363)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §1 (tables des opérations, x-roles, réauth), §2 (table « qui gère qui » : c'est la matrice à
  rejouer), §4.3, §5 ; `<M>/spec.md` SC-001 à SC-005, FR-017 ; `<M>/quickstart.md` ; `<M>/plan.md` (Charter Check,
  lignes ADR-358 à ADR-362, IC-07) ; `<M>/data-model.md` §2.5 (actions d'audit) ;
- documents à reporter : `docs/SPECIFICATION-2.0-CIBLE.md` §3.2 (ligne 227), §3.3 (247), §3.4 (264) vers
  `docs/SPECIFICATION.md` §3.2 (ligne 158 et suivantes) ; `docs/DECISIONS_ADR.md` (ADR-358 à ADR-362 déjà posés, modèle :
  fiche ADR-362 ligne 6875 ; tableau de tête ligne 332) ; `docs/POINTS_OUVERTS.md` (OP-N331 à OP-N336 déjà posés) ;
  `PRD.md` §2.10 (ligne 335 et suivantes) ; `PROMPTS-A-ENVOYER.md` (section « Mission E », ligne 1230) ;
- tests modèles : `apps/api/test/integration/end-to-end/x-roles-matrix.spec.ts` et `x-roles-cases/` (`people.cases.ts`,
  `vendors.cases.ts`, `approvals.cases.ts`, `registry.ts`, `world.ts`), `backoffice-isolation.spec.ts` et son
  `backoffice-isolation-cases/registry.ts`, `apps/api/test/support/mission-11b-operations.ts`,
  `invariants-cloture/consignation.spec.ts` (bloc « 14f », ligne 587, et recherche de `@RequireRecentAuth(`, ligne 690),
  `end-to-end/device-secrets.spec.ts` (modèle de test de secrets), `tools/demo-data/seed-staff.ts`.

## Objective

Fermer la mission par des preuves transverses et par les documents : matrice complète SC-001, balayages d'isolement et
`x-roles` à jour des opérations de E (rouges depuis WP01, remis au vert ici), 0 secret dans un parcours complet (SC-005),
réauthentification par opération (FR-017), données de démonstration, report de la SPECIFICATION, ADR-363, PRD et PROMPTS.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP05, WP08, WP09, WP11, WP13 : `merge-deps.sh <lettre>`
  d'abord. Ce lot est le dernier : `git status` propre et suites ciblées vertes avant le commit.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP14 --agent claude --mission personnel-droits-01M9R1ES`.

## Sous-tâches

### T067 — Matrice SC-001 (`staff-rights-matrix.spec.ts`)

- Génère le produit « administrateur (5 rôles) × rôle visé (8 colonnes de §2) × action (attribuer, retirer, désactiver,
  réactiver, renvoyer l'accès, débloquer) » depuis une **table de référence écrite dans le test** (copie de §2, pas
  importée de `role-rules.ts`), puis appelle la vraie API. 100 % des interdits rendent `403` ou `404` selon §2, 100 %
  des permis réussissent ; les cas de portée (`ORGANIZER` → `422`, `CASHIER` + `SUPERVISOR` du même événement → `409`,
  événement `CLOSED`, soi-même, dernier `OPERATOR_ADMIN`) sont des lignes à part. Mêmes code, corps et chemin pour
  « existe hors périmètre » et « inconnu » ; médiane des écarts de temps < 20 ms sur 50 essais (NFR-001).
- `staff-login-journey.spec.ts` (SC-003, quickstart 4 et 5) : création du caissier, code, `activateCashier`,
  `createStaffSession`, même jeton depuis un autre terminal → `401`, 5 PIN faux → blocage 15 min, `unlockCashier`,
  `createApprovalToken` puis `unlockVendor` ; 20 essais parallèles : 0 dépassement (NFR-005).

### T068 — Balayages d'isolement et `x-roles`

- `x-roles-cases/mission-e.cases.ts` (à créer, brancher dans `registry.ts`) : un cas par opération ajoutée (8) ; ajuster
  `people.cases.ts` (`grantRole`, `revokeRole`, `createUser`, `createStaffAccount`, `disableUser`, `listUsers`,
  `getUser`), `vendors.cases.ts` (`createVendor`, `setVendorPin`, `setVendorStatus`), `approvals.cases.ts` si besoin.
  `createMerchant` ne laisse plus passer `OPERATOR_ADMIN`.
- `backoffice-isolation-cases/mission-e.cases.ts` : cas d'isolement des routes de personne (hors descendance = `404`).
  `mission-11b-operations.ts` : liste d'exclusion tenue à la main (ligne de `CLAUDE.md`) : y ajouter les opérations de
  terminal de E (`activateCashier`, `createStaffSession`, `createApprovalToken`, `activateVendor`, `changeVendorPin`)
  **seulement** si le balayage les juge hors back-office ; consigne-le dans la note.
- Lancer `x-roles-matrix.spec.ts`, `backoffice-isolation.spec.ts`, `isolation-sweep.spec.ts`,
  `payment-isolation.spec.ts` : tout est vert en sortie de lot (WP01 les a laissés rouges exprès).

### T069 — Zéro secret (`staff-secrets.spec.ts`, SC-005, NFR-002)

- Parcours journalisé complet (création du caissier, code, activation, session, approbation, déblocage, vendeur
  `GENERATED` et `SELF_CHOSEN`) avec des valeurs **semées et uniques** (code, PIN, jeton, empreinte). Après le parcours :
  0 occurrence dans les journaux du processus (capture), `audit_log` (`before` et `after` compris), `api_idempotency`
  et les réponses rejouées (rejeu de la même clé : `409 CONFLICT_STATE`, jamais le secret), adresses et messages
  d'erreur. Le test échoue si un secret fuit : prouve-le par une mutation (un `console.log` temporaire d'un code).

### T070 — Consignation 14f et réauthentification (`consignation.spec.ts`, `staff-reauth.spec.ts`)

- Mettre à jour la borne de `consignation.spec.ts` (liste des fichiers qui portent `@RequireRecentAuth(` ; ligne 690)
  pour les contrôleurs de E, sans élargir sa tolérance au-delà de ce qu'impose la mission. `staff-reauth.spec.ts` :
  **chaque opération d'écriture sur le personnel** (créer, attribuer, retirer, désactiver, réactiver, renvoyer l'accès,
  débloquer, PIN de vendeur, `createMerchant`) sans authentification récente → `401 REAUTH_REQUIRED` avant
  l'idempotence ; avec → succès (FR-017).
- `consignation-e.spec.ts` (à créer, modèle `consignation.spec.ts`) : chaque OP-N331 à OP-N336 est dans
  `POINTS_OUVERTS.md` (tableau et fiche) ; chaque ADR-358 à ADR-363 a sa fiche et sa ligne de tableau ; les reports dans
  `PRD.md` et `PROMPTS-A-ENVOYER.md` existent ; `APPROVAL_OPERATIONS` = les 4 opérations de §4.3 ; aucune migration `0128`
  à `0130` ne nomme un rôle `cashless_*` ; aucun faux Keycloak, SMS ou e-mail n'est lisible en configuration de production
  (renvoie à `production-guard.spec.ts` de WP06 : n'y touche pas).

### T071 — Données de démonstration (`tools/demo-data/seed-staff.ts`)

- Idempotent, développement seulement : un **caissier à activer** (code d'activation connu de la démo, sans PIN), un
  vendeur `SELF_CHOSEN` à activer, et un **témoin hors règle** (rôle attribué par un `OPERATOR_ADMIN` avant `0128`) servant
  à SC-002 : `staff-demo-cleanup.spec.ts` compte les retraits et les lignes `ROLE_REVOKED_BY_RULE` (nombres égaux),
  témoin conforme intact. Aucun code ni PIN de démonstration dans un journal ; valeurs tirées, jamais fixes en dépôt
  si un secret réel s'en déduit.

### T071b — Contrainte `MERCHANT ⇒ parent_id` (décision du porteur, `DM-01M9RKTC556XZ4C6CE2M4DEFK3`, `interfaces.md` E15)

- WP02 remplit `party.parent_id` (`fill_merchant_parents()`) mais **ne pose pas** le CHECK : il cassait 15 suites
  pgTAP sur 17 et ~28 fixtures Jest. Ce lot le pose, en dernier, dans `M/0131_merchant_parent_check.sql`
  (`CHECK (kind <> 'MERCHANT' OR parent_id IS NOT NULL)`, nom de colonne réel à lire dans `0128`).
- Avant : corrige `gen_tests.py`, `gen_golden.py` (et `scenario_reference.json` si besoin), régénère, puis toutes les
  fixtures pgTAP, Jest et `tools/demo-data` qui créent un commerçant sans organisateur. **Jamais** les `.sql` générés à
  la main. Liste des fixtures dans la note (retouches hors carte déclarées, au minimum : la fixture seule).
- Test qui échoue si la contrainte disparaît (pgTAP : INSERT d'un commerçant sans parent → `23514`). Mutation vérifiée.
- Gros volume : l'orchestrateur peut confier T071b à un agent à part, dans la même lane.

### T072 — Documents

- `docs/SPECIFICATION.md` : reporter §3.2 (tableau « Qui attribue quoi »), §3.3 (connexion du personnel) et §3.4 (jeton
  d'approbation) de `SPECIFICATION-2.0-CIBLE.md`, avec une ligne au tableau des versions (13/12/2026, mission E, ADR-358
  à ADR-363). Ne rien reporter au-delà des sections de la mission.
- `docs/DECISIONS_ADR.md` : **ADR-363** « Mission E : réductions de droits (renforcements) » : l'`OPERATOR_ADMIN` perd
  `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, la création de commerçants et de vendeurs ; `SUPERVISOR` et `CASHIER` en
  portée `EVENT` seule ; retrait migré (`0128`). Citer ADR-280, ADR-284, ADR-291 ; ligne au tableau de tête. C'est un
  renforcement : pas d'`OP-N` ; **vérifier avant d'écrire** que le numéro 363 est libre.
- `POINTS_OUVERTS.md`, `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (cases de la Mission E : tasks, implement, review) : mettre
  à jour l'état, les reports des écarts OP-N331 à OP-N336 et le résultat de la mission. Le skill
  `spec-kitty-docs-maintain` (journal de `docs/06-docs-status.md`) est déclenché **par l'orchestrateur** : n'y touche pas.

## Points de sécurité du lot

- Aucun écart nouveau. Ce lot **prouve** les bornes d'ADR-358 à ADR-362 : si un test de borne d'un autre lot manque
  (portée `EVENT`, liste fermée du compte de service, liaison de session, liaison du jeton), signale-le, ne le recopie pas.
- Un test ne doit jamais s'appuyer sur un secret réel ni sur le Keycloak partagé du porteur (`exports/keycloak`).
- Fichiers à faire relire par une personne, à lister au porteur dans la note finale : migrations `0128` à `0130`,
  `role-rules.ts`, `oidc-verifier.ts`, royaume `cashless-terminal`, `vendor-codes.ts`, `staff-token.guard.ts` de la passerelle.

## Tests ciblés à lancer

```
cd apps/api   # PGDATABASE=cashless_ewp14, tools/dev-db/env.sh (fiche commune)
SKIP_LATENCY=1 npx jest test/integration/end-to-end/staff-rights-matrix.spec.ts \
  test/integration/end-to-end/staff-login-journey.spec.ts test/integration/end-to-end/staff-secrets.spec.ts \
  test/integration/end-to-end/staff-reauth.spec.ts test/integration/end-to-end/staff-demo-cleanup.spec.ts \
  test/integration/end-to-end/x-roles-matrix.spec.ts test/integration/end-to-end/backoffice-isolation.spec.ts \
  test/integration/end-to-end/isolation-sweep.spec.ts test/integration/invariants-cloture --runInBand --forceExit
node tools/contract-stability/check.mjs && npm run check -w @cashless/contracts
```

## Ce que le relecteur doit tenter de casser

Une cellule de la matrice §2 absente du test ; matrice qui importe la règle qu'elle devrait vérifier ; un cas
d'isolement ou `x-roles` retiré pour faire passer le balayage ; un secret semé retrouvé après le parcours ; une écriture
du personnel sans réauthentification ; un OP-N ou ADR de la mission absent de `POINTS_OUVERTS.md`,
`DECISIONS_ADR.md`, `PRD.md` ou `PROMPTS-A-ENVOYER.md` ; ADR-363 qui masque un affaiblissement ; démo qui contient un
secret exploitable ; un `.sql` généré modifié.

## Definition of Done

- T067 à T072 faits ; tests ciblés verts ; `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p
  apps/api/tsconfig.json` (code de sortie lu) propres.
- Mutations vérifiées : fuite d'un secret, retrait d'un `@RequireRecentAuth`, ajout d'une opération à
  `APPROVAL_OPERATIONS`, cellule de matrice inversée.
- Commit `feat(WP14): …` avec la ligne `Co-Authored-By`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
