---
work_package_id: WP03
title: Contrat
dependencies:
- WP01
requirement_refs:
- FR-009
- FR-018
- FR-019
- C-002
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-annulation-recharge-especes-01MB1AQJ
base_commit: 4381090f2967c715deb89ea6f25a84966895cb4d
created_at: '2026-12-29T17:11:15.232065+00:00'
subtasks:
- T009
- T010
- T011
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/support/mission-re-operations.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- apps/api/test/support/mission-re-operations.ts
- apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts
- apps/api/test/integration/end-to-end/media-isolation.spec.ts
- apps/api/test/integration/end-to-end/configuration-isolation.spec.ts
- docs/07-api-reference.md
role: implementer
tags: []
tracker_refs: []
---
# WP03 : Contrat

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` (accepté par le porteur, limite du lot) ; `createDeskTopup` et `reversePayment` dans `openapi.yaml`

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

Le contrat porte les trois ajouts acceptés, et rien d'autre.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP01 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T009 : Deux opérations

- `correctDeskTopup` et `listCashTopupCorrections` : chemins, corps, réponses, refus et rôles de `contract-delta.md`. Reprends les
  en-têtes, l'idempotence, `x-roles` et les exemples de `createDeskTopup`. Montants entiers en chaîne ou nombre comme les voisins.
- `corrected_amount` : exigé avec `CORRECT`, interdit avec `CANCEL`. Le refus pour solde dit si une correction reste possible (FR-005),
  sans théorique de caisse ; utilise `detail`, sans code nouveau.

## Sous-tâche T010 : Liste des validations sur place

- Ajoute `correctDeskTopup` à l'énumération du jeton de validation et à ses descriptions. Une liste fermée élargie dans une **requête** est
  rétrocompatible ; si elle apparaît dans une réponse, signale-le.

## Sous-tâche T011 : Types, stabilité et balayages

- Types régénérés par l'outil (TypeScript et Dart), `node tools/contract-stability/check.mjs`, lint du contrat.
- `mission-re-operations.ts` : les deux opérations, pas encore servies, écartées des balayages sur le modèle de la mission AL.
- `07-api-reference.md` : deux lignes.

## Definition of Done

- Contrôle de stabilité vert : aucun retrait, aucun champ devenu obligatoire
- Typecheck de l'API et du back-office verts
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- Un ajout hors de la liste acceptée est refusé à la relecture.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un ancien client qui lit une réponse modifiée
- Une réponse qui laisse deviner le théorique de la caisse
