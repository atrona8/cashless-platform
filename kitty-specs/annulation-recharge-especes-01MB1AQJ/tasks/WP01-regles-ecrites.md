---
work_package_id: WP01
title: Règles écrites avant le code
dependencies: []
requirement_refs:
- C-001
- C-003
- C-004
- C-006
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/SPECIFICATION.md
create_intent: []
execution_mode: planning_artifact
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
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/spec.md`, `<M>/plan.md` ; SPEC §0.3, §3.4, §5.3, §6.3, §8.5, §11.2, §13.5, §18.5 ; ADR-421, 447, 448, 471 ; OP-N430, OP-N452

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

La SPEC dit la règle complète avant qu'une ligne de code la porte.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Aucune dépendance.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T001 : SPEC 1.10

- §5.3 : une recharge en espèces s'annule sous correction seulement ; ordre bonne recharge puis annulation ; inverse exact.
- §3.4 : caissier et superviseur distinct. §6.3 : frais et caution restent. §8.5 : ce n'est pas un remboursement.
- §11.2 : session ouverte, même terminal, comptage périmé. §13.5 : message au festivalier. §18.5 : validation sur place.
- §9 ou section des plafonds : une recharge annulée ne compte plus dans le plafond mensuel.
- Marque « à coder (mission RE) » ce que les lots suivants portent. Version 1.10 et ligne d'historique. Ne renumérote aucune section.

## Sous-tâche T002 : ADR-475

- Contexte, décisions du porteur du 29/12/2026, options écartées (`research.md`), conséquences. Modifie ADR-447 : la liste fermée gagne
  `TOPUP_CASH`, sous preuve. État « Acceptée » pour ce que le porteur a décidé. Complète l'index des ADR.
- Limite de preuve (plan, « Limite de la preuve en base ») : décris-la sans la minimiser ; acceptée par le porteur le
  29/12/2026, au même niveau que les validations sur place existantes (ADR-362).

## Sous-tâche T003 : Points ouverts

- OP-N454, N455, N456 (libellés dans `interfaces.md` §1) : risque, mission qui lève, condition de levée, bloquant ou non pour la production.
- OP-N452 et la première moitié d'OP-N430 : « levée par RE, à la fusion » ; ne les ferme pas encore. La seconde moitié reste ouverte.
- Dépôt public : aucune recette d'exploitation d'un défaut non corrigé.

## Definition of Done

- Chaque FR de `spec.md` se retrouve dans une section de la SPEC ; aucune phrase ancienne ne la contredit (recherche « ADR-447 »,
  « TOPUP_CASH », « se contre-passe », « remboursement »)
- Tests de documentation existants verts, sauf `consignation.spec.ts`, mis à jour par WP02
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- Une contradiction laissée dans la SPEC ferait foi contre le code.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une section qui dit encore qu'une recharge ne s'annule jamais
- Une règle inventée, absente des décisions du porteur
