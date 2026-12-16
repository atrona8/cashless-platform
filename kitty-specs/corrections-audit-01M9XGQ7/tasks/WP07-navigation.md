---
work_package_id: WP07
title: 'Menu et navigation : sept thèmes, aucune route orpheline, deux clics'
dependencies: [WP05, WP08, WP10, WP11, WP12, WP13, WP16]
requirement_refs:
- FR-004
- NFR-001
- SC-003
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
subtasks: [T028, T029, T030, T031]
phase: Phase 4 - Navigation
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/nav/
create_intent: [apps/back-office/test/ui/nav/routes-entries.test.ts, apps/back-office/test/ui/nav/two-clicks.test.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/lib/nav/**, apps/back-office/test/ui/nav/**]
role: implementer
tags: []
---
# Work Package Prompt: WP07 : Menu et navigation : sept thèmes, aucune route orpheline, deux clics

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A3, §3 (écrans, routes, fusions) ; `<M>/spec.md` FR-004, récit 2, NFR-001, SC-003.
- Les notes des lots WP05, WP08 à WP13 (`spec-kitty agent tasks status` puis l'historique de chaque lot) : écran,
  route, rôles, thème de chaque écran ajouté ou déplacé.
- `apps/back-office/src/lib/nav/` (`screen-map.json`, `screen-map.ts`, `nav-model.ts`, `profile.ts`, `index.ts`) ;
  `test/ui/nav/` (`nav-model.test.ts`, `screen-map.test.ts`, `nav-regression.test.tsx`, `nav-labels.test.ts`).
- `docs/audit-ui-ux/SCENARIOS_TEST.md` (tâches fréquentes de chaque rôle) ; `docs/maquettes-backoffice-v2/carte-ecrans.md`
  (après WP01).

## Objective

Quel que soit le rôle, la barre montre les mêmes sept thèmes dans le même ordre ; chaque route a une entrée de menu ou un
lien entrant ; chaque tâche fréquente s'atteint en deux clics au plus depuis l'accueil du rôle (FR-004, NFR-001,
SC-003). Ce lot passe **après** les écrans : il inscrit ce qu'ils ont créé.

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP05, WP08, WP10, WP11, WP12, WP13. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T028 — `screen-map.json`

- Ajoute ou corrige : PLT-12 (`platform/fee-rules`, Argent), OPE-07 (`operator-settings`, Réglages), OPE-19
  (`account-mappings`, Argent), vendeurs de l'organisateur (`vendors`, profil ORG, Personnes), ORG-13b (accessible
  depuis ORG-13), détail d'une recharge PSP (`topups/psp/[topupId]`, lien entrant depuis les anomalies), et tout
  écran nommé dans les notes des lots.
- Fusions (interfaces §3) : BO-01, BO-06 à BO-08 et BO-16 n'ont plus d'entrée de menu (leurs routes redirigent, WP08) ;
  marque-les fondus dans la carte (`classement`, champ déjà utilisé, ou celui que lit `screen-map.test.ts`).
- Les `operations` de chaque fiche reflètent ce que l'écran appelle (le test de la carte le vérifie).

### T029 — Sept thèmes

- `nav-model.ts` : Accueil, Événement, Personnes, Terrain, Argent, Contrôle, Réglages (« Mon compte » en bas), dans cet
  ordre pour **tous** les profils ; un thème vide pour un rôle est masqué, jamais déplacé. Identité et SMS (PLT-09) au
  menu de la plateforme (vérifie la reprise de la PR #68). Les e2e et tests existants qui cherchent un lien par son
  texte restent verts (corrige le test seulement si le libellé a changé exprès, et dis-le).

### T030 — Aucune route orpheline

- `routes-entries.test.ts` : parcourt `src/app/[locale]/(staff)/**/page.tsx` ; chaque route est soit une entrée de
  menu d'au moins un profil, soit la cible d'un lien entrant déclaré dans la carte (`vient_de` / route parente), soit
  une redirection d'une route fondue (liste explicite dans le test). Échoue sur toute route nouvelle non inscrite.

### T031 — Deux clics

- `two-clicks.test.ts` : une table « rôle → tâche fréquente → écran cible » tirée de `SCENARIOS_TEST.md` (au moins une
  tâche par scénario CU qui en nomme une) ; le test calcule le nombre de clics depuis l'accueil du rôle avec le modèle de
  navigation (accueil → entrée de thème → écran = 2) et échoue au-delà de 2. Un écran de détail ouvert depuis une liste
  compte un clic de plus : la tâche est alors la liste.

## Points de sécurité du lot

- Aucun : le menu ne donne aucun droit ; une entrée visible pour un rôle que `x-roles` refuse est une faute (le test de
  la carte compare les profils aux `x-roles` des opérations).

## Ce que le relecteur doit tenter de casser

Un ordre de thèmes qui varie selon le rôle ; une entrée vers une route fondue ou inexistante ; une route sans entrée ni
lien entrant que le test laisse passer ; une tâche fréquente à trois clics ; une entrée visible pour un rôle sans droit.

## Definition of Done

- T028 à T031 faits ; `npx jest test/ui/nav test/ui/shell --runInBand` vert ; tests i18n verts.
- Mutations vérifiées : une route ajoutée sans entrée fait échouer T030 ; une tâche déplacée à trois clics fait échouer
  T031.
- Commit `feat(WP07): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
