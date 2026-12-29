---
work_package_id: WP11
title: 'Back-office : habilitations des vendeurs'
dependencies:
- WP09
- WP10
requirement_refs:
- FR-015
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T049
- T050
- T051
phase: Phase 3 - Résolution et vendeurs
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/vendors/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/vendors/**
- apps/back-office/src/features/merchant-space/**
role: implementer
tags: []
tracker_refs: []
---
# WP11 : Back-office : habilitations des vendeurs

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- Écran des vendeurs actuel ; règles d’écran de la fiche

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Le responsable du commerçant règle les points de vente de chaque vendeur.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP09, WP10 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T049 : Écran

- Choix « tous » ou « certains » ; au moins un point de vente si « certains » ; dit que désactiver le vendeur est l’autre voie.

## Sous-tâche T050 : Droits

- `MERCHANT_ADMIN` ; `ORGANIZER_ADMIN` pour un commerçant interne ; lecture seule pour les autres.

## Sous-tâche T051 : Langues et navigateur

- Cinq langues, vrai navigateur, 390 px.

## Definition of Done

- Jest du back-office vert
- Captures
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Aucun.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Point de vente supprimé pendant la saisie
