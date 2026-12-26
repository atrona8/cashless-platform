---
work_package_id: WP05
title: "Tests de l'API : caisses, recharges, versements, clôture"
dependencies:
- WP04
requirement_refs:
- FR-004
- FR-007
- NFR-005
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: c2b38e7463eda083a7c26263977ef2a1cb6ac210
created_at: '2026-12-24T22:47:41.890110+00:00'
subtasks:
- T021
- T022
- T023
- T024
- T025
phase: Phase 2 - Tests au vert
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/
create_intent:
- docs/passation-MU/protection/WP05.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/test/integration/payouts/**
- apps/api/test/integration/topups/**
- apps/api/test/integration/reversals/**
- apps/api/test/integration/platform-conversion/**
- apps/api/test/integration/royalty/**
- apps/api/test/integration/cash-sessions/**
- apps/api/test/integration/closing/**
- apps/api/test/integration/other-payments/**
- apps/api/test/integration/receipts/**
- apps/api/test/integration/reconciliation/**
- apps/api/test/integration/psp-configurations/**
- apps/api/test/integration/configuration/**
- apps/api/test/integration/events/**
- apps/api/test/integration/notifications/**
- docs/passation-MU/protection/WP05.md
role: implementer
---
# WP05 : Tests de l'API : caisses, recharges, versements, clôture

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `apps/api/test/support/conforming-ledger.ts` (WP04)
- `apps/api/test/integration/payouts/payout-fixtures.ts` et `payout-schedule.spec.ts` ; `closing/closing-world.ts` ; `royalty/royalty-fixtures.ts` ; `cash-sessions/method-fixtures.ts`
- SPEC §11.4 et ADR-413, ADR-397, ADR-420 : versement unique, résultat à deux

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Les suites d'argent décrivent le modèle unique : un seul versement au prestataire, préparé par le système, validé par la plateforme, résultat à deux. Aucun test ne prouve plus un comportement de l'ancien modèle.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP04 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T021 : Caisses, recharges, contre-passations

- `cash-sessions`, `topups`, `reversals`, `receipts`, `other-payments`, `reconciliation`, `psp-configurations` : montage conforme, option `fundsModel` retirée de `createCashWorld` et de `method-fixtures.ts`.
- Les suites paramétrées sur les deux modèles (`stale-count.spec.ts`, `topup-conversion.spec.ts`) gardent le seul modèle unique.

## Sous-tâche T022 : Versements

- `payout-batch`, `payout-confirm`, `payout-concurrency`, `payout-export`, `payout-guard-decision`, `payout-mixed-visibility`, `entitlements` montent un versement par bénéficiaire, propre à l'ancien modèle. Pour chaque test, demande : quelle règle protège-t-il ?
- Règle encore vivante (somme bornée au droit, exécution unique, IBAN masqué, export sous connexion récente, isolement) : réécris-la sur le versement unique ou sur un lot admis dans le modèle unique (`LEGAL`, `PLATFORM`). Règle morte : une ligne « disparue avec l'ancien modèle ».
- Ajoute les refus attendus : `ORGANIZER_ADMIN` sur les cinq opérations de versement, `OPERATOR_ADMIN` sur `confirmPayout`, une seule personne sur un résultat (FR-004). Ils doivent déjà passer pour un grand livre `PLATFORM` ; sinon, signale-le à WP09.

## Sous-tâche T023 : Clôture et redevance

- `closing/**`, `royalty/**`, `platform-conversion/**` : ordre d'ADR-309 inchangé ; `issuance_coverage` à zéro ; la redevance est liée au versement.
- Un événement ne passe `SETTLING` que si les comptes PSP sont virés ou rapprochés : lis `closing_new_conditions` avant de changer un montage.

## Sous-tâche T024 : Événements, configuration, notifications

- `events.spec.ts` vérifie aujourd'hui que la réponse porte `funds_model: 'PLATFORM'` : laisse cette attente à WP09, qui retire le champ ; signale la ligne.
- `cascade.spec.ts` compare colonnes et catalogue : ne change que ce qui concerne le montage.

## Sous-tâche T025 : Table et preuve

- `WP05.md` complet. Joue les dossiers du lot ; `*-concurrency` seules, en série.

## Definition of Done

- Suites des dossiers du lot vertes
- Chaque test de versement retiré a sa ligne et le test qui protège la règle
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- C'est le lot où une protection peut se perdre : le relecteur compare intitulé par intitulé avec `main`.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une règle de concurrence ou de plafond qui n'est plus testée sur le versement réel
- Un refus de rôle asserté seulement en unitaire
- Un test vert parce que l'objet n'existe pas (404) et non parce que le rôle est refusé (403)
