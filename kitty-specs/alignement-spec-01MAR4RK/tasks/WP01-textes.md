---
work_package_id: WP01
title: Textes de la SPEC, décisions et points ouverts
dependencies: []
requirement_refs:
- FR-001
- FR-002
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - Fondations
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: []
execution_mode: planning_artifact
model: sonnet
owned_files:
- docs/SPECIFICATION.md
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
- docs/sync_protocol.md
role: implementer
tags: []
tracker_refs: []
---
# WP01 : Textes de la SPEC, décisions et points ouverts

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/revalidation.md` (décisions, lignes « texte ») ; `<M>/interfaces.md` §2
- Inventaire de RS : constat complet de chaque ligne AL

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

La SPEC dit vrai là où le code est juste, et chaque alignement qui affaiblit la sécurité a son ADR et son point ouvert avant le code.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T001 : Corriger les textes

- AL-032 (niveaux de `spend_order`), AL-044 (déclencheur `account_merchant_hot` : `MERCHANT` seul), AL-045, AL-050, AL-073 (`plt:`), AL-079, AL-087 (`ISSUANCE_COVERAGE_GAP`, compte des types), AL-098 (`PHONE_CHANGE`), AL-101 (ADR-39).
- Vérifie chaque constat dans le code avant de corriger ; relis AL-043 et AL-060, déjà traitées. Chaque phrase corrigée cite son ADR et ADR-411.

## Sous-tâche T002 : AL-062 et AL-055

- §8.1 et §8.2 : pas de guichet de recharge sur iOS (ADR-437). AL-055 : texte inchangé, renvoi noté dans l’ADR.

## Sous-tâche T003 : Écrire ADR-433 à ADR-439

- Contenu : `<M>/interfaces.md` §2 et `<M>/revalidation.md`. Pour ADR-433 à 436 : contexte, décision, risque, bornes, test de limite nommé, mission, condition de levée.
- ADR-435 dit que le porteur a retenu 64 Ko et 30 jours contre la recommandation (16 Ko, 7 jours).

## Sous-tâche T004 : Écrire OP-N407 à OP-N411

- Tableau et fiche. OP-N185 : levé en partie, liste des dix types restants. OP-N227, OP-N307, OP-N405 : « à lever par AL », pas « levé ».

## Sous-tâche T005 : Version de la SPEC

- Journal : 1.6, mission AL. Règles nouvelles marquées « à coder (AL) » ; WP19 retirera la marque.

## Definition of Done

- Tests qui lisent ces documents verts (`consignation*.spec.ts`)
- Aucune règle changée hors des décisions du porteur
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- La PR #86 utilise les mêmes numéros d’ADR et d’OP : ceux de `main` font foi. Ne touche pas à sa branche.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Un ADR qui promet plus ou moins que la décision du porteur
- Une ligne « texte » de `revalidation.md` oubliée
