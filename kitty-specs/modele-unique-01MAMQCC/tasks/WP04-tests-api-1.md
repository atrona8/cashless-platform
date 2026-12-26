---
work_package_id: WP04
title: "Tests de l'API : aide commune, paiements, bracelets, hors ligne"
dependencies:
- WP02
requirement_refs:
- FR-007
- NFR-005
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: 03f7fc356dd90afa57836e5da6f16921fc2c25cd
created_at: '2026-12-24T20:46:17.731797+00:00'
subtasks:
- T016
- T017
- T018
- T019
- T020
phase: Phase 2 - Tests au vert
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/support/
create_intent:
- apps/api/test/support/conforming-ledger.ts
- docs/passation-MU/protection/WP04.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/test/support/conforming-ledger.ts
- apps/api/test/support/fake-customer.ts
- apps/api/test/integration/end-to-end/device-auth-cases/**
- apps/api/test/support/cash-fixtures.ts
- apps/api/test/support/media-fixtures.ts
- apps/api/test/support/edge-fixtures.ts
- apps/api/test/support/offline-dataset.ts
- apps/api/test/support/locked-ledger-fixtures.ts
- apps/api/test/support/snapshot-secrets-db.ts
- apps/api/test/support/customer-fixtures.ts
- apps/api/test/support/seed-cash-session.ts
- apps/api/test/integration/engine/**
- apps/api/test/integration/ledger/**
- apps/api/test/integration/media/**
- apps/api/test/integration/payments/**
- apps/api/test/integration/offline/**
- apps/api/test/integration/debit-authority/**
- apps/api/test/integration/customer-app/**
- apps/api/test/integration/transverse/**
- apps/api/test/integration/edge/**
- apps/api/test/integration/snapshots-content/**
- apps/api/test/integration/snapshots-signer/**
- apps/api/test/integration/controls/**
- apps/api/test/integration/devices/**
- apps/api/test/integration/backoffice/**
- apps/api/test/integration/kyc/**
- apps/api/test/integration/operator-console/**
- apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts
- apps/api/test/integration/end-to-end/media-isolation.spec.ts
- apps/api/test/integration/end-to-end/device-auth-matrix.spec.ts
- apps/api/test/integration/end-to-end/media-journey.spec.ts
- apps/api/test/integration/end-to-end/media-secrets.spec.ts
- apps/api/test/integration/end-to-end/offline-bounds.spec.ts
- apps/api/test/integration/end-to-end/offline-secrets.spec.ts
- apps/api/test/integration/end-to-end/offline-isolation.spec.ts
- apps/api/test/integration/end-to-end/offline-sync-status.spec.ts
- apps/api/test/integration/end-to-end/device-isolation.spec.ts
- apps/api/test/integration/end-to-end/payment-concurrency.spec.ts
- apps/api/test/integration/end-to-end/payment-isolation.spec.ts
- apps/api/test/integration/end-to-end/payment-journey.spec.ts
- apps/api/test/integration/end-to-end/payment-secrets.spec.ts
- docs/passation-MU/protection/WP04.md
role: implementer
---
# WP04 : Tests de l'API : aide commune, paiements, bracelets, hors ligne

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §5 ; `<M>/research.md` R-02
- `apps/api/test/support/cash-fixtures.ts`, `media-fixtures.ts`, `edge-fixtures.ts` ; `test/integration/engine/mini-fixture.ts` ; `test/integration/transverse/fixtures.ts`
- `apps/api/test/integration/platform-conversion/platform-fixtures.ts` : événement `PLATFORM` déjà conforme
- `apps/api/src/ledger/builders/festival/topup.ts:20-60` : lignes d'une recharge convertie

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Une seule aide ouvre un grand livre conforme et crédite un portefeuille. Les suites de paiement, de bracelets, hors ligne et de passerelle l'utilisent et repassent au vert sans changer d'attente.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T016 : Aide commune

- Écris `conforming-ledger.ts` selon `interfaces.md` §5, avec son test : titulaires, `C-CONVERSION` à zéro après `fundWallet`, somme nulle.
- Plusieurs parties plateforme peuvent exister dans la base partagée : `open_event_ledger` prend la plus ancienne. Relis le titulaire du grand livre ouvert ; ne suppose pas l'identifiant créé par le test.
- Suites parallèles sur une même base : `ensurePlatformParty` ne doit créer aucun conflit.

## Sous-tâche T017 : Montages partagés

- Reprends d'abord les fichiers de `test/support` et les montages `mini-fixture.ts`, `transverse/fixtures.ts`, `console-world.ts`, `ops-harness.ts`, `snapshots-signer/support.ts`, `edge/**/support.ts` : la plupart des suites rouges en viennent.
- L'option `fundsModel` de `createCashWorld` disparaît ; laisse `cash-sessions` et `topups` à WP05, qui l'appellent : garde le paramètre toléré jusque-là, marqué à retirer, et dis-le dans la note.

## Sous-tâche T018 : Paiements, moteur, bracelets

- Remets au vert `engine`, `ledger`, `payments`, `media`, `customer-app`, `debit-authority`, puis les parcours `end-to-end` listés.
- Une suite qui assertait un solde d'`A-CAISSE-*` ou d'`A-PSP-*` garde le même montant ; seul le titulaire et les lignes de conversion changent.

## Sous-tâche T019 : Hors ligne et passerelle

- Remets au vert `offline`, `edge`, `snapshots-*`. Une vente hors ligne ne passe jamais par `C-CONVERSION` : si un test l'exige, le montage est faux.
- `npm test -w @cashless/gateway` lit des montages de l'API : lance les suites qui importent `edge-fixtures`.

## Sous-tâche T020 : Table et preuve

- `WP04.md` : une ligne par fichier de montage changé, une ligne par attente changée.
- Joue chaque dossier touché, dossiers en parallèle sur des bases distinctes si la machine le permet (`cashless_mu04a`, `b`), jamais deux sur la même base.

## Definition of Done

- Suites des dossiers du lot vertes, hors échecs connus
- Aucun `INSERT INTO ledger` restant dans ces dossiers sans raison écrite
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- 57 suites cassaient dans la mesure du 24/12/2026, avant le contrôle du titulaire : traite les montages avant les suites.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une aide qui désactive une règle ou écrit sous le rôle propriétaire ce que l'API écrit sous `cashless_app`
- Une attente de montant modifiée
- Une suite passée en `skip`
