---
work_package_id: WP02
title: 'Contrat d’API : liste acceptée, QR de 60 s'
dependencies: []
requirement_refs:
- FR-022
- FR-023
- FR-031
- C-002
- C-008
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 5e03ecb5ea0128a7fd78e9ac1d73533170bda249
created_at: '2026-12-26T15:14:39.298315+00:00'
subtasks:
- T006
- T007
- T008
- T009
- T010
phase: Phase 1 - Fondations
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/support/mission-al-operations.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/**
- tools/contract-stability/**
- apps/api/src/payment-requests/**
- apps/api/test/support/mission-al-operations.ts
- docs/notes/**
role: implementer
tags: []
tracker_refs: []
---
# WP02 : Contrat d’API : liste acceptée, QR de 60 s

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` : seule source
- Commit du contrat de MU (`git log --oneline -- packages/contracts/openapi.yaml`) : forme à suivre

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Le contrat porte exactement la liste acceptée ; un QR dure toujours 60 s.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T006 : R1 et contrôle du serveur

- `ttl_seconds` : `minimum = maximum = 60`. `payment-request.dto.ts` refuse toute autre valeur en 422. Test d’abord : 300 et 15 refusés, 60 et absent acceptés.

## Sous-tâche T007 : Étiquettes E1 à E3

- La sécurité des routes ne change pas : prouve que la signature des webhooks reste vérifiée.

## Sous-tâche T008 : Ajouts A1 à A10

- Forme et refus de la liste ; descriptions en français ; exemples ; `401 REAUTH_REQUIRED` là où la reconnexion est exigée.

## Sous-tâche T009 : Génération et témoin

- Types TypeScript et Dart, `contract-baseline.json` avec la décision. Écart avec `main` identique, ligne à ligne, à la liste.

## Sous-tâche T010 : Note aux équipes

- `docs/notes/` : note terminal et note festivalier, **non envoyées**. Le QR est en tête : c’est le seul changement qui peut casser un client.

## Definition of Done

- Contrat, types, témoin et tests du contrat verts
- Rouge attendu : opérations sans route jusqu’à leur lot, nommées dans la note de lane
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Un ajout qui manque à un lot se signale ; il ne s’ajoute pas ici sans le porteur.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Un changement hors liste, même de description normative
- Une valeur de `ttl_seconds` en texte, décimale ou nulle
