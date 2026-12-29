---
work_package_id: WP17
title: Activation à la première recharge
dependencies:
- WP02
requirement_refs:
- FR-028
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 858444c4fab1dc8066dc000faa65813315c2508b
created_at: '2026-12-26T17:45:36.889271+00:00'
subtasks:
- T073
- T074
- T075
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/topups/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/topups/**
- apps/api/src/media/lifecycle/**
- apps/api/test/integration/topups/**
role: implementer
tags: []
tracker_refs: []
---
# WP17 : Activation à la première recharge

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/plan.md` P12 ; SPEC §7.8 ; `activation.service.ts`, `desk-topup.service.ts`, `deposit.service.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Un bracelet remis s’active à sa première recharge au guichet, dans la même opération.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP02 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP17 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T073 : Tests qui échouent d’abord

- Mode admis : recharge et activation, ou aucune des deux ; mode non admis, caution à part, bracelet bloqué ou retiré : refus d’aujourd’hui.

## Sous-tâche T074 : Parcours

- Réutilise `activateMedia` (canal `FIRST_TOPUP`) dans la transaction ; ordre des verrous inchangé ; frais et caution prélevés sur le solde comme aujourd’hui.

## Sous-tâche T075 : Réponse

- `media_activated` ; rejeu idempotent identique.

## Definition of Done

- Suites recharges et bracelets vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** (espèces, bracelet).
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Deux recharges simultanées du même bracelet neuf
- Plafond dépassé après l’activation
