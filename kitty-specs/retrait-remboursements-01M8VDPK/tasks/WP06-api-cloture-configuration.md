---
work_package_id: WP06
title: API, casse définitive, cycle de clôture et configuration
dependencies: [WP05]
requirement_refs:
- FR-005
- FR-007
- FR-008
- SC-003
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 60ae9dca0ba5bbde1f4c05854aafdc0a11f3c136
created_at: '2026-12-02T17:36:09.694496+00:00'
subtasks: [T030, T031, T032, T033, T034]
phase: Phase 2 - Serveur
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/closing/
create_intent: [apps/api/test/integration/configuration/removed-settings.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/closing/**, apps/api/src/events/**, apps/api/src/configuration/**, apps/api/src/organization/platform/platform.dto.ts, apps/api/test/integration/closing/**, apps/api/test/integration/events/**, apps/api/test/integration/configuration/**, apps/api/test/integration/organization/platform.spec.ts, apps/api/test/integration/end-to-end/configuration-journey.spec.ts, apps/api/test/integration/payouts/payout-confirm.spec.ts, apps/api/test/integration/statements/statements-world.ts, apps/api/test/scenario/**, apps/api/test/unit/closing/**, apps/api/test/unit/configuration/**, apps/api/test/unit/offline/batch-reference.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 : API, casse définitive, cycle de clôture et configuration

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan /
Role : implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles non recopiées ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §1.4, §1.6, §2 (WP06), §7 ; `<M>/contracts/api-changes.md` (champs et
  réglages retirés) ; `<M>/plan.md` IC-03 ; `<M>/research.md` R-07 ; `<M>/spec.md` US3,
  FR-005, FR-007, FR-008, SC-003 ;
- `apps/api/src/closing/closing-steps.dto.ts`, `closing-steps.service.ts` (l. 20-50, 205-270),
  `calculators/breakage.ts`, `remaining-balances.service.ts` ;
- `apps/api/src/configuration/{settings-catalog,provisional-defaults,bounds-validator,
  jurisdiction.service,cascade.service,messages}.ts` ; `src/events/events.dto.ts`,
  `events.service.ts` (l. ~268), `status/{status.service,status-messages}.ts` ;
- `test/integration/closing/closing-world.ts` (le monde qui atteint `REFUND_WINDOW`).

## Objective

Les six étapes de clôture se font toutes en `SETTLING`, la casse d'abord, de `SETTLING` à
`CLOSED` sans fenêtre de remboursement (parcours complet, SC-003). Plus de `REFUND_WINDOW`,
de `refund_deadline`, d'étape `OPERATOR_FEE_REGULARIZATION` ni d'espèces dues dans les soldes
restants. Les réglages de remboursement sont retirés de la configuration ; la destination de
casse `NONE` est refusée.

## Branch Strategy

- Planification et fusion sur `feat/retrait-remboursements`, worktree par lane. Dépend de
  WP05 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>` d'abord.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude
  --mission retrait-remboursements-01M8VDPK`. Base de test : `cashless_wp06`.

## Périmètre et arbitrages

Inventaire du `grep` obligatoire (198 fichiers pour toute la mission), réduit à ce lot :

- supprimés : `src/closing/calculators/operator-fee-regularization.ts`,
  `test/integration/configuration/partial-refund-settings.spec.ts` (C-006) ;
- retouchés (src) : `closing/{closing-steps.dto,closing-steps.service,
  remaining-balances.service}.ts`, `closing/calculators/breakage.ts`,
  `configuration/{bounds-validator,cascade.service,jurisdiction.service,messages,
  provisional-defaults,settings-catalog,sql-config-resolver}.ts`,
  `events/{events.dto,events.service,events.controller}.ts`,
  `events/status/{status.service,status-messages}.ts`, `organization/platform/platform.dto.ts` ;
- réduits ou corrigés (tests) : `closing/{closing-world.ts,closing-order,closing-steps,
  closing-variants,remaining-balances,status-conditions}`, `events/{events,participations,
  status}`, `configuration/{cascade,sql-config-resolver}`, `organization/platform.spec.ts`,
  `end-to-end/configuration-journey.spec.ts`, `payouts/payout-confirm.spec.ts`,
  `statements/statements-world.ts`, `test/scenario/{api-config-fixture,api-config-replay.spec,
  closing-journey.spec,closing-prep,commands}.ts`, `test/unit/closing/calculators.spec.ts`,
  `test/unit/configuration/{bounds-validator,cascade-resolve,provisional-defaults,
  settings-catalog}.spec.ts`, `test/unit/offline/batch-reference.spec.ts` ;
- non affectés ici : `organization/tenant.spec.ts` (`cash_refund_single_max_cap` : caution,
  C-004), `test/unit/contracts/contract-additions-9b.spec.ts` (lit le contrat : WP09).

Cas à trancher dans ce lot :

- `refundFee` a déjà été retiré de `sql-config-resolver.ts`, de son test et de
  `test/scenario/api-config-*` par WP05 (retouche hors carte) : vérifie, ne refais pas.
- Types générés complets jusqu'à WP09 : `Exclude<EventStatus, 'REFUND_WINDOW'>` partout où un
  `Record`/`Partial<Record>` exigerait la valeur ; `ClosingStep` du serveur est sa propre
  union (§2), pas le type généré.
- `contract.operator_fee_basis` et `PER_REFUND` restent en base ; sans remboursement,
  `NET_OF_REFUNDS` vaut `GROSS` : le calculateur ne lit plus la base de frais (R-07).
- Colonnes gardées mais plus lues ni écrites (§1.7) : `event.refund_deadline`,
  `refund_new_number_*`, `cash_partial_refund_enabled`, `jurisdiction_profile.
  min_refund_window_days`, `late_claim_years`. Un champ que le contrat exige encore dans une
  réponse (`JurisdictionProfile.late_claim_years`, `Event.refund_deadline`) : filtre
  `// levé par WP09` dans le test de conformité, listé dans la note, jamais de bouchon.
- `scenario_reference.json` (WP03) n'a plus les transactions 41-42 : les suites `test/scenario/`
  attendent la nouvelle numérotation (§7) ; recalcule leurs attentes depuis le fichier.

## Subtask T030 : étapes et calculateurs

- `closing-steps.dto.ts` : `CLOSING_STEPS` = `BREAKAGE, DEPOSIT_FORFEIT, PROMO_EXPIRY,
  PITCH_FEES, OPERATOR_FEE, PLATFORM_FEE` dans cet ordre ; `ClosingPhase`, `phaseOf` supprimés ;
  commentaire d'en-tête réécrit (six étapes, toutes en `SETTLING`).
- `closing-steps.service.ts` : `assertAllowed` exige `SETTLING` et l'étape précédente faite ou
  sans objet (`notMet` sinon, 409 `CLOSING_CONDITION_NOT_MET`) ; plus de lecture de
  `refund_deadline`, de `STATUS_OF` ni de `operator_fee_basis` ; `ClosingContext.operatorFeeBasis`
  (`calculator.ts`) disparaît avec son seul lecteur. `operator-fee-regularization.ts` supprimé,
  son entrée de table retirée ; `operator-fee.ts` : commentaire de la « régularisation » retiré.
- `calculators/breakage.ts` gardé : soldes `WALLET_PAID` seulement (plus `CUSTOMER_CASH_DUE`) ;
  `walletBalances()` reste exportée (`promo-expiry.ts`) ; la garde `breakageDestination ===
  'NONE'` disparaît (la base refuse la valeur, §1.4) ; portefeuille à zéro : aucune écriture.
- Tests d'abord, rouges avant le code : `closing-order.spec.ts` et `closing-steps.spec.ts` sur
  `closing-world.ts` réécrit : les six étapes exécutées en `SETTLING`, première = casse ; une
  étape sautée (`PROMO_EXPIRY` avant `DEPOSIT_FORFEIT`) refusée 409 ; `OPERATOR_FEE_
  REGULARIZATION` en chemin → 400 (étape inconnue) ; passage à `CLOSED` direct après la
  sixième ; `status-conditions.spec.ts` : plus de condition `REFUND_DEADLINE_REACHED`.
- Mutation : exécuter une étape hors `SETTLING` doit rougir `closing-order` ; réintroduire
  `REFUND_WINDOW` dans `CLOSING_STEPS`/le service rougit `closing-steps`.
- `closing-world.ts` : remplace le passage par `REFUND_WINDOW` et l'`UPDATE refund_deadline` par
  `SETTLING` puis les étapes puis `CLOSED` ; aligne `statements-world.ts` (étapes ordre §1.6,
  `closingSteps` l. 140-150) ; `closing-variants.spec.ts` perd les cas de régularisation.
  `closing-concurrency` et `closing-replay` doivent suivre sans autre changement.

## Subtask T031 : soldes restants sans espèces dues

- `remaining-balances.service.ts` : retire `cash_due` de la requête (l. ~56-60 : le filtre
  `CUSTOMER_CASH_DUE`), du DTO, de la colonne d'export (`cash_due`), du total
  (`cash_due_total`). `remaining-balances.spec.ts` : attentes sans cette colonne ; le compte
  légal et les totaux `paid`, `promo` inchangés.

## Subtask T032 : statuts d'événement

- `events/status/status.service.ts` (liste l. ~21), `events.controller.ts` (`STATUSES`,
  l. ~40) : sans `REFUND_WINDOW`. `status-messages.ts` : messages de `REFUND_DEADLINE_REACHED`
  retirés (conditions de §1.6) ; `events.dto.ts` : `refund_deadline`, `refund_deadline_source`
  retirés de la liste des champs et de la sortie, ainsi que `refund_new_number_*`,
  `cash_partial_refund_enabled` ; `events.service.ts` : la lecture de `min_refund_window_days`
  (l. ~268) part avec la règle de borne.
- `events.spec.ts` (21 occurrences), `status.spec.ts`, `participations.spec.ts` : cas
  `REFUND_WINDOW` et `refund_deadline` retirés ; un corps de création ou de mise à jour portant
  encore `refund_deadline` est refusé comme tout champ inconnu (cas ajouté).
- `payout-confirm.spec.ts` (l. ~230) : la condition `PAYOUT_PENDING_ZERO` se lit vers `CLOSED`.

## Subtask T033 : configuration, réglages retirés, `NONE` refusé

- `settings-catalog.ts` : retire `cash_partial_refund_enabled`, `refund_deadline`,
  `refund_new_number_max`, `refund_new_number_hold_hours` (colonnes d'événement) et les
  réglages `refund_policy`, `cash_partial_refund_allowed` ainsi que le genre `refundPolicy` ;
  **garde** `cash_refund_single_max` et `cash_refund_single_max_cap` (caution, C-004).
- `provisional-defaults.ts` (`effectiveRefundDeadline`, `LATE_CLAIM_YEARS`, entrées de
  profil), `cascade.service.ts` (repli de `refund_deadline`, l. ~203), `bounds-validator.ts`
  (règles `refund_deadline`, `min_refund_window_days`, rendu partiel), `messages.ts`,
  `jurisdiction.service.ts` (colonnes lues et écrites : `min_refund_window_days`,
  `late_claim_years`) et `platform.dto.ts` (champs du profil, liste `BREAKAGE` sans `NONE`) :
  retirés ou réduits ; un profil reçu avec `breakage_destination: 'NONE'` est refusé 400 par la
  validation, avant la base.
- Test d'abord : `configuration/removed-settings.spec.ts` : chaque réglage retiré est refusé
  (400, motif du catalogue inconnu) à l'écriture de configuration ; `cash_refund_single_max`
  reste accepté ; `NONE` refusé sur la création d'un profil.
- `platform.spec.ts` (l. 275-333, `'NONE'`) : remplacé par une destination valide, et un cas
  `NONE` → 400 ; `batch-reference.spec.ts` (l. 70, mock) : `'ORGANIZER'`. Les fixtures
  de `configuration-journey.spec.ts` (`min_refund_window_days`, `refund_deadline`) et de
  `cascade.spec.ts` perdent ces champs.
- Mutation : accepter de nouveau `NONE` rougit `platform.spec.ts` ; remettre `refund_policy`
  au catalogue rougit `removed-settings.spec.ts`.

## Subtask T034 : tests de clôture, de scénario, d'événements, de configuration

- `test/scenario/*` : `closing-prep.ts`, `commands.ts`, `closing-journey.spec.ts` suivent le
  cycle `SETTLING → CLOSED` et la numérotation de `scenario_reference.json` ; rejoue le
  scénario de référence jusqu'à `CLOSED` (soldes `expected.after_closing`).
- `test/unit/closing/calculators.spec.ts` : calculateur retiré et ses cas ; `unit/
  configuration/*` : règles, défauts et catalogue retirés. Chaque suite supprimée est nommée dans
  la note (domaine, C-006).

## Validation (base `cashless_wp06`)

- `reset-db`, puis en série : `test/unit/{closing,configuration,offline}`,
  `test/integration/{closing,events,configuration,payouts,statements}`,
  `organization/platform.spec.ts`, `end-to-end/configuration-journey.spec.ts`,
  `invariants-cloture/{concurrency,utc-bounds,internal-sales-commission}.spec.ts`,
  `test/scenario`.
- `eslint`, `prettier --check`, `tsc --noEmit` de l'API verts. Mutations : voir T030, T033.

## Definition of Done

- Parcours de clôture complet jusqu'à `CLOSED` (SC-003), scénario de référence rejoué, aucune
  trace de `REFUND_WINDOW` ni de `refund_deadline` dans `src/` ; `tsc` vert ; suites vertes.
- Compte rendu : suites supprimées ; filtres `// levé par WP09` ; fixtures `NONE` remplacées ;
  à faire relire : `closing-steps.service.ts`, `breakage.ts`.

## Reviewer Guidance

- Une étape exécutable hors `SETTLING`, ou une régularisation encore appelable : bloquant.
- La casse ne compte que `WALLET_PAID` ; aucune écriture pour un portefeuille à zéro ; pas de
  compte de casse négatif. `cash_refund_single_max*` toujours accepté (caution).
- `grep -rn "REFUND_WINDOW\|refund_deadline\|phaseOf" apps/api/src` : vide.
