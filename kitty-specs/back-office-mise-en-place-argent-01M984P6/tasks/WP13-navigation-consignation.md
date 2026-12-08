---
work_package_id: WP13
title: "Navigation, captures, consignation"
dependencies: [WP05, WP07, WP08, WP09, WP10, WP11, WP12]
requirement_refs:
- "FR-019"
- "SC-001"
- "SC-002"
- "C-004"
- "C-006"
- "C-007"
- "NFR-006"
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
subtasks: [T061, T062, T063, T064, T065]
phase: "Phase 5 - Clôture"
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/nav/
create_intent:
- "docs/maquettes-backoffice-v2/captures-14f/index.md"
execution_mode: code_change
model: sonnet
owned_files:
- "apps/back-office/src/lib/nav/**"
- "apps/back-office/src/i18n/common.fr.json"
- "apps/back-office/src/i18n/common.en.json"
- "apps/back-office/test/ui/nav/**"
- "apps/back-office/test/ui/shell/**"
- "apps/back-office/e2e/**"
- "docs/maquettes-backoffice-v2/carte-ecrans.md"
- "docs/maquettes-backoffice-v2/captures-14f/**"
- "docs/DECISIONS_ADR.md"
- "docs/POINTS_OUVERTS.md"
- "apps/api/test/integration/invariants-cloture/consignation.spec.ts"
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP13 — Navigation, captures, consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §7 (routes), §8 (consignation) ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/plan.md` (Charter Check, contradictions, risques) ;
  `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` (R1 à R6) ; notes de lot de WP01 à WP12 (`spec-kitty agent tasks status`) et la section
  « Consignes » de la fiche commune ;
- code : `apps/back-office/src/lib/nav/{screen-map.json,nav-model.ts}`, `apps/back-office/scripts/gen-screen-map-md.mjs`, `apps/back-office/e2e/demo/captures.spec.ts` ;
- `docs/DECISIONS_ADR.md` (dernier ADR, forme), `docs/POINTS_OUVERTS.md` (dernier OP, forme), `kitty-specs/back-office-cycle-evenement-01M96NC3/tasks/WP09-navigation-consignation.md` (modèle).

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Rendre les écrans atteignables (barre et carte des écrans), compléter les textes communs, écrire les captures et
consigner les décisions et la dette de la mission.

## Subtask T061 — Barre et carte

- `screen-map.json` : les 22 écrans de la mission reçoivent route et opérations, classement `servi`, sauf `partiel`
  avec manques pour ORG-12 (code d'activation, mission E) et OPE-12 (liaisons, mission H) ; `nav` selon la maquette
  (groupes du prestataire et de l'organisateur, `GUIDE_IA_CODAGE.md`). `nav-model.ts` : icônes. Régénérer
  `carte-ecrans.md` (`npm run gen:screen-map -w @cashless/back-office`).
- Tests `test/ui/nav/**` : invariants de la 14c verts ; chaque entrée de la mission active pour son seul profil,
  absente des autres.

## Subtask T062 — Textes communs

- Clés demandées par les notes des lots (libellés de navigation, etc.) en `fr` et `en` ; test `i18n-keys` vert.

## Subtask T063 — Captures

- `captures.spec.ts` étendu aux comptes `presta.demo` et `orga.demo` (et superviseur, commerçant s'ils existent),
  lecture seule, sortie `docs/maquettes-backoffice-v2/captures-14f/` ; écrites, **lancées seulement sur accord du
  porteur** (API partagée) ; `index.md` qui le dit.

## Subtask T064 — Consignation

- ADR-321 à ADR-325 (`interfaces.md` §8 ; vérifier les numéros libres) : contexte, décision, DM du porteur,
  conséquences, tests de borne. Points ouverts à partir de OP-N271 (§8), chacun avec risque, mission qui le lève,
  condition de levée, « bloque la production » (anneau → KMS : **Oui** ; mode sans contrôle d'usage : Non tant que
  `NONE` en production ; limite d'essais en mémoire : Non). Restes signalés par les relectures (fiche commune).
- Fichiers à faire relire par une personne listés dans l'ADR-322 et l'ADR-323.

## Subtask T065 — Contrôles de fin

- Borne de `consignation.spec.ts` relevée selon les OP ajoutés. Depuis la lane, après fusion des dépendances :
  `npm run check:stability`, `node tools/contract-stability/check-baseline-decision.mjs`, `gen:roles --check`,
  typecheck des deux applications, `npx jest test/ui --selectProjects ui --runInBand` (back-office complet) ;
  `x-roles-matrix.spec.ts` et `operator-console-isolation.spec.ts` (en série) verts. Résultats dans la note.

## Definition of Done

- Tous les contrôles de T065 verts ; carte régénérée ; ADR et OP écrits ; captures écrites.

## Ce que le relecteur doit casser

- Une entrée de barre visible d'un profil sans droit ; un écran classé `servi` alors qu'il manque une action.
- Un écart de sécurité accepté sans ADR ni OP ; un OP sans condition de levée ; un numéro déjà pris.
