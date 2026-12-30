---
work_package_id: WP03
title: Contrat
dependencies:
- WP01
requirement_refs:
- C-002
planning_base_branch: feat/pertes-autre
merge_target_branch: feat/pertes-autre
branch_strategy: Planning artifacts for this mission were generated on feat/pertes-autre. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/pertes-autre unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-pertes-autre-01MB24S9
base_commit: 37ecb441a7799c3d325f8720373919cd8d274bd4
created_at: '2026-12-30T00:32:53.521904+00:00'
subtasks:
- T009
- T010
- T011
history:
- at: '2026-12-30T00:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/support/mission-pe-operations.ts
- apps/api/test/unit/contracts/mission-pe-contract.spec.ts
- apps/api/test/unit/contracts/mission-pe-contract.json
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/**
- tools/contract-stability/**
- apps/api/test/support/mission-pe-operations.ts
- apps/api/test/unit/contracts/mission-pe-contract.spec.ts
- apps/api/test/unit/contracts/mission-pe-contract.json
role: implementer
tags: []
tracker_refs: []
---
# WP03 : Contrat

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-PE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` ; `kitty-specs/annulation-recharge-especes-01MB1AQJ/tasks/WP03-contrat.md` et son résultat (`mission-re-contract.spec.ts`, `mission-re-operations.ts`), à prendre comme modèle

`<M>` = `kitty-specs/pertes-autre-01MB24S9`.

## Objectif

Le contrat porte les cinq ajouts de la liste, et rien d'autre.

## Branch Strategy

Planification et fusion finale : `feat/pertes-autre`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP01 : `bash <R>/docs/passation-PE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission pertes-autre-01MB24S9
```

## Sous-tâche T009 : Trois opérations et champs facultatifs

- `openapi.yaml` : style, pagination et réponses des opérations voisines. Corps `additionalProperties: false`. Descriptions courtes, en français.
- Description de `requestOtherPaymentLoss` : le refus quand d'autres achats restent. Description d'`ApprovalAction` : les deux actions.

## Sous-tâche T010 : Types, stabilité et balayages

- Types TypeScript et Dart régénérés, `x-roles` appliqué, référence de stabilité mise à jour avec la ligne de commit
  « Décision du porteur : 29/12/2026 ADR-477 ».
- `mission-pe-operations.ts` et exclusions des balayages (isolement, rôles, routes servies) comme pour RE.

## Sous-tâche T011 : Test de bornage

- `mission-pe-contract.spec.ts` : le contrat moins ces cinq ajouts est identique à celui de RE ; rôles exacts des trois opérations.

## Definition of Done

- Contrôles du contrat, lint, typecheck global et `test/unit` verts
- Jest du back-office vert (clés d'action connues, langues)
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## À tenter de casser (relecture)

- Un champ rendu obligatoire dans une réponse existante.
- Une donnée du payeur ou un nom de personne dans `OtherPaymentLoss`.
