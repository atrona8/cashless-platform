---
work_package_id: WP05
title: Frais appliqués ou refusés, version et règle gardées
dependencies: []
requirement_refs:
- FR-007
- FR-008
- NFR-001
- C-003
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 9f1273d44d5663d091c251c7e1381f2b5c5356c4
created_at: '2026-12-26T15:14:43.843973+00:00'
subtasks:
- T020
- T021
- T022
- T023
- T024
phase: Phase 2 - Base et argent
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/organization/tenant/
create_intent:
- packages/ledger-sql/migrations/0152_fee_and_config_version.sql
- packages/ledger-sql/tests/tests_al_config_version.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0152_fee_and_config_version.sql
- packages/ledger-sql/tests/tests_al_config_version.sql
- apps/api/src/organization/tenant/**
- apps/api/src/organization/platform/platform.dto.ts
- apps/api/src/organization/platform/operators.service.ts
- apps/api/src/events/participations/participation-approval-actions.ts
- apps/api/src/configuration/sql-config-resolver.ts
- apps/api/src/ledger/db/**
- apps/api/test/integration/organization/**
role: implementer
tags: []
tracker_refs: []
---
# WP05 : Frais appliqués ou refusés, version et règle gardées

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/plan.md` P13
- `sql-config-resolver.ts` (ce que le moteur lit), `platform.dto.ts`, `operators.service.ts`, `fee-rules.service.ts`, `participation-approval-actions.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Une règle de frais acceptée est toujours appliquée. Toute vente et recharge garde sa version, toute ligne de frais sa règle.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T020 : Tests qui échouent d’abord

- Parcours de toutes les combinaisons (portée, base, déclencheur, taxe) : refusée en 422, ou visible dans une écriture.

## Sous-tâche T021 : Refus partagé

- Une seule fonction, déduite de ce que le moteur applique, appelée par les deux services **et** par la voie d’approbation `FEE_RULE_CHANGE`. Les règles déjà enregistrées restent lisibles.

## Sous-tâche T022 : Version de configuration

- Contrainte pour les nouvelles ventes et recharges, toutes sources comprises (hors ligne, PSP). Si un événement n’a pas de version, la créer à l’ouverture plutôt que laisser NULL : décris le choix.

## Sous-tâche T023 : Règle de frais

- `posting.fee_rule_id` exigé sur les lignes de frais ; les montages de test passent par l’aide commune.

## Sous-tâche T024 : Preuve

- Scénario de référence inchangé, mutations, `schema_consolide.sql`.

## Definition of Done

- Scénario de référence identique
- Aucune combinaison sans issue
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** (écritures). Un test qui écrit à la main se corrige par son montage, jamais en affaiblissant la règle.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Une règle rendue inapplicable par `replaceFeeRule`
- Une vente hors ligne antérieure à la première version
