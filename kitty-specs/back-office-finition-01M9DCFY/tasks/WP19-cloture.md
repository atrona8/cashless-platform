---
work_package_id: WP19
title: 'Accessibilité, mesures et contrôles de fin'
dependencies: [WP16, WP17, WP18]
requirement_refs:
- NFR-002
- NFR-003
- C-005
- C-006
- SC-001
- SC-002
- SC-005
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T079, T080, T081, T082, T083]
phase: 'Phase 5 - Clôture'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/e2e/'
create_intent:
- apps/back-office/e2e/a11y/ecrans-14k.spec.ts
- apps/back-office/e2e/demo/nfr-002-14k.spec.ts
- apps/back-office/test/ui/field-inventory/coverage.test.ts
- apps/back-office/test/ui/i18n-complete.test.ts
execution_mode: code_change
owned_files:
- apps/back-office/package.json
- package-lock.json
- 'apps/back-office/e2e/a11y/**'
- apps/back-office/e2e/demo/nfr-002-14k.spec.ts
- apps/back-office/test/ui/field-inventory/coverage.test.ts
- apps/back-office/test/ui/i18n-complete.test.ts
- docs/08-pile-logicielle.md
tags: []
---
# Work Package Prompt: WP19 — Accessibilité, mesures et contrôles de fin

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/research.md` R-07 ; `<M>/spec.md` NFR-002, NFR-003, SC-001 à SC-006 ; `<M>/quickstart.md`
- `apps/back-office/e2e/demo/nfr-002-14g.spec.ts` (forme d'une mesure), `playwright.config.ts`
- mémoire du poste : back-office compilé par `tools/demo-back-office/demarrer.sh`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP16, WP17, WP18 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP19 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Ajouter le contrôle automatique d'accessibilité, mesurer les listes, vérifier la couverture de l'inventaire et les contrôles de fin.

## Subtasks

### T079 — Dépendance

`@axe-core/playwright` en `devDependencies` du back-office, **version exacte** ; `npm install --ignore-scripts` ;
`npm audit` (aucune vulnérabilité haute ou critique ajoutée), licence (MPL-2.0) ; section de `docs/08-pile-logicielle.md`
(version, raison, contrôles faits, dev seulement, absente de l'image de production).

### T080 — E2E d'accessibilité

`e2e/a11y/ecrans-14k.spec.ts` : chaque écran nouveau ou modifié (PLT-10, PLT-11, OPE-13, OPE-15, OPE-16, OPE-17, ORG-21,
ORG-22, ORG-23, SUP-10, choix PSP, audit avec panneau ouvert, configurations) ouvert avec le compte du rôle ; échec sur
une violation `critical` ou `serious`. Lancé sur la démo compilée (comptes : `exports/keycloak/README.md`).

### T081 — Mesure NFR-002

`e2e/demo/nfr-002-14k.spec.ts` : 20 ouvertures d'une liste alimentée par une lecture (personnes, événements) ; p95 < 1 s
écrit dans la sortie (ligne `LATENCE-LISTE`).

### T082 — Couverture de l'inventaire

`coverage.test.ts` : tout `Input`, `select`, `Textarea`, `Combobox`, `DateField` de `src/features/**` figure dans un
fragment ; échoue sinon (liste des manquants).

### T083 — Contrôles de fin

`test/ui/i18n-complete.test.ts` : **0 clé manquante dans les cinq langues pour tous les lots**, indépendamment de la
dette (la dette elle-même sera supprimée par l'orchestrateur à la consolidation) ; la carte des écrans ne compte plus aucun écran de
la mission « manquant » ; lint, typecheck, jest du back-office. Consigner les résultats (mesures, violations nulles) dans
le rapport pour la matrice d'acceptation.

## Owned files

- `apps/back-office/package.json`
- `package-lock.json`
- `apps/back-office/e2e/a11y/**`
- `apps/back-office/e2e/demo/nfr-002-14k.spec.ts`
- `apps/back-office/test/ui/field-inventory/coverage.test.ts`
- `apps/back-office/test/ui/i18n-complete.test.ts`
- `docs/08-pile-logicielle.md`

## Definition of Done

- Dépendance ajoutée et consignée ; e2e d'accessibilité vert
- NFR-002 mesurée ; couverture de l'inventaire complète
- Langues strictes ; carte sans manquant de la mission
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
