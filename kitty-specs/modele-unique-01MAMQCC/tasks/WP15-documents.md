---
work_package_id: WP15
title: Documents
dependencies:
- WP14
requirement_refs:
- FR-019
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: 4d9c688aba1815e126cd1087bfe3a10f168a0569
created_at: '2026-12-25T23:35:11.195164+00:00'
subtasks:
- T075
- T076
- T077
- T078
- T079
phase: Phase 5 - Fermeture
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- docs/SPECIFICATION.md
- docs/POINTS_OUVERTS.md
- docs/DECISIONS_ADR.md
- docs/01-product-overview.md
- docs/02-use-case-diagram.md
- docs/03-context-diagram.md
- docs/04-architecture-diagram.md
- docs/05-sequence-diagrams.md
- docs/07-api-reference.md
- docs/09-class-diagram.md
- PRD.md
- PROMPTS-A-ENVOYER.md
role: implementer
---
# WP15 : Documents

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- SPEC §3.4, §4.4, §5.2 à §5.4, §5.8, §11.3, §11.4, §12.1, §16 et glossaire ; `git grep -nE 'LEGACY|funds_model' docs/SPECIFICATION.md`
- ADR-397, ADR-400, ADR-407, ADR-428, ADR-429 ; OP-N236, OP-N237, OP-N378, OP-N387
- `docs/passation-MU/preuves.md`

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

La première source décrit le système réel : un seul modèle, le virement PSP en service, l'ancien modèle comme historique.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP14 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP15 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T075 : Spécification

- Retire les cas `LEGACY` des règles ; une phrase d'historique en §4.4. Écris le virement PSP : rôles, deux personnes, refus, statuts admis, unicité de la référence, accès de la plateforme borné. Schéma consolidé : §0.2 et §0.3.
- Retire « à coder » seulement pour ce qui est codé et prouvé. Ligne de version.

## Sous-tâche T076 : Décisions et points ouverts

- ADR-407, ADR-400, ADR-428, ADR-429 : « codée par MU ». ADR-397 : l'écart de l'ancien modèle est levé. OP-N387 levé, avec sa preuve. OP-N237 : le virement PSP est servi ; le passage en créance et la configuration PSP restent ouverts.
- ADR-430 (accès de la plateforme à la seule demande `PSP_SETTLEMENT`) : « codée par MU », test cité. OP-N388 ne se lève qu'après la relecture par une personne. Les ADR passés ne se réécrivent pas.

## Sous-tâche T077 : Référence et diagrammes

- `07` : opérations et rôles. `09` : `psp_settlement`, `funds_model` retiré. `01`, `02`, `03`, `04`, `05` : phrases qui décrivent l'ancien modèle. Les documents de la mission elle-même et `06` sont tenus par l'orchestrateur.

## Sous-tâche T078 : PRD et prompts

- `PRD.md` : modèle unique, virement PSP. `PROMPTS-A-ENVOYER.md` : état de MU ; ce qui passe à AL, PE, RV et HE.

## Sous-tâche T079 : Relecture d'ensemble

- Chaque affirmation nouvelle a son fichier ou son test. Liens et numéros d'ADR valides. Les suites qui lisent la doc (étape « Suites qui lisent la doc » de la CI) sont vertes.

## Definition of Done

- `git grep -nE 'LEGACY|funds_model' docs/SPECIFICATION.md PRD.md` ne rend que l'historique
- Suites qui lisent la doc vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Ne décris pas comme livré ce que `preuves.md` ne prouve pas.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une règle « à coder » retirée à tort
- Une phrase de l'ancien modèle restée dans une section de règles
