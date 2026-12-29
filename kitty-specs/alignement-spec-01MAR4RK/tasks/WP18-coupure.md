---
work_package_id: WP18
title: 'Essai de coupure : 10 terminaux, 30 minutes'
dependencies:
- WP08
requirement_refs:
- FR-029
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: ddde07a7af745349bf27666e8202076f4fadfd3c
created_at: '2026-12-27T22:23:14.444631+00:00'
subtasks:
- T076
- T077
- T078
- T079
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/offline-outage/
create_intent:
- apps/api/test/integration/offline-outage/outage.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/test/integration/offline-outage/**
role: implementer
tags: []
tracker_refs: []
---
# WP18 : Essai de coupure : 10 terminaux, 30 minutes

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `offline-journey.spec.ts`, `offline-concurrency.spec.ts` ; `<M>/plan.md` P14

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Preuve automatique qu’une longue coupure ne perd ni ne double rien.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP08 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP18 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T076 : Scénario

- 10 terminaux, ventes et annulations datées sur 30 minutes simulées, portefeuilles partagés pour provoquer des dépassements.

## Sous-tâche T077 : Synchronisation

- En parallèle, avec lots rejoués et désordonnés.

## Sous-tâche T078 : Contrôles

- Zéro doublon ; `S-ATTENTE` = somme des dépassements = somme des anomalies ; un écart résolu par WP08 ramène à zéro.

## Sous-tâche T079 : Durée

- Une minute au plus, sans réduire le nombre de terminaux ni de contrôles ; sinon découper en parts.

## Definition of Done

- Trois passages verts de suite
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Un défaut trouvé se signale ; il ne se contourne pas dans le test.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Retire un contrôle d’unicité : l’essai doit rougir
