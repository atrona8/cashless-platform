---
work_package_id: WP09
title: 'Back-office : résoudre une anomalie'
dependencies:
- WP08
requirement_refs:
- FR-006
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 20ff67069b565615ef9ec3f7ac2deb4edca9c635
created_at: '2026-12-27T22:23:09.758866+00:00'
subtasks:
- T040
- T041
- T042
- T043
phase: Phase 3 - Résolution et vendeurs
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/anomalies/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/anomalies/**
- apps/back-office/src/features/approvals/**
- apps/back-office/src/features/suspense-balance/**
- apps/back-office/src/server/bff/operations.ts
role: implementer
tags: []
tracker_refs: []
---
# WP09 : Back-office : résoudre une anomalie

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `features/psp-settlements/` : modèle d’une demande à deux ; règles d’écran de la fiche

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

L’administrateur du prestataire demande, suit et valide sans outil technique.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP08 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T040 : Demande

- Depuis l’anomalie : montant et partie débitée affichés, jamais saisis ; motif ; défaut du logiciel seulement pour un terminal de commerçant.

## Sous-tâche T041 : Suivi et validation

- Auteur informé qu’une autre personne doit valider ; message clair s’il n’existe qu’un administrateur ; échec expliqué.

## Sous-tâche T042 : Cinq langues

- fr, en, es, it, pt ; `npm run i18n:status -w @cashless/back-office`.

## Sous-tâche T043 : Vrai navigateur

- Parcours complet contre la vraie API, à 390 px et en grand écran.

## Definition of Done

- Jest du back-office vert
- Captures dans `docs/passation-AL/captures/`
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Un organisateur ou un commerçant ne voit pas l’action.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Double clic, retour arrière, reconnexion au milieu d’une demande (OP-N401)
