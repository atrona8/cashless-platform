---
work_package_id: WP19
title: Registre, preuves et documents
dependencies:
- WP03
- WP04
- WP05
- WP06
- WP09
- WP11
- WP12
- WP15
- WP16
- WP17
- WP18
- WP20
- WP21
- WP22
- WP23
requirement_refs:
- FR-030
- NFR-002
- NFR-005
- C-006
- C-007
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T080
- T081
- T082
- T083
- T084
phase: Phase 5 - Clôture
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/passation-AL/
create_intent:
- docs/registre-regles-tests.md
- docs/passation-AL/preuves.md
- docs/passation-AL/relecture-humaine.md
execution_mode: code_change
model: sonnet
owned_files:
- docs/passation-AL/**
- docs/registre-regles-tests.md
- packages/ledger-sql/schema_consolide.sql
- PRD.md
- PROMPTS-A-ENVOYER.md
- docs/07-api-reference.md
- tools/demo-data/**
role: implementer
tags: []
tracker_refs: []
---
# WP19 : Registre, preuves et documents

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/revalidation.md`, `<M>/spec.md` (SC-001 à SC-007) ; `docs/passation-MU/preuves.md` : forme

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Chaque ligne de l’inventaire a son issue et son test ; les documents disent l’état réel.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP03, WP04, WP05, WP06, WP09, WP11, WP12, WP15, WP16, WP17, WP18 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP19 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T080 : Registre

- Règle, section de la SPEC, test : une ligne par AL traitée ; un test échoue si le fichier cité n’existe plus.

## Sous-tâche T081 : Preuves

- SC-001 à SC-007, un à un ; latence avant et après.

## Sous-tâche T082 : Relecture humaine

- Liste exacte des fichiers d’argent, de droits et de clés, avec le point sensible de chacun.

## Sous-tâche T083 : Documents

- Marques « à coder (AL) » retirées ; points ouverts levés avec leur test ; PRD, PROMPTS, référence d’API ; OP-N185 : ce qui reste et pour qui.

## Sous-tâche T084 : Schéma et démonstration

- `schema_consolide.sql` régénéré ; base de démo jetable produite depuis zéro. Jamais les ports 5434 et 5435.

## Definition of Done

- 0 ligne « à faire » restante dans `revalidation.md`
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Une preuve manquante se dit ; elle ne s’invente pas.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Un test du registre qui passe encore quand la règle est retirée
