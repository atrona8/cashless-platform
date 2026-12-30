---
work_package_id: WP08
title: Preuves de bout en bout et documents
dependencies:
- WP01
- WP04
- WP05
- WP06
- WP07
requirement_refs:
- FR-013
- FR-016
- NFR-001
- NFR-002
- NFR-003
- NFR-004
- C-006
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
subtasks:
- T029
- T030
- T031
- T032
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/end-to-end/cash-correction-journey.spec.ts
create_intent:
- apps/api/test/integration/end-to-end/cash-correction-journey.spec.ts
- docs/passation-RE/preuves.md
- docs/passation-RE/relecture-humaine.md
- docs/passation-RE/note-equipes-applications.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/test/integration/end-to-end/cash-correction-journey.spec.ts
- docs/passation-RE/preuves.md
- docs/passation-RE/relecture-humaine.md
- docs/passation-RE/note-equipes-applications.md
role: implementer
tags: []
tracker_refs: []
---
# WP08 : Preuves de bout en bout et documents

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/quickstart.md` ; comptes rendus des lots précédents

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

La mission est prouvée d'un bout à l'autre et transmise.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP01, WP04, WP05, WP06, WP07 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T029 : Parcours complet

- Ouverture de caisse, première recharge fausse, achat, correction, comptage périmé, nouveau comptage, fermeture sans écart (SC-002), message
  en file, historique, liste, clôture de l'événement et frais du partenaire. `mission-re-operations.ts` vide, puis supprimée.

## Sous-tâche T030 : Mesures finales

- NFR-001 à 004 : chiffres, machine, base de comparaison `aa710b749` mesurée dans la même séance. Un seuil manqué se dit.

## Sous-tâche T031 : Documents et note aux équipes

- `preuves.md` : chaque FR, NFR et SC avec son test. Note aux équipes du terminal et de l'application : écran attendu, appels, refus à
  afficher ; non envoyée. Marques « à coder (mission RE) » de la SPEC retirées pour ce qui est livré.

## Sous-tâche T032 : Relecture humaine

- `relecture-humaine.md` : fichiers à relire par une personne, questions précises, commandes pour vérifier ; état « à relire ».

## Definition of Done

- Aucun FR sans preuve ; les points ouverts disent l'état réel
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- Une preuve annoncée sans test est un constat bloquant.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un critère prouvé par un test qui passerait encore sans le code
