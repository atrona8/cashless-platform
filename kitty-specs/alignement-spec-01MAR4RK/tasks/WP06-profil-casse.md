---
work_package_id: WP06
title: Profil jamais rétroactif, comptes PSP, casse
dependencies:
- WP05
requirement_refs:
- FR-009
- FR-010
- FR-011
- FR-012
- NFR-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: a76536d08fb6f6695194f03d888c50152ff5fbad
created_at: '2026-12-26T17:54:43.353999+00:00'
subtasks:
- T025
- T026
- T027
- T028
- T029
phase: Phase 2 - Base et argent
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/ledger/builders/closing/
create_intent:
- packages/ledger-sql/migrations/0153_jurisdiction_and_psp_side.sql
- packages/ledger-sql/tests/tests_al_jurisdiction_psp.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0153_jurisdiction_and_psp_side.sql
- packages/ledger-sql/tests/tests_al_jurisdiction_psp.sql
- apps/api/src/configuration/jurisdiction.service.ts
- apps/api/src/ledger/builders/closing/**
- apps/api/src/ledger/status-matrix.ts
- apps/api/src/closing/**
- apps/api/test/unit/ledger/**
role: implementer
tags: []
tracker_refs: []
---
# WP06 : Profil jamais rétroactif, comptes PSP, casse

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/revalidation.md` AL-022, 042, 047, 080 ; `open_psp_accounts`, `hot_account_side_check`, `ops_ledger_controls`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

La casse suit le contrat, un profil ne change pas le passé et un compte PSP du mauvais côté se voit.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP05 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T025 : Tests qui échouent d’abord

- Profil daté d’hier refusé (API et base) ; compte PSP inversé signalé ; casse `OPERATOR` à 30 % partagée, somme conservée, arrondi en vigueur ; casse au guichet refusée en `SETTLING`.

## Sous-tâche T026 : Profil

- Déclencheur et service : `valid_from` ≥ date UTC du jour. Les profils semés par les migrations restent valables.

## Sous-tâche T027 : Comptes PSP

- `allow_negative = false` à la création et sur l’existant ; le compte est chaud : l’alerte remplace le refus. Vérifie qu’une contestation après virement ne crée pas de fausse alerte ; sinon signale.

## Sous-tâche T028 : Casse

- Constructeur **et** calculateur : même partage pour `OPERATOR` et `ORGANIZER`. Le commentaire « décision du porteur » part (ADR-438).

## Sous-tâche T029 : Guichet en règlement

- Retire `COUNTER_BREAKAGE_KEY` de `SETTLING`. La restitution d’un bracelet déjà vidé doit encore passer.

## Definition of Done

- Clôture complète verte pour chaque destination de casse
- Scénario : tout montant changé est expliqué
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : `backoffice.ts`, `breakage.ts`, migration.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Part à 0 % et à 100 %, total de 1 franc
- Restitution au moment exact du passage en `SETTLING`
