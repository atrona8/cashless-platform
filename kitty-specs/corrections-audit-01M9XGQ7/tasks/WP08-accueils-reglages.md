---
work_package_id: WP08
title: Un seul accueil et un seul endroit par réglage
dependencies: [WP01, WP09]
requirement_refs:
- FR-005
- FR-011
- FR-026
- NFR-003
- C-007
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 9a3244fbcc25ba7e0550aad66db799fbd744562c
created_at: '2026-12-16T09:50:46.783766+00:00'
subtasks: [T032, T033, T034, T035, T036, T037]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/config/
create_intent: ['apps/back-office/src/app/[locale]/(staff)/operator-settings/page.tsx', apps/back-office/test/ui/config/fusion-reglages.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/operator-dashboard/**, apps/back-office/src/features/platform-overview/**, apps/back-office/src/features/config/**, apps/back-office/src/features/psp/**, apps/back-office/src/features/psp-selection/**, apps/back-office/src/features/supervision/**, apps/back-office/src/features/event-settings/**, apps/back-office/src/features/jurisdictions/**, apps/back-office/src/i18n/**, 'apps/back-office/src/app/[locale]/(staff)/page.tsx', 'apps/back-office/src/app/[locale]/(staff)/config/**', 'apps/back-office/src/app/[locale]/(staff)/operator-settings/**', 'apps/back-office/src/app/[locale]/(staff)/jurisdictions/**', 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/settings/**', 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/psp/**', 'apps/back-office/src/app/[locale]/(staff)/psp/**', 'apps/back-office/src/app/[locale]/(staff)/supervision/**', 'apps/back-office/src/app/[locale]/(staff)/dashboard/**', 'apps/back-office/src/app/[locale]/(staff)/platform/page.tsx', apps/back-office/test/ui/operator-dashboard/**, apps/back-office/test/ui/platform-overview/**, apps/back-office/test/ui/config/**, apps/back-office/test/ui/psp/**, apps/back-office/test/ui/psp-selection/**, apps/back-office/test/ui/supervision/**, apps/back-office/test/ui/event-settings/**, apps/back-office/test/ui/jurisdictions/**, apps/back-office/test/ui/errors/**]
role: implementer
tags: []
---
# Work Package Prompt: WP08 : Un seul accueil et un seul endroit par réglage

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A3, A12, §3 (fusions, OPE-07) ; `<M>/spec.md` FR-005, FR-011, FR-026, NFR-003, C-007 ;
  décisions `<M>/decisions/` Q-C (DM-01M9XGR062…), Q-G.
- Rapport d'audit `docs/audit-ui-ux/AUDIT_UI_UX_BACK-OFFICE.md` UX-026, UX-040 ; fiches WP01 (OPE-07, PLT-05, ORG-04,
  ORG-20).
- Code : `src/app/[locale]/(staff)/page.tsx` (BO-01), `dashboard/`, `platform/page.tsx`, `config/**` ;
  `src/features/config/` (`config-home.tsx`, `config-level.tsx`, `levels.ts`), `features/jurisdictions/`,
  `features/event-settings/`, `features/psp/`, `features/psp-selection/`, `features/supervision/supervision-screen.tsx`,
  `src/i18n/errors.*.json`, `common.*.json` ; `features/offline-policy/operator-ceiling-panel.tsx` (de WP09).

## Objective

Un seul accueil par rôle, un seul endroit par réglage (FR-005) ; le poste du superviseur mène à la sortie de liste noire
(FR-026, décision Q-C : fusion actuelle gardée) ; un message clair pour `APP_USE_NOT_ALLOWED` (FR-011) ; textes communs
(A12).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP01, WP09. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T032 — Un accueil par rôle (BO-01)

- `/[locale]` redirige vers l'accueil du profil actif : PLT-01 (`platform`), OPE-01 (`dashboard`), ORG-01 (`events`),
  SUP-01 (`supervision`), MCH-01 (`merchant`). Ce qu'affichait BO-01 et qui n'existe nulle part ailleurs est déplacé
  dans l'accueil du rôle (relève-le d'abord ; rien ne se perd).

### T033 — Configuration fondue (BO-06 à BO-08)

- Niveau `PLATFORM` dans PLT-05 (`jurisdictions`), niveau `ORGANIZER` dans ORG-04 (`events/[eventId]/settings`), niveau
  `OPERATOR` dans OPE-07 : nouvelle page `operator-settings/page.tsx` qui compose le niveau `OPERATOR` de la
  configuration et le panneau `OperatorCeilingPanel` de WP09 (import, sans le modifier).
- Réutilise les composants de `features/config/` (version, aperçu des différences, publication) ; aucune règle de droit
  recopiée : les boutons suivent `operation-roles.ts`.

### T034 — PSP

- BO-16 (`events/[eventId]/psp`) fondu dans ORG-20 (réglages de l'app festivalier, onglet de ORG-04) ; BO-09 à BO-11
  s'intitulent « Prestataires de paiement » dans les cinq langues.

### T035 — Lien du superviseur vers la sortie de liste noire (Q-C)

- Dans le poste du superviseur (SUP-01), un lien « Sortir un bracelet de la liste noire » mène à la recherche, puis à la
  fiche du bracelet où l'action existe déjà. Aucun écran dédié (C-007).

### T036 — `APP_USE_NOT_ALLOWED`

- Message dans `src/i18n/errors.{fr,en,es,it,pt}.json` (sens : « Cette application n'est pas autorisée pour cette
  opération. »), affiché par le traitement d'erreur commun ; test dans `test/ui/errors/`.

### T037 — Redirections et tests

- Anciennes routes (`/[locale]`, `config`, `config/[level]`, `config/[level]/[organizerId]`, `events/[eventId]/psp`)
  : redirection permanente vers l'écran qui les remplace, en gardant les paramètres utiles (`level`, `organizerId`).
- `fusion-reglages.test.tsx` : chaque redirection ; chaque réglage reste modifiable au rôle prévu ; états vide,
  chargement, erreur, `409`, lecture seule des pages touchées.
- Note pour WP07 : écrans fondus, route `operator-settings` (OPE-07, Réglages), routes redirigées.

## Points de sécurité du lot

- Aucun écart. Une fusion ne doit jamais rendre un réglage modifiable par un rôle qui ne l'avait pas : les boutons
  suivent `operation-roles.ts`, l'API juge.

## Ce que le relecteur doit tenter de casser

Un réglage perdu à la fusion ; une redirection qui perd le niveau ou l'organisateur ; un bouton d'écriture visible pour
un rôle sans droit ; un e2e existant cassé par un libellé ; une clé de texte absente d'une langue ; un écran dédié à la
liste noire ajouté.

## Definition of Done

- T032 à T037 faits ; `npx jest test/ui/config test/ui/operator-dashboard test/ui/platform-overview test/ui/psp
  test/ui/psp-selection test/ui/supervision test/ui/event-settings test/ui/jurisdictions test/ui/errors test/ui/i18n-*
  --runInBand` vert ; `npm run i18n:status -w @cashless/back-office` à 0 manque.
- Commit `feat(WP08): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
