---
work_package_id: WP12
title: 'Prestataire : correspondances comptables, clés, justificatif, grand livre'
dependencies: [WP01, WP06]
requirement_refs:
- FR-009
- FR-010
- FR-015
- FR-018
- NFR-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 66e781a7dfce73f3ae8a809ada546853b5f005e0
created_at: '2026-12-16T10:22:20.431249+00:00'
subtasks: [T052, T053, T054, T055, T056]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/account-mappings/
create_intent: [apps/back-office/src/features/account-mappings/account-mappings-screen.tsx, 'apps/back-office/src/app/[locale]/(staff)/account-mappings/page.tsx', apps/back-office/src/features/payouts/justification-panel.tsx, apps/back-office/test/ui/account-mappings/account-mappings.test.tsx, apps/back-office/test/ui/payouts/justification.test.tsx, apps/back-office/src/features/account-mappings/messages.fr.json, apps/back-office/src/features/account-mappings/messages.en.json, apps/back-office/src/features/account-mappings/messages.es.json, apps/back-office/src/features/account-mappings/messages.it.json, apps/back-office/src/features/account-mappings/messages.pt.json, apps/back-office/src/features/account-mappings/messages.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/account-mappings/**, apps/back-office/src/features/accounts/**, apps/back-office/src/features/tag-keys/**, apps/back-office/src/features/payouts/**, apps/back-office/src/features/app-ledger/**, 'apps/back-office/src/app/[locale]/(staff)/account-mappings/**', 'apps/back-office/src/app/[locale]/(staff)/tag-keys/**', 'apps/back-office/src/app/[locale]/(staff)/payouts/**', 'apps/back-office/src/app/[locale]/(staff)/app-ledger/**', apps/back-office/test/ui/account-mappings/**, apps/back-office/test/ui/accounts/**, apps/back-office/test/ui/tag-keys/**, apps/back-office/test/ui/payouts/**, apps/back-office/test/ui/app-ledger/**]
role: implementer
tags: []
---
# Work Package Prompt: WP12 : Prestataire : correspondances comptables, clés, justificatif, grand livre

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A9, A10, §1 (`listAccountMappings`, `createAccountMappingVersion`, `retryTagKeyJob`,
  `listTagKeyCheckRuns`, `getOperatorPayoutJustification`), §3 ; `<M>/spec.md` FR-009, FR-010, FR-015, FR-018 ;
  `<M>/research.md` R-08.
- Fiches WP01 : OPE-19, OPE-08, OPE-09, OPE-12. Contrat : schémas `AccountMapping*`, `TagKeyJob`, `TagKeyCheckRun`,
  `OperatorPayoutJustification`.
- Code : `src/features/accounts/account-label.tsx`, `src/features/tag-keys/` (`tag-key-jobs.tsx`,
  `tag-keys-list.tsx`), `src/features/payouts/` (`operator-payouts.tsx`), `src/features/app-ledger/app-ledger-screen.tsx`.

## Objective

Le prestataire consulte et crée ses correspondances comptables (OPE-19, FR-015), relance un travail de clé et lit les
contrôles quotidiens (OPE-08, FR-018), ouvre le justificatif du versement unique (OPE-09, FR-009) ; OPE-12 annonce que
ses actions arrivent avec la mission H (FR-010, A9).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP01, WP06. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T052 — OPE-19

- `features/account-mappings/account-mappings-screen.tsx`, route `account-mappings` : version courante et historique
  (`listAccountMappings`, filtre `entity_party_id` si l'écran le propose) ; « Nouvelle version » pour
  l'`OPERATOR_ADMIN` (`createAccountMappingVersion`, date d'effet `valid_from`, lignes compte par compte, libellés des
  comptes par `account-label.tsx`). L'`ORGANIZER_ADMIN` lit seulement (bouton absent).

### T053 — OPE-08

- `tag-key-jobs.tsx` : « Relancer » sur un travail en échec (`retryTagKeyJob`, confirmation) ; `409` si le travail
  n'est plus relançable. Bloc « Contrôles quotidiens » (`listTagKeyCheckRuns`) : date, résultat, écarts ; vide et
  erreur.

### T054 — OPE-09

- `justification-panel.tsx` : depuis la ligne du versement unique au prestataire, « Justificatif » ouvre
  `getOperatorPayoutJustification` (`ledger_id`, `payout_id`) : une ligne par droit, total égal au montant versé, en
  FCFA. Visible pour l'`OPERATOR_ADMIN` seulement (A10 ; la plateforme est traitée par WP11).

### T055 — OPE-12

- Bandeau en lecture seule : « Les actions arrivent avec la mission H. » (5 langues). Aucune action codée (A9).

### T056 — Tests et textes

- `account-mappings.test.tsx` : version courante, historique, création, `409`, `422`, lecture seule de l'organisateur,
  états. Tag-keys : relance, `409`, contrôles. `justification.test.tsx` : total, lignes, `404`. App-ledger : bandeau.
  Textes en cinq langues.
- Note pour WP07 : OPE-19, route `account-mappings`, profils OPE (écrit) et ORG (lit), thème Argent.

## Points de sécurité du lot

- Aucun écart. Écriture des correspondances réservée à l'`OPERATOR_ADMIN` (`operation-roles.ts`) ; aucune action du
  grand livre de l'app sans opération au contrat.

## Ce que le relecteur doit tenter de casser

Un bouton d'écriture pour l'organisateur ; une action du grand livre codée ; un justificatif dont le total ne vient pas
de la réponse ; une relance sans confirmation ; un montant hors FCFA ; une clé de texte manquante.

## Definition of Done

- T052 à T056 faits ; `npx jest test/ui/account-mappings test/ui/accounts test/ui/tag-keys test/ui/payouts
  test/ui/app-ledger test/ui/i18n-* --runInBand` vert.
- Commit `feat(WP12): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
