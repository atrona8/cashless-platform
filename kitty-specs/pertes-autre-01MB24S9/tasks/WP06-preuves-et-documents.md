---
work_package_id: WP06
title: Preuves et documents
dependencies:
- WP04
- WP05
requirement_refs:
- NFR-001
- NFR-002
- C-006
planning_base_branch: feat/pertes-autre
merge_target_branch: feat/pertes-autre
branch_strategy: Planning artifacts for this mission were generated on feat/pertes-autre. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/pertes-autre unless the human explicitly redirects the landing branch.
subtasks:
- T020
- T021
history:
- at: '2026-12-30T00:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/end-to-end/other-loss-journey.spec.ts
create_intent:
- apps/api/test/integration/end-to-end/other-loss-journey.spec.ts
- docs/passation-PE/preuves.md
- docs/passation-PE/relecture-humaine.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/test/integration/end-to-end/other-loss-journey.spec.ts
- docs/passation-PE/**
role: implementer
tags: []
tracker_refs: []
---
# WP06 : Preuves et documents

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-PE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- comptes rendus des lots ; `docs/passation-RE/{preuves,relecture-humaine}.md` comme modèles

`<M>` = `kitty-specs/pertes-autre-01MB24S9`.

## Objectif

La mission est prouvée de bout en bout et prête à relire par une personne.

## Branch Strategy

Planification et fusion finale : `feat/pertes-autre`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP04, WP05 : `bash <R>/docs/passation-PE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission pertes-autre-01MB24S9
```

## Sous-tâche T020 : Parcours complet

- Par HTTP seulement : achats au guichet, comptage, fermeture, import, perte groupée, annulation, rapprochement ; charge finale du payeur égale à
  l'argent jamais arrivé (SC-001), dans plusieurs ordres.

## Sous-tâche T021 : Preuves et relecture

- `preuves.md` : commandes, chiffres, ce qui n'est pas joué. `relecture-humaine.md` : fichiers d'argent et de droits, questions précises.
- Points ouverts et dette reportés dans `POINTS_OUVERTS.md`, `PRD.md` et `PROMPTS-A-ENVOYER.md`.

## Definition of Done

- Parcours vert ; chaque exigence reliée à un test nommé
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## À tenter de casser (relecture)

- Une preuve qui recopie le plan au lieu d'un résultat obtenu.
