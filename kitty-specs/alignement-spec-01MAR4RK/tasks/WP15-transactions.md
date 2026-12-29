---
work_package_id: WP15
title: Transactions longues coupées
dependencies:
- WP01
- WP14
requirement_refs:
- FR-026
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 20ac3984d8d2d5368617a3807ea1c4af4ce1b997
created_at: '2026-12-28T10:13:24.207609+00:00'
subtasks:
- T066
- T067
- T068
- T069
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/processes/controls/
create_intent:
- packages/ledger-sql/migrations/0158_terminate_long_transactions.sql
- packages/ledger-sql/tests/tests_al_terminate.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0158_terminate_long_transactions.sql
- packages/ledger-sql/tests/tests_al_terminate.sql
- apps/api/src/processes/controls/**
- apps/api/test/integration/controls/**
role: implementer
tags: []
tracker_refs: []
---
# WP15 : Transactions longues coupées

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-436 ; `<M>/plan.md` P11 ; `ops_long_transactions` (`0087`) ; rôles à `transaction_timeout` dans `roles.sql` et `post-roles.sql`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

La surveillance coupe les sessions applicatives de plus de 60 s, et elles seules.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP01, WP14 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP15 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T066 : Tests qui échouent d’abord

- Session applicative longue coupée ; propriétaire, migration, sauvegarde, scellement et rôle inconnu signalés seulement ; jamais la session de la fonction.

## Sous-tâche T067 : Fonction

- `SECURITY DEFINER`, liste fixe, durée minimale non réglable par l’appelant, base courante seulement ; revérifie tout juste avant de couper. Droit au seul rôle de surveillance.

## Sous-tâche T068 : Travail

- Coupe puis alerte, avec ce qui a été coupé ; jamais le texte d’une requête.

## Sous-tâche T069 : Test de limite

- Compare la liste aux rôles qui ont `transaction_timeout = 60s`.

## Definition of Done

- Suites `processes/controls` vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne.** Si un droit de superutilisateur est nécessaire : arrête et signale.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Session qui se termine entre la lecture et la coupure
- Rôle au nom proche de la liste
