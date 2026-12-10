---
work_package_id: WP15
title: "Consignation des écarts et reports"
dependencies: ["WP03", "WP04", "WP05", "WP06", "WP07", "WP08", "WP09"]
requirement_refs:
- C-002
- C-007
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T065, T066, T067]
phase: Phase 4 - Clôture
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/invariants-cloture/
create_intent:
- apps/api/test/integration/invariants-cloture/consignation-14m.spec.ts
- docs/passation-bo14m/suivi-consignation.md
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/test/integration/invariants-cloture/consignation-14m.spec.ts'
- 'PRD.md'
- 'PROMPTS-A-ENVOYER.md'
- 'docs/passation-bo14m/suivi-consignation.md'
role: implementer
tags: []
---
# Work Package Prompt: WP15 — Consignation des écarts et reports

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- ADR-332 à ADR-339 et OP-N303 à OP-N312 (écrits par WP01), rapports des lots WP03 à WP09
- modèle : blocs 14i et 14f de `consignation.spec.ts`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP15 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP03, WP04, WP05, WP06, WP07, WP08, WP09.

## Objective

Consignation des écarts et reports : voir les sous-tâches ; exigences C-002, C-007.

## Subtasks

### T065 — Test de consignation

`consignation-14m.spec.ts` : chaque OP de la 14m a une ligne d'index et une fiche ; chaque ADR cite risque, raison,
mission qui le lève, condition, test de borne ; **chaque test cité existe** (chemin) ; chaque OP et ADR est reporté dans
`PRD.md` et `PROMPTS-A-ENVOYER.md`.

### T066 — Reports (règle 3)

`PRD.md` (puce 14m) et `PROMPTS-A-ENVOYER.md` (missions qui héritent : E pour ORG-12, H pour OPE-12 et les
portefeuilles hors événement, mission d'hébergement pour l'anneau SMTP/SMS, mission de recette pour le fournisseur SMS
réel et la relecture native).

### T067 — Balayage final

Liste des fichiers à faire relire par une personne (§ 8 des interfaces, plus ceux des rapports) dans
`docs/passation-bo14m/suivi-consignation.md` ; vérifier que la liste OP-N277 admise correspond aux contrôleurs réels.

## Owned files

- `apps/api/test/integration/invariants-cloture/consignation-14m.spec.ts`
- `PRD.md`
- `PROMPTS-A-ENVOYER.md`
- `docs/passation-bo14m/suivi-consignation.md`

## Definition of Done

- Test de consignation vert et prouvé sensible ; reports faits
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
