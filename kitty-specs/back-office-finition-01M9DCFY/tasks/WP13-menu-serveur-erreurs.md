---
work_package_id: WP13
title: 'Menu, pages serveur et messages d''erreur dans les cinq langues'
dependencies: [WP05, WP06, WP07, WP08, WP09, WP10, WP11, WP12]
requirement_refs:
- FR-013
- FR-014
- FR-023
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T056, T057, T058, T059, T060]
phase: 'Phase 4 - Menu, inventaire, langues'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/lib/nav/'
create_intent:
- apps/back-office/test/server/i18n/server-strings.test.ts
- apps/back-office/test/ui/errors/problem-codes.test.ts
execution_mode: code_change
owned_files:
- 'apps/back-office/src/lib/nav/**'
- 'apps/back-office/test/ui/nav/**'
- 'apps/back-office/src/i18n/**'
- apps/back-office/src/lib/errors.ts
- apps/back-office/src/app/layout.tsx
- apps/back-office/src/app/auth/reauth/done/route.ts
- 'apps/back-office/src/app/api/bff/[operation]/route.ts'
- 'apps/back-office/test/server/i18n/**'
- 'apps/back-office/test/ui/errors/**'
- docs/maquettes-backoffice-v2/carte-ecrans.md
tags: []
---
# Work Package Prompt: WP13 — Menu, pages serveur et messages d'erreur dans les cinq langues

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/research.md` R-06 ; interfaces § 4, § 6 ; `docs/i18n/glossaire.md`
- `src/lib/nav/{screen-map.json,screen-map.ts,nav-model.ts}`, `scripts/gen-screen-map-md.mjs`, `test/ui/nav/screen-map.test.ts`
- `src/lib/errors.ts` (`messageForFailure`), `src/i18n/errors.*.json`, `packages/contracts/openapi.yaml` (`ProblemCode`)
- `src/app/layout.tsx`, `src/app/auth/reauth/done/route.ts`, `src/app/api/bff/[operation]/route.ts` (TITLES)

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP05, WP06, WP07, WP08, WP09, WP10, WP11, WP12 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Mettre les écrans nouveaux au menu et traduire tout ce qui ne vient pas des lots de textes des écrans : menu, pages serveur, messages d'erreur.

## Subtasks

### T056 — Entrées de menu

`screen-map.json` : entrées des écrans nouveaux (PLT-10, PLT-11, OPE-13, OPE-15, ORG-21, OPE-16, ORG-22, OPE-17, ORG-23,
SUP-10, choix PSP de l'événement — accessible aussi depuis le détail de l'événement) avec route (interfaces § 6),
opérations, profils, groupe et ordre ; classement « servi » ; SUP-04 passe « servi ». Test de la carte vert.

### T057 — Libellés du menu

Une clé `nav.<id>` par entrée (toutes, pas seulement les nouvelles) dans `src/i18n/common.{fr,en,es,it,pt}.json`
(glossaire) ; `nav-model.ts` n'utilise plus `title_fr`/`title_en` comme repli pour es, it, pt ; test : aucune entrée sans
libellé dans aucune langue.

### T058 — Chaînes serveur

Titre du document (`app/layout.tsx`) selon la langue ; page de fin de réauthentification (`lang` et textes selon la
langue de la session ou de l'en-tête) ; `TITLES` du relais par code (fr, en, es, it, pt). Test `test/server/i18n/`.

### T059 — Messages d'erreur

`errors.<CODE>` pour **chaque** `ProblemCode` du contrat (et `errors.<CODE>.<reason>` utiles) dans les cinq langues ;
`errors.generic` ne sert plus qu'aux codes hors contrat. Test `test/ui/errors/problem-codes.test.ts` : lit l'énumération
`ProblemCode` de `openapi.yaml` et échoue sur un code sans message dans une langue. `fieldErrors[].message` : message par
code et pointeur quand il existe, sinon le message de l'API.

### T060 — Carte des écrans

`node apps/back-office/scripts/gen-screen-map-md.mjs` → `docs/maquettes-backoffice-v2/carte-ecrans.md` (date du jour).

## Owned files

- `apps/back-office/src/lib/nav/**`
- `apps/back-office/test/ui/nav/**`
- `apps/back-office/src/i18n/**`
- `apps/back-office/src/lib/errors.ts`
- `apps/back-office/src/app/layout.tsx`
- `apps/back-office/src/app/auth/reauth/done/route.ts`
- `apps/back-office/src/app/api/bff/[operation]/route.ts`
- `apps/back-office/test/server/i18n/**`
- `apps/back-office/test/ui/errors/**`
- `docs/maquettes-backoffice-v2/carte-ecrans.md`

## Definition of Done

- Menu complet, libellés dans les cinq langues, test de la carte vert
- Chaînes serveur et messages d'erreur traduits, tests de complétude verts
- Carte régénérée
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
