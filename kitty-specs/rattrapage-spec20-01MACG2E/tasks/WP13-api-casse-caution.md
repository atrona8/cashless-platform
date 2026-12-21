---
work_package_id: WP13
title: 'API : casse confirmée par le serveur et caution de mode C (D)'
dependencies:
- WP06
- WP12
requirement_refs:
- FR-201
- FR-203
- FR-204
- SC-003
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: 9015536a0f5f42308a0787e9cd3d8f48f92fb8bf
created_at: '2026-12-21T19:36:02.502974+00:00'
subtasks:
- T067
- T068
- T069
- T070
- T071
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/media/
create_intent:
- apps/api/test/integration/media/release-confirmed-breakage.spec.ts
- apps/api/test/integration/media/deposit-freeze.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/media/lifecycle/release.controller.ts
- apps/api/src/media/lifecycle/release.service.ts
- apps/api/src/media/lifecycle/lifecycle.dto.ts
- apps/api/src/media/lifecycle/deposit.service.ts
- apps/api/src/media/batches/batches.service.ts
- apps/api/test/integration/media/release-breakage.spec.ts
- apps/api/test/integration/media/release-chaining.spec.ts
- apps/api/test/integration/media/release.spec.ts
- apps/api/test/integration/media/deposit.spec.ts
- apps/api/test/integration/media/release-confirmed-breakage.spec.ts
- apps/api/test/integration/media/deposit-freeze.spec.ts
role: implementer
---
# Work Package Prompt: WP13 : API : casse confirmée par le serveur et caution de mode C (D)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP06, WP12.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Lever OP-N225 (bloque la production) : au guichet de retour, le serveur compare la casse confirmée par le terminal au
solde payé réel, et refuse s'il diffère, **avant toute écriture** (FR-203, `DM-01MACG58AZ30WDQVCZAJ7DVB5J`). Refuser le
rendu d'une caution de mode C (FR-201). Traduire `CL097` en `409 DEPOSIT_FROZEN` (FR-202). Garder le guichet de retour
limité aux cautions et à la remise en stock `POOL` (FR-204 : vérifier, ne rien élargir).

## Lire
- `<M>/interfaces.md` §0 (restitution, caution), §1, §2 (`releaseMedia`) ; contrat régénéré par WP06
  (`packages/contracts/generated/openapi.ts`, champ `confirmed_breakage`).
- `release.controller.ts:50-100`, `release.service.ts:97-294`, `deposit.service.ts:105, 138-175, 204, 227-229`,
  `batches.service.ts:142, 342`, `lifecycle.dto.ts:124-135`.

## Subtasks

### T067 — Tests qui échouent d'abord
- `release-confirmed-breakage.spec.ts` (nouveau) :
  1. bracelet avec 3 000 UV payées, `confirmed_breakage: 3000` → 200, `BREAKAGE` écrit pour 3 000 ;
  2. solde passé à 2 500 (paiement entre l'affichage et l'appel), `confirmed_breakage: 3000` → `409
     BREAKAGE_MISMATCH`, **aucune** ligne écrite (ni caution rendue, ni `PROMO_EXPIRY`, ni `BREAKAGE`, ni
     `release_media`) : compter les lignes de `journal_transaction` et `posting` avant et après ;
  3. solde payé > 0 et pas de `confirmed_breakage` → `422 BREAKAGE_CONFIRMATION_REQUIRED` ;
  4. solde payé 0 et pas de champ → 200 (inchangé) ; solde 0 et `confirmed_breakage: 0` → 200 ;
  5. idempotence : même clé, même corps → même réponse ; même clé, autre `confirmed_breakage` → refus d'idempotence
     existant.
- `deposit-freeze.spec.ts` (nouveau) : modification de la caution d'un lot après `LIVE` → `409 DEPOSIT_FROZEN`.
- Cas mode C dans `deposit.spec.ts` : `refund_deposit_by` sur une caution `FROM_BALANCE` → `409
  DEPOSIT_NOT_REFUNDABLE`, rien d'écrit.

### T068 — Casse confirmée
- Contrôleur : lire `confirmed_breakage` (entier ≥ 0) et le passer dans `ReleaseChain`.
- Service, dans `chained`, juste après la lecture de `paid` sous verrou et avant `if (paid > 0n)` : si `paid > 0n` et
  champ absent → refus `BREAKAGE_CONFIRMATION_REQUIRED` ; si champ présent et `BigInt(confirmed) !== paid` → refus
  `BREAKAGE_MISMATCH`. Le refus lève avant toute écriture de la transaction (elle est annulée en entier).
- La comparaison porte sur le total du bracelet (somme des portefeuilles), comme l'affichage du terminal.
- Réponse : ajouter `breakage_amount` si le schéma du contrat le prévoit (WP06) ; sinon ne rien ajouter.

### T069 — Caution de mode C et gel
- `deposit.service.ts` : refuser `refund_deposit_by` pour `FROM_BALANCE` (`DEPOSIT_NOT_REFUNDABLE`).
- `batches.service.ts` : traduire `CL097` (via `sqlstate-map.ts`, déjà rempli par WP06) ; ne pas dupliquer la règle en TS.
- Messages : `lifecycle.dto.ts` (clés `release.*`, `deposit.*`) en fr et en, comme l'existant.

### T070 — Tests existants alignés
- `release-breakage.spec.ts`, `release-chaining.spec.ts`, `release.spec.ts` : ajouter `confirmed_breakage` aux appels
  qui laissent un solde payé (ADR-411 : la SPEC prime ; citer ADR-411 en commentaire). Réécrire le cas « settle_balance
  (retiré) » hérité de la mission B (OP-N225) selon la nouvelle règle.

### T071 — Mutations et fin
- Mutations : retirer la comparaison (T067 cas 2 rouge), retirer le refus mode C ; rétablir, `cmp`.
- `npx tsc --noEmit -p apps/api/tsconfig.json` (code de sortie lu, pas de `| tail`), eslint, prettier.

## Definition of Done
- OP-N225 levé : le relecteur ne trouve aucun chemin qui écrit une casse différente du solde réel.
- Tests ciblés verts sur `cashless_wp13` : `media/release*`, `media/deposit*`.

## Risques
- La lecture de `paid` doit rester sous le verrou existant : ne pas la déplacer avant.
- Ne pas confondre caution recréditée (mode C, avant la casse) et caution rendue en espèces.

## Pour le relecteur
- Tenter : casse confirmée d'un autre bracelet ; valeur négative ; chaîne ; très grand entier ; appel sans champ avec
  solde > 0 ; double appel concurrent avec deux montants.
