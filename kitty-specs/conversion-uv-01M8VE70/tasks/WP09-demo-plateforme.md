---
work_package_id: WP09
title: Données de démo - événement PLATFORM et parcours
dependencies: [WP06, WP07, WP08]
requirement_refs:
- SC-001
- SC-004
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
subtasks: [T039, T040]
phase: Phase 4 - Démo et documents
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/demo-data/
create_intent: [tools/demo-data/seed-platform-demo.ts, tools/demo-data/README-plateforme.md]
execution_mode: code_change
model: sonnet
owned_files: [tools/demo-data/seed-platform-demo.ts, tools/demo-data/README-plateforme.md]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP09 : Données de démo, événement `PLATFORM` et parcours

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/quickstart.md` (parcours de démo), `<M>/interfaces.md` §0 (E5, E7), §2.2 ;
- `tools/demo-data/seed-demo.ts` (événement l. ~177, `open_event_ledger` l. ~194, lecture du grand livre l. ~482),
  `seed-backoffice-demo.ts` (l. ~90 « Événement de démo A », l. ~373 recharge PSP simulée, l. ~456-463 lot de
  versements), `seed-guard.ts`, `seed-staff.ts` ;
- `docs/passation-bo/note-equipes.md` (commandes de lancement de la démo du back-office).

## Objective

Après les scripts de démo, la base contient, en plus de l'événement A (`LEGACY`, inchangé), un **événement B en
`PLATFORM`** qui montre le parcours de J : achats Wave et en espèces convertis, dette du guichet, dépôt, règlement,
versement unique au prestataire, position et couverture de la plateforme. Une notice dit comment le montrer.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP06, WP07, WP08 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `tools/demo-data/**` et la notice seulement. `seed-guard.ts` reste la garde (base de dev ou de test seulement) :
  n'en affaiblis rien. Ne lance **jamais** les scripts sur la base de l'API partagée (`exports/cashless-api-main`) :
  base du lot seulement.
- Les écritures passent par les mêmes chemins que les scripts actuels (fonctions SQL ou services) ; aucune écriture
  `posting` directe.

## Subtask T039 — Événement `PLATFORM` et parcours

- Nouveau script `tools/demo-data/seed-platform-demo.ts` (lancé après les trois scripts existants, même mode de
  lancement) : événement « Démo B — plateforme » inséré avec `funds_model = 'PLATFORM'`, organisateur détenteur du
  guichet ; grand livre par `open_event_ledger` ; configuration PSP Wave **au titulaire plateforme** (faux PSP comme
  la démo actuelle) ; caisse ouverte ; deux achats Wave (10 000, 5 000), deux achats en espèces (5 000, 3 000), ventes
  chez deux commerçants ; caisse fermée ; dette visible ; dépôt partiel (5 000) puis du reste ; événement mené jusqu'au
  règlement, versement unique au prestataire préparé (non confirmé, pour la démo du justificatif).
- Idempotent : relancé, il ne duplique rien (clés stables, comme les scripts existants).

## Subtask T040 — Notice

- `tools/demo-data/README-plateforme.md` : ordre de lancement, ce que montre chaque écran ou route (relevé à deux
  temps, `getDeskDebt`, refus du règlement avant dépôt, `getOperatorPayoutJustification`, `getPlatformCashPosition`,
  `listIssuanceCoverage`), comptes de démo à utiliser (`PLATFORM_ADMIN`…), limites (production fermée, OP-B3).

## Validation (base `cashless_wp09`)

- Lancer les quatre scripts deux fois sur la base du lot ; contrôles SQL : couverture nulle, dette 0 après dépôts,
  un versement au prestataire, événement A inchangé (même nombre de transactions qu'avant le script B).
- `npx tsc --noEmit` sur les scripts (même configuration que les scripts existants), `eslint`, `prettier`.

## Definition of Done

- Script et notice commités ; sortie des contrôles dans la note.

## Reviewer Guidance

- Relancer deux fois : aucun doublon ; `seed-guard` intact ; aucune écriture hors des chemins normaux.
