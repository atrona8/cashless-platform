---
work_package_id: WP06
title: Serveur - dette du guichet (règlement refusé, lecture, passage en créance)
dependencies: [WP03, WP05]
requirement_refs:
- FR-005
- FR-006
- SC-003
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
subtasks: [T025, T026, T027, T028]
phase: Phase 3 - Serveur
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/cash-sessions/
create_intent: [apps/api/src/cash-sessions/desk-debt.service.ts, apps/api/src/cash-sessions/desk-debt.controller.ts, apps/api/src/cash-sessions/desk-debt-writeoff-action.ts, apps/api/test/integration/platform-conversion/desk-debt.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/events/status/status-messages.ts, apps/api/src/events/status/status.service.ts, apps/api/src/cash-sessions/desk-debt.service.ts, apps/api/src/cash-sessions/desk-debt.controller.ts, apps/api/src/cash-sessions/desk-debt-writeoff-action.ts, apps/api/src/cash-sessions/cash-sessions.module.ts, apps/api/test/integration/platform-conversion/desk-debt.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP06 : Serveur, dette du guichet (règlement refusé, lecture, passage en créance)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1.4, §1.5, §1.6 (`desk_debt`, `check_issuance_coverage`), §2.2 (routes `getDeskDebt`,
  `requestDeskDebtWriteoff`, action `DESK_DEBT_WRITEOFF`), §2.3 ;
- `<M>/plan.md` « Précisions du plan » points 4 et 6 ;
- `API/events/status/status.service.ts` (l. ~36 table `SETTLING`, `assertMet` l. ~117-146, `apply` l. ~152-160),
  `API/events/status/status-messages.ts` (l. ~113-120) ;
- modèle d'action à deux : `API/cash-sessions/cash-deposit-action.ts` (entier), `API/cash-sessions/cash-sessions.module.ts`,
  `API/cash-sessions/cash-deposit.controller.ts` ; registre : `API/approval/action-registry.ts` (l. 48-120) ;
  accès d'un `PLATFORM_ADMIN` à un prestataire : `API/organization/tenant/tenant-access.ts` (l. 1-10).

## Objective

Le passage d'un événement `PLATFORM` en `SETTLING` est refusé tant que le détenteur du guichet doit de l'argent, avec
un message clair en français et en anglais, et tant que la couverture d'un grand livre n'est pas nulle. La plateforme
et l'organisation lisent la dette d'un guichet. Deux `PLATFORM_ADMIN` distincts passent une dette non versée en
créance sur le prestataire, jamais avant la date d'ouverture.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP03 et WP05 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement. Aucun droit nouveau : un `PLATFORM_ADMIN` agit déjà dans le périmètre d'un prestataire
  (`tenant-access.ts`). Si tu constates qu'il faut élargir un droit (rôle, garde, RLS), **arrête-toi** (règle 1).
- La demande d'approbation vit chez le prestataire (`platform: false`) ; `requiredRole: 'PLATFORM_ADMIN'` ;
  `guardDecision` exige que le valideur soit `PLATFORM_ADMIN` et distinct du demandeur (la base exige déjà
  `created_by` ≠ `approved_by` en `BACKOFFICE`).

## Subtask T025 — Condition `DESK_DEBT_OPEN` et couverture avant `SETTLING`

- `status-messages.ts` : textes FR/EN de `DESK_DEBT_OPEN` (« Le détenteur du guichet doit encore {montant} à la
  plateforme : dépôt ou passage en créance requis. » / anglais équivalent) ; `ISSUANCE_COVERAGE` si tu ajoutes une
  condition API (voir ci-dessous).
- `status.service.ts` : avant le passage vers `SETTLING`, pour chaque grand livre `PLATFORM` de l'événement, appelle
  `SELECT check_issuance_coverage($1)` dans la même transaction ; si le résultat est non nul, refuse avec 409
  `CLOSING_CONDITION_NOT_MET` (condition `ISSUANCE_COVERAGE`, `detail` = écart). L'anomalie ouverte par la fonction
  doit **survivre** au refus : vérifie si l'exception annule la transaction ; si oui, appelle la fonction dans une
  transaction séparée avant `apply`, et documente le choix.
- `DESK_DEBT_OPEN` vient de la base (WP02) : `assertMet` la traduit déjà en 409 ; vérifie-le par le test.

## Subtask T026 — `getDeskDebt`

- `API/cash-sessions/desk-debt.service.ts` et `desk-debt.controller.ts` : `GET /ledgers/{ledger_id}/desk-debt`,
  rôles de §2.2, lit la vue `desk_debt` dans la transaction cloisonnée du prestataire ; `writeoff_opens_at` =
  `desk_debt_writeoff_open_at(ledger)`. Grand livre `LEGACY` : 404 `NOT_FOUND` (aucune dette au sens de J) — choix à
  confirmer contre le contrat de WP04 ; s'il dit autre chose, le contrat fait foi.
- Un `ORGANIZER_ADMIN` ne lit que les grands livres de ses organisateurs (même règle que les autres lectures de
  grand livre : réutilise la garde existante, ne l'écris pas de zéro).

## Subtask T027 — Action `DESK_DEBT_WRITEOFF`

- `API/cash-sessions/desk-debt-writeoff-action.ts` sur le modèle de `cash-deposit-action.ts` : `request`
  (corps `{ reason }`, `POST …/desk-debt-writeoffs/approval-requests`), `validate`, `guardDecision`, `execute`.
- `validate` : grand livre `PLATFORM` (sinon 409), `outstanding > 0` (sinon 409), date ≥ `writeoff_opens_at` (sinon
  409 avec la date).
- `execute` : relit `outstanding` **au moment de l'exécution** (un dépôt a pu arriver entre-temps) ; s'il vaut 0, la
  demande passe en `FAILED` sans écriture ; sinon `engine.execute({ type: 'DESK_DEBT_TO_OPERATOR', source:
  'BACKOFFICE', idempotencyKey: 'desk-debt-writeoff:<demande>', payload: { amount }, createdBy, approvedBy })`.
- Enregistrement dans `cash-sessions.module.ts` à côté de `CashDepositActions` ; audit : celui du registre
  d'approbation (pas de type d'audit nouveau sauf si le registre l'exige).

## Subtask T028 — Tests

`apps/api/test/integration/platform-conversion/desk-debt.spec.ts` (fixtures de WP05) :

1. Événement `PLATFORM` avec 50 000 FCFA d'espèces, caisse fermée : `getDeskDebt` = 50 000 en transit ; passage en
   `SETTLING` : 409, message `DESK_DEBT_OPEN` qui nomme le montant ; dépôt (`CASH_DEPOSIT` à deux) : dette 0 ;
   passage accepté.
2. Passage en créance : demandé par un `OPERATOR_ADMIN` → 403 ; par un `PLATFORM_ADMIN` avant la date → 409 ;
   décidé par le même `PLATFORM_ADMIN` → refus ; par un `ORGANIZER_ADMIN` → refus ; après la date (recule `ends_at`
   en SQL), deux `PLATFORM_ADMIN` → `DESK_DEBT_TO_OPERATOR` écrite, dette 0, droit net du prestataire réduit d'autant,
   passage en `SETTLING` accepté.
3. Dépôt arrivé entre la demande et l'exécution : la demande passe en `FAILED`, aucune écriture.
4. Couverture : écart provoqué en SQL superutilisateur → passage en `SETTLING` refusé (409) et anomalie
   `ISSUANCE_COVERAGE_GAP` présente après le refus.
5. `LEGACY` : passage en `SETTLING` inchangé ; `getDeskDebt` selon le contrat.

## Validation (base `cashless_wp06`)

- Jest : ton fichier, puis `test/integration/closing/status-conditions.spec.ts`, `cash-sessions/cash-deposit.spec.ts`,
  `approval/` (registre : doublon d'action = erreur de démarrage).
- Mutations : `guardDecision` retiré → cas 2 ; relecture de `outstanding` à l'exécution retirée → cas 3 ; appel de
  couverture retiré → cas 4.

## Definition of Done

- Code et tests commités ; `tsc`, `eslint`, `prettier` verts.
- Compte rendu : choix de transaction pour l'anomalie de couverture, réponse en `LEGACY`, fichiers à faire relire par
  une personne : `desk-debt-writeoff-action.ts`, `status.service.ts`.

## Reviewer Guidance

- Tenter un passage en créance par une seule personne, par un non-`PLATFORM_ADMIN`, avant la date, ou en double.
- Vérifier qu'aucune garde ni aucun rôle existant n'a été élargi.
