---
work_package_id: WP01
title: Règles écrites avant le code
dependencies: []
requirement_refs:
- C-001
- C-003
- C-004
planning_base_branch: feat/pertes-autre
merge_target_branch: feat/pertes-autre
branch_strategy: Planning artifacts for this mission were generated on feat/pertes-autre. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/pertes-autre unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-pertes-autre-01MB24S9
base_commit: 6c551874b75d638457a207468a7c739286cc4951
created_at: '2026-12-30T00:23:03.297776+00:00'
subtasks:
- T001
- T002
- T003
history:
- at: '2026-12-30T00:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/SPECIFICATION.md
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- docs/SPECIFICATION.md
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
role: implementer
tags: []
tracker_refs: []
---
# WP01 : Règles écrites avant le code

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-PE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/plan.md`, `<M>/data-model.md` ; ADR-420, 426, 427, 447, 475 ; OP-N384, OP-N386

`<M>` = `kitty-specs/pertes-autre-01MB24S9`.

## Objectif

La SPEC dit la règle complète avant qu'une ligne de code la porte.

## Branch Strategy

Planification et fusion finale : `feat/pertes-autre`. Le worktree de la lane est attribué d'après `lanes.json`.
Aucune dépendance.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission pertes-autre-01MB24S9
```

## Sous-tâche T001 : SPEC 1.11

- Ligne de version, puis §3.4 (deux actions, leurs rôles, leurs bornes), §5.3 et §5.4 (annulation d'une perte « Autre », seule ouverture de la
  liste fermée ; un `ADJUSTMENT` groupé), §8.5 (l'échéance de la photo tombe à l'annulation), §11.3 (règle complète, formule, exemple
  chiffré du plan), §12.1 (statuts `LIVE`, `RECONCILING`, `SETTLING`), §13.5 (durée de la photo).
- Retire « À coder par la mission PE » d'ADR-427 en §11.3 et réécris la phrase d'ADR-420 sur l'argent arrivé après une perte.

## Sous-tâche T002 : ADR-477

- Statut : décisions du porteur des 23/12/2026 et 29/12/2026 (demande groupée, ajouts limités au contrat). Contexte, décision, options
  écartées, risques, tests de borne, « Avant la fusion : relecture par une personne ».
- Note de renvoi dans ADR-420, 426, 427 et 447, sans réécrire leur texte.

## Sous-tâche T003 : Points ouverts

- OP-N384 et OP-N386 : « réglé par PE, à lever à la fusion ». Nouveaux points à partir d'OP-N468 : un achat dont le payeur a déjà tout supporté
  à la fermeture reste dans la liste des écarts ; une perte écrite après le versement unique (vérifie `0162` et ADR-444 : si rien ne la
  compense, dis-le).

## Definition of Done

- Aucune contradiction restante : cherche `perte`, `OTHER_PAYMENT_LOSS`, `ADR-447`, `REVERSAL` dans la SPEC
- `npx jest test/unit test/integration/invariants-cloture/consignation.spec.ts` vert
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## À tenter de casser (relecture)

- Une phrase qui laisse croire qu'un autre `ADJUSTMENT` s'annule.
- Un chiffre d'exemple faux : refais les calculs.
