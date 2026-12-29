---
work_package_id: WP14
title: Notifications refusées conservées 30 jours
dependencies:
- WP01
- WP13
requirement_refs:
- FR-025
- NFR-004
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 8c6b6b041aabef0610d0e8b472ffa9db12d33c68
created_at: '2026-12-28T01:44:22.405515+00:00'
subtasks:
- T062
- T063
- T064
- T065
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/webhooks/
create_intent:
- packages/ledger-sql/migrations/0157_rejected_webhook_body.sql
- packages/ledger-sql/tests/tests_al_rejected_body.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0157_rejected_webhook_body.sql
- packages/ledger-sql/tests/tests_al_rejected_body.sql
- apps/api/src/webhooks/**
- apps/api/src/processes/maintenance.module.ts
- apps/api/test/integration/webhooks/**
role: implementer
tags: []
tracker_refs: []
---
# WP14 : Notifications refusées conservées 30 jours

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-435 ; `<M>/plan.md` P10 ; `webhook-rejections.ts`, `webhook-intake.service.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Le contenu d’une notification refusée se retrouve 30 jours, sans ouvrir de surface d’attaque.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP01, WP13 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP14 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T062 : Tests qui échouent d’abord

- Contenu coupé à 64 Ko ; ligne 1 001 du jour refusée en silence, compteur juste ; `cashless_app` ne lit pas ; purge à 30 jours ; réponse HTTP identique à aujourd’hui.

## Sous-tâche T063 : Base

- Table en octets, fonction d’écriture étroite, aucun droit de lecture à l’API ; plafond tenu sous concurrence.

## Sous-tâche T064 : Écriture

- Après la réponse de refus, sans la ralentir ni la changer ; une panne d’écriture ne rouvre jamais la route. En-têtes d’authentification jamais gardés.

## Sous-tâche T065 : Purge

- Tâche `maintenance` quotidienne, par lots.

## Definition of Done

- Tests de limite : taille, durée, plafond, lecture
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne.** Contenu envoyé par un inconnu : jamais interprété, jamais affiché.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Corps binaire, nul, géant ; 5 000 envois en rafale sur un compte inconnu
