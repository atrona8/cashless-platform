---
work_package_id: WP04
title: Contrat - ajouts de la mission J, retrait d'issuer, baseline
dependencies: []
requirement_refs:
- FR-011
- FR-010
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-conversion-uv-01M8VE70
base_commit: fe95b8cb991810890042b6ce843a161c692bbe1f
created_at: '2026-12-03T15:37:03.775059+00:00'
subtasks: [T016, T017, T018, T019]
phase: Phase 2 - Contrat
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files: [packages/contracts/openapi.yaml, packages/contracts/generated/**, packages/contracts/dart/**, tools/contract-stability/contract-baseline.json, tools/contract-stability/x-roles/roles.json]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP04 : Contrat, ajouts de la mission J, retrait d'`issuer`, baseline

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §2.2 en entier (fait foi : operationId, chemins, rôles, valeurs) et §0 (E7) ;
- `<M>/contracts/api-changes.md` ;
- dans `packages/contracts/openapi.yaml` : `createEvent` (l. ~8317-8326), schémas `FundsHolder` (l. ~17731),
  `Event` (l. ~17735, `required` l. ~17744, `issuer` l. ~17796), `EventCreate` (l. ~17875, `issuer` l. ~17919),
  `EventUpdate` (l. ~17944-17986), `ApprovalAction` (l. ~16719-16761), le schéma des types d'anomalie (chercher
  `PSP_TOPUP_NOT_CREDITED`), le type de transaction (chercher `CASH_DEPOSIT` dans un `enum`), `requestCashDeposit`
  (l. ~3616, modèle de demande d'approbation), `listPayoutEntitlements` (l. ~10669, modèle de lecture d'un grand
  livre), `/platform/config-versions` (l. ~7423, modèle de route de plateforme) ;
- `tools/contract-stability/` : `check.mjs`, `check-baseline-decision.mjs`, `contract-baseline.json` (clés
  `admitted_additions`, `admitted_removals` l. ~1686-1736, entrée `before` qui cite `issuer` l. ~380),
  `x-roles/roles.json`, `x-roles/apply.mjs`, `x-roles/guard.mjs`.

## Objective

Le contrat décrit le modèle `PLATFORM` avant que le serveur ne le serve : cinq routes nouvelles, trois valeurs d'`enum`
nouvelles, `funds_model` en lecture, `issuer` retiré (ADR-307, ADR-313), `FundsHolder` décrit comme le détenteur du
guichet. Les types générés (TypeScript et Dart) suivent ; l'outil de stabilité admet les ajouts et les retraits.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Aucune dépendance : lot parallèle à la base.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement : contrat, fichiers générés, outil de stabilité. Aucun code serveur. Si un test serveur qui
  lit le contrat (`x-roles-matrix`, `contract-*.spec.ts`) rougit à cause d'une route déclarée mais pas encore servie,
  **note-le** pour WP06 à WP08 : ne le corrige pas.
- Ajouts rétrocompatibles + un retrait admis (`issuer`). Le commit qui touche la baseline contient la ligne
  `Décision du porteur : 03/12/2026 ADR-313` (exigée par `check-baseline-decision.mjs`).
- Textes en français, comme le reste du contrat ; un `description` par opération qui cite ADR-313.

## Subtask T016 — Routes, valeurs, `funds_model`

- Les cinq opérations de `interfaces.md` §2.2, avec `x-roles`, paramètres, réponses `200`/`401`/`403`/`404`/`409`
  selon les opérations voisines ; schémas de réponse :
  - `DeskDebt` : `ledger_id`, `event_id`, `desk_holder_id`, `in_cash_desks`, `in_transit`, `deposited`,
    `written_off`, `outstanding`, `currency`, `writeoff_opens_at` ;
  - `DeskDebtWriteoffRequest` (corps) : `reason` (texte obligatoire) ; réponse : la demande d'approbation (schéma
    existant `ApprovalRequest`) ;
  - `OperatorPayoutJustification` : `ledger_id`, `payout_id`, `lines[]` (`party_id`, `party_kind`, `account_code`,
    `amount`), `total` ;
  - `PlatformCashPosition` : `currency`, `total`, `events[]` (`event_id`, `ledger_id`, `operator_id`, `accounts[]`) ;
  - `IssuanceCoverage` : `items[]` (`ledger_id`, `event_id`, `currency`, `converted`, `issued`, `wallets_paid`, `gap`).
  Montants : même type que les montants voisins (entier en unités mineures, chaîne ou nombre selon la convention du
  contrat : relis `PayoutEntitlement`).
- `ApprovalAction` : `DESK_DEBT_WRITEOFF` (et sa ligne dans la description : action → opération) ; type d'anomalie :
  `ISSUANCE_COVERAGE_GAP` ; type de transaction : `DESK_DEBT_TO_OPERATOR`.
- `Event` (et la vue du grand livre si elle existe) : `funds_model` en lecture (`enum [LEGACY, PLATFORM]`), décrit
  par E7 ; **absent** de `EventCreate` et `EventUpdate`.

## Subtask T017 — Retrait d'`issuer`, `FundsHolder`

- Retire `issuer` de `EventCreate`, `EventUpdate` et `Event` (propriété **et** `required`), et les mentions dans les
  descriptions de `createEvent` et `EventUpdate`.
- `FundsHolder` : description « Détenteur du guichet : titulaire des caisses et de l'argent en transit, débiteur de la
  plateforme (ADR-313). Événements anciens (`funds_model = LEGACY`) : titulaire des comptes d'argent (§4.4). »

## Subtask T018 — Baseline et rôles

- `contract-baseline.json` : entrées `admitted_removals` pour chaque pointeur retiré (forme des entrées ADR-307
  existantes, `decision: "ADR-313"`), mise à jour du `before` de la description d'`EventUpdate` ; ajouts dans
  `admitted_additions` si l'outil l'exige (relis `check.mjs`). `_comment` : une ligne « Mission J (03/12/2026) :
  ADR-313 ».
- `x-roles/roles.json` : rôles des cinq opérations (§2.2), puis `node tools/contract-stability/x-roles/apply.mjs` et
  `guard.mjs`.

## Subtask T019 — Types générés et contrôles

- `npm run generate -w @cashless/contracts`, `npm run generate:dart -w @cashless/contracts` ;
  `npm run check -w @cashless/contracts` ; `npm run check:stability` ; `npm run typecheck -w @cashless/contracts`.
- `npx tsc --noEmit -p apps/api/tsconfig.json` : les erreurs dues au retrait d'`issuer` (`events.dto.ts`,
  `settings-catalog.ts`, tests qui lisent `issuer`) sont attendues et appartiennent à WP08 : liste-les dans la note,
  ne les corrige pas.

## Validation

- Les commandes de T019 vertes (hors erreurs `tsc` attendues, listées) ; `node --test` des tests de l'outil.
- Mutation : retire une entrée `admitted_removals` → `check.mjs` refuse ; rétablis.

## Definition of Done

- Contrat, générés, baseline, `roles.json` commités ; message de commit avec la ligne de décision ; liste des tests
  et erreurs attendues pour WP05 à WP08 dans la note.

## Reviewer Guidance

- Les cinq routes ont exactement les rôles de §2.2 ; `requestDeskDebtWriteoff` réservé à `PLATFORM_ADMIN`.
- Aucun champ permettant de choisir `funds_model` à l'écriture (E7). Aucun retrait autre qu'`issuer`.
