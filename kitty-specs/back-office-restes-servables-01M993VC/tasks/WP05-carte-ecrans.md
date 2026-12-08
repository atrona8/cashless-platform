---
work_package_id: WP05
title: 'Carte des écrans et vérification d''ensemble'
dependencies: [WP02, WP03, WP04]
requirement_refs:
- FR-011
- C-001
- C-002
- C-003
- C-004
- C-005
- SC-001
- SC-002
- SC-003
- SC-004
planning_base_branch: feat/back-office-restes
merge_target_branch: feat/back-office-restes
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-restes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-restes unless the human explicitly redirects the landing branch.
subtasks: [T020, T021, T022]
phase: Phase 3 - Clôture
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
authoritative_surface: apps/back-office/src/lib/nav/
owned_files:
- apps/back-office/src/lib/nav/screen-map.json
- apps/back-office/test/ui/nav/screen-map.test.ts
- docs/maquettes-backoffice-v2/carte-ecrans.md
create_intent: []
history:
- timestamp: '2026-12-08T02:09:29Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Carte des écrans et vérification d'ensemble

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14g/fiche-implementation.md`**,
ce prompt, puis seulement :

- `kitty-specs/back-office-restes-servables-01M993VC/spec.md` : FR-011, C-001 à C-005, SC-001 à SC-004 ;
- `apps/back-office/src/lib/nav/screen-map.json` (entrées MCH-02, MCH-03, ORG-01, ORG-03, ORG-15, COM-05) ;
- `apps/back-office/scripts/` : le générateur de `gen:screen-map` ; `test/ui/nav/screen-map.test.ts`.

## Branch Strategy

Planification et fusion : `feat/back-office-restes`. Lane dépendante de WP02, WP03 et WP04 (`merge-deps.sh` avec
`MISSION=back-office-restes-servables-01M993VC FEAT=feat/back-office-restes`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-restes-servables-01M993VC`.

## Subtask T020 — Classement des six écrans (FR-011, SC-001)

Pour chacune des six entrées, après lecture du code fusionné des lots 2 à 4 :
- retirer de `manques` ce qui est maintenant servi ; ajouter aux `operations` les lectures nouvellement appelées
  (`listParticipations`, `listPointsOfSale`, `listVendors`, `listEventSales`, `listAnomalies`,
  `getEventStatusConditions`, selon l'écran) ;
- `classement: "servi"` si plus aucun manque servable ; sinon garder `"partiel"` avec le manque restant **nommé comme
  décision du porteur** (exemple attendu : MCH-02 garde « le commerçant n'atteint pas la liste sans événement :
  `listMerchantEvents`, mission 14h » ; ne pas inventer d'autres manques).
- Ne toucher aucune autre entrée.

## Subtask T021 — Carte publiée et test

- `npm run gen:screen-map -w @cashless/back-office` régénère `docs/maquettes-backoffice-v2/carte-ecrans.md` ; commit
  du résultat.
- Si `test/ui/nav/screen-map.test.ts` fige des compteurs (nombre d'écrans servis/partiels), les mettre à jour avec la
  valeur exacte, sans relâcher la vérification.

## Subtask T022 — Vérification d'ensemble (C-001 à C-004, SC-004)

Dans la lane (après fusion des dépendances), lancer et **joindre les codes de sortie au rapport** :
- `git diff feat/back-office-restes --stat -- packages/contracts tools/contract-stability apps/api apps/back-office/src/server apps/back-office/src/generated`
  → **vide** (contrat, droits, API et relais inchangés) ;
- `grep -rn 'style=' apps/back-office/src/features/{sales,events,anomalies,approvals} apps/back-office/src/components/hourly-bars.tsx` → rien ;
- `npx eslint apps/back-office` (racine de la lane) ; `npm run typecheck -w @cashless/back-office` ;
- `cd apps/back-office && npx jest test/ui/nav test/ui/shared test/ui/sales test/ui/events test/ui/anomalies test/ui/approvals test/ui/i18n-keys.test.ts test/ui/i18n-translations.test.ts`.
L'agent principal lance ensuite la suite complète du back-office.

## Definition of Done

- Six entrées classées, carte régénérée, test de la carte vert ; diff vide sur contrat, droits, API, relais ;
  lint, typecheck et tests listés à 0.

## Risques et consignes au relecteur

- Un écran marqué « servi » doit réellement l'être (vérifier dans le code, pas dans le rapport).
- Les manques restants sont des décisions du porteur, jamais du travail servable oublié.
