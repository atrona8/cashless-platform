---
work_package_id: WP16
title: Relevé par article et par taux
dependencies:
- WP02
- WP13
requirement_refs:
- FR-027
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T070
- T071
- T072
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/statements/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/statements/**
- apps/api/test/integration/statements/**
- apps/back-office/src/features/merchant-payouts/**
role: implementer
tags: []
tracker_refs: []
---
# WP16 : Relevé par article et par taux

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` A6 ; `party-statement-scope.ts` ; `sale_line`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Le commerçant lit ses ventes par article et par taux, en JSON, en CSV et à l’écran.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP02, WP13 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP16 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T070 : Tests qui échouent d’abord

- Total égal aux ventes détaillées, annulations déduites ; autre commerçant `403` ou `404` comme le relevé actuel ; vente sans détail comptée à part.

## Sous-tâche T071 : Lecture

- Agrégat en base, montants exacts, index vérifié ; mêmes droits que `getPartyStatement` par la même fonction.

## Sous-tâche T072 : CSV et écran

- Cellules protégées contre les formules ; cinq langues ; vrai navigateur.

## Definition of Done

- Suites `statements` vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Lecture seule, aucune écriture.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Article renommé ou changé de taux en cours d’événement ; nom commençant par `=`
