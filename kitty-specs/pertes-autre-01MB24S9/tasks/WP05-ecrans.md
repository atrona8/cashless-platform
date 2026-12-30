---
work_package_id: WP05
title: Écrans du back-office
dependencies:
- WP03
requirement_refs:
- FR-002
- FR-014
- NFR-003
planning_base_branch: feat/pertes-autre
merge_target_branch: feat/pertes-autre
branch_strategy: Planning artifacts for this mission were generated on feat/pertes-autre. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/pertes-autre unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-pertes-autre-01MB24S9
base_commit: 8c1b5c6fc00ac96191461e16046679a73b689c59
created_at: '2026-12-30T01:12:27.712623+00:00'
subtasks:
- T017
- T018
- T019
history:
- at: '2026-12-30T00:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/finance/
create_intent:
- apps/back-office/test/ui/finance/other-payment-losses.test.tsx
- apps/back-office/test/ui/field-inventory/wpPE05.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/finance/**
- apps/back-office/src/features/approvals/**
- apps/back-office/test/ui/finance/other-payments.test.tsx
- apps/back-office/test/ui/finance/other-payment-losses.test.tsx
- apps/back-office/test/ui/field-inventory/wpPE05.json
role: implementer
tags: []
tracker_refs: []
---
# WP05 : Écrans du back-office

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-PE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` ; `other-payment-gaps.tsx`, `loss-request-panel.tsx`, `approvals/{action-roles,effects,approvals-screen}`

`<M>` = `kitty-specs/pertes-autre-01MB24S9`.

## Objectif

L'administrateur voit la voie possible de chaque achat, demande une perte groupée ou une annulation, et comprend chaque refus.

## Branch Strategy

Planification et fusion finale : `feat/pertes-autre`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP03 : `bash <R>/docs/passation-PE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission pertes-autre-01MB24S9
```

## Sous-tâche T017 : Écarts

- Selon `loss_mode` : bouton de perte simple, bouton de perte groupée, ou une phrase courte disant pourquoi aucune perte n'est possible.
- Panneau groupé : moyen, caisse, nombre d'achats et montant affichés, jamais saisis ; motif seul à écrire.

## Sous-tâche T018 : Pertes en vigueur

- Tableau sous les écarts : date, moyen, montant, simple ou groupée, achats couverts, motif, bouton « Annuler la perte ». Le panneau dit que la perte
  entière s'annule et que les achats redeviennent des écarts.

## Sous-tâche T019 : Approbations et langues

- Rôles, effets et libellés des deux actions ; le détail d'une demande groupée montre montant et nombre d'achats, pas une liste d'identifiants.
- Cinq langues ; vérification dans un vrai navigateur à 390 px et en grand, si un serveur de test local est possible sans toucher aux ports du porteur.

## Definition of Done

- Tests du back-office, lint et typecheck verts ; `i18n:status` sans clé manquante
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## À tenter de casser (relecture)

- Un bouton montré à un rôle qui recevra `403`.
- Un double clic qui envoie deux demandes.
