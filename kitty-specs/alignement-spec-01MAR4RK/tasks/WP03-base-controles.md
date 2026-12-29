---
work_package_id: WP03
title: 'Base : identification, hiérarchie, actions, émetteur du grand livre'
dependencies:
- WP01
requirement_refs:
- FR-016
- FR-018
- FR-021
- C-003
- C-004
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: f92febb982dc2c943a60d88731614c0825054b2a
created_at: '2026-12-26T15:26:39.251270+00:00'
subtasks:
- T011
- T012
- T013
- T014
- T015
phase: Phase 2 - Base et argent
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0150_identity_and_party_guards.sql
create_intent:
- packages/ledger-sql/migrations/0150_identity_and_party_guards.sql
- packages/ledger-sql/tests/tests_al_identity_guards.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0150_identity_and_party_guards.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/tests/tests_al_identity_guards.sql
- packages/ledger-sql/tests/tests_execute_grants.sql
- apps/api/src/kyc/**
- apps/api/test/integration/kyc/**
role: implementer
tags: []
tracker_refs: []
---
# WP03 : Base : identification, hiérarchie, actions, émetteur du grand livre

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §1
- Définitions réelles (`pg_get_functiondef`) de `create_kyc_verification`, `revoke_kyc_verification`, `wallet_topup_headroom`, `ledger_platform_holder_guard`
- `apps/api/src/kyc/kyc-revocation-action.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Ces contrôles tiennent même par une écriture directe en base sous `cashless_app`.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP01 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T011 : Tests qui échouent d’abord

- Agent sans téléphone (`CL061`), révocation sans demande approuvée, plafond sans date (`CL001`), commerçant dont le parent est un prestataire, grand livre émis par l’organisateur, action `APP_PSP_SELECTION`.

## Sous-tâche T012 : Identification

- `create_kyc_verification` refuse aussi un téléphone NULL. `revoke_kyc_verification` reçoit la demande et la relit : action, client, `APPROVED`, auteur et valideur distincts. L’ancienne signature disparaît avec son droit. `wallet_topup_headroom` refuse NULL.

## Sous-tâche T013 : Hiérarchie et actions

- Déclencheur sur `party` : parent d’un `MERCHANT` = `ORGANIZER` du même prestataire ; NULL reste admis (constat de `0128`), à noter. `CHECK` des actions identique au contrat, avec un test qui compare les deux listes.

## Sous-tâche T014 : Émetteur (OP-N405)

- Étends la garde de `0146` à `ledger.issuer_id` ; supprime `event.issuer` après avoir prouvé que plus rien ne le lit.

## Sous-tâche T015 : Droits, mutations, schéma

- Droits dans `post-roles.sql`, mutations au premier plan, `schema_consolide.sql` régénéré.

## Definition of Done

- Suites KYC, plateforme et droits vertes
- Une mutation vérifiée par contrôle
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : migration et droits.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Une demande de révocation d’un autre client, d’un autre prestataire, ou déjà utilisée
- Un parent changé par `UPDATE` après la création
