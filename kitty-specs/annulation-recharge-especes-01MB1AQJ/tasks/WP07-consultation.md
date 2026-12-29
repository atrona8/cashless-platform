---
work_package_id: WP07
title: Liste des corrections
dependencies:
- WP02
- WP03
requirement_refs:
- FR-018
- NFR-005
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
subtasks:
- T026
- T027
- T028
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/cash-topup-corrections/
create_intent:
- apps/api/src/topups/cash-corrections-list/cash-corrections-list.service.ts
- apps/api/test/integration/topups/corrections-list.spec.ts
- apps/back-office/src/features/cash-topup-corrections/cash-topup-corrections-screen.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/topups/cash-corrections-list/**
- apps/api/test/integration/topups/corrections-list.spec.ts
- apps/back-office/src/features/cash-topup-corrections/**
role: implementer
tags: []
tracker_refs: []
---
# WP07 : Liste des corrections

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` §2 ; `apps/back-office/src/features/sale-reversal-requests/` (modèle d'écran)

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

Un superviseur ou l'administrateur de l'organisateur voit qui a corrigé quoi, et qui l'a validé.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02, WP03 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T026 : Route de lecture

- `listCashTopupCorrections` : filtres caissier, superviseur, période ; pages ; rôles et portée de l'événement. Retire l'opération de
  `mission-re-operations.ts` et écris ses cas d'isolement et de rôles.

## Sous-tâche T027 : Écran

- Tableau : date, caissier, superviseur, ancien et nouveau montant, motif ; filtres ; états vide, chargement et erreur ; 390 px. Entrée de
  menu au même endroit que les écrans de caisse, selon le menu en 7 thèmes (retouche hors carte prévue). Aucun théorique de caisse, aucun téléphone de festivalier.

## Sous-tâche T028 : Langues et accès

- Cinq langues sans clé manquante (`npm run i18n:status -w @cashless/back-office`). Vérification dans un vrai navigateur, captures dans le
  scratchpad. Jest du back-office complet.

## Definition of Done

- Un caissier reçoit un refus ; un superviseur d'un autre événement aussi
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- Données de personnel : seulement les noms déjà visibles de ces rôles.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Filtre sur une personne d'un autre partenaire ; page au-delà de la fin
