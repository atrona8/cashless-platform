---
work_package_id: WP05
title: API, guichet de retour, recharge au plafond et types du grand livre
dependencies: [WP04]
requirement_refs:
- FR-003
- FR-004
- FR-009
- FR-010
- SC-002
- SC-004
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 85250b83281f10b3ed7dc326279ef19e9a84b4f1
created_at: '2026-12-02T17:10:10.230027+00:00'
subtasks: [T024, T025, T026, T027, T028, T029]
phase: Phase 2 - Serveur
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/media/lifecycle/
create_intent: [apps/api/test/integration/media/release-breakage.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/ledger/**, apps/api/src/media/lifecycle/release.controller.ts, apps/api/src/media/lifecycle/release.service.ts, apps/api/src/media/lifecycle/cash-due.controller.ts, apps/api/src/media/lifecycle/cash-due.service.ts, apps/api/src/media/lifecycle/partial-refund.controller.ts, apps/api/src/media/lifecycle/partial-refund.service.ts, apps/api/src/media/lifecycle/partial-refund-threshold.ts, apps/api/src/media/lifecycle/return.module.ts, apps/api/src/media/lifecycle/lifecycle.dto.ts, apps/api/src/topups/cash/cash-topup.service.ts, apps/api/src/audit/audit.service.ts, apps/api/test/integration/media/release.spec.ts, apps/api/test/integration/media/release-chaining.spec.ts, apps/api/test/integration/media/release-breakage.spec.ts, apps/api/test/integration/media/cash-due.spec.ts, apps/api/test/integration/media/cash-due-after-replace.spec.ts, apps/api/test/integration/media/partial-cash-refund.spec.ts, apps/api/test/integration/media/partial-cash-refund-concurrency.spec.ts, apps/api/test/integration/media/partial-refund-threshold.spec.ts, apps/api/test/integration/topups/cash-topup.spec.ts, apps/api/test/integration/topups/cash-topup-refusals.spec.ts, apps/api/test/integration/topups/cash-desk-guard.spec.ts, apps/api/test/integration/engine/**, apps/api/test/integration/ledger/refund-reversal-matrix.spec.ts, apps/api/test/integration/cash-sessions/blind-count.spec.ts, apps/api/test/unit/ledger/status-matrix-refund-reversal.spec.ts, apps/api/test/unit/status-matrix.spec.ts, apps/api/test/unit/builders/**]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 : API, guichet de retour, recharge au plafond, types du grand livre

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan /
Role : implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles non recopiées ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §2, §3, §4, §8 (font foi) ; `<M>/contracts/api-changes.md` (`releaseMedia`,
  `createCashTopup`, `MediaRelease*`) ; `<M>/plan.md` IC-03, IC-04 ; `<M>/research.md` R-05,
  R-06, R-07 ; `<M>/spec.md` US2, US4, FR-003, FR-004, FR-009, FR-010 ;
- `apps/api/src/media/lifecycle/release.service.ts` (entier : c'est le cœur du lot) et
  `release.controller.ts` (l. 60-110) ;
- `apps/api/src/ledger/ledger-engine.service.ts` (l. 85-95, 160-240, 260-345, 525-615),
  `status-matrix.ts`, `types.ts`, `builders/festival/topup.ts`, `builders/closing/backoffice.ts`
  (`buildBreakage`, l. 84-120), `builders/registry.ts` ;
- `apps/api/test/integration/media/release-chaining.spec.ts` (forme du monde de test).

## Objective

La restitution d'un bracelet enchaîne, en une transaction : caution rendue, crédits offerts
expirés, solde payé versé en casse, restitution à solde nul (3 000 UV avec caution de 1 000 :
1 000 rendus, 3 000 en casse, SC-002). Une recharge au guichet au-delà du plafond est refusée
sans écriture (`422 WALLET_LIMIT_EXCEEDED`), pile au plafond acceptée (SC-004). Les types
`WALLET_REFUND`, `BREAKAGE_REVERSAL` et leurs écrivains n'existent plus côté serveur. La
caution est inchangée (C-004). **Aucun ajout au contrat** (C-005).

## Branch Strategy

- Planification et fusion sur `feat/retrait-remboursements`, worktree par lane. Dépend de
  WP04 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>` d'abord.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude
  --mission retrait-remboursements-01M8VDPK`. Base de test : `cashless_wp05`.

## Périmètre et arbitrages

Inventaire du `grep` obligatoire (198 fichiers pour toute la mission), réduit à ce lot :

- supprimés : `src/ledger/builders/festival/refund.ts`, `src/media/lifecycle/{cash-due,
  partial-refund}.{controller,service}.ts`, `partial-refund-threshold.ts`,
  `test/integration/media/{cash-due,cash-due-after-replace,partial-cash-refund,
  partial-cash-refund-concurrency,partial-refund-threshold}.spec.ts`,
  `test/integration/engine/topup-cash-split.spec.ts`,
  `test/unit/ledger/status-matrix-refund-reversal.spec.ts`,
  `test/unit/builders/festival/refund-money-account.spec.ts` (C-006) ;
- retouchés (src) : `ledger/{ledger-engine.service,status-matrix,types}.ts`,
  `ledger/builders/{registry.ts,festival/index.ts,closing/backoffice.ts}`,
  `ledger/db/ledger-queries.ts`, `media/lifecycle/{release.controller,release.service,
  return.module,lifecycle.dto}.ts`, `topups/cash/cash-topup.service.ts` (commentaire),
  `audit/audit.service.ts` ;
- réduits ou corrigés (tests) : `media/{release,release-chaining}.spec.ts`,
  `topups/{cash-topup,cash-topup-refusals,cash-desk-guard}.spec.ts`,
  `engine/mini-fixture.ts`, `ledger/refund-reversal-matrix.spec.ts` (réduit aux refus),
  `cash-sessions/blind-count.spec.ts`, `test/unit/status-matrix.spec.ts`,
  `test/unit/builders/{registry.spec,support/scenario-lines,festival/festival-builders.spec,
  closing/closing-builders.spec}` ;
- non affectés ici : caution, `refundDeposit`, `deposit.*` (C-004), voir la liste de WP04.

Cas à trancher dans ce lot :

- Types générés encore complets jusqu'à WP09 : un `Record<TransactionType, …>` ou
  `Record<EventStatus, …>` exigerait les valeurs retirées. Écris `Exclude<TransactionType,
  'WALLET_REFUND' | 'BREAKAGE_REVERSAL'>` et `Exclude<EventStatus, 'CLOSED' |
  'REFUND_WINDOW'>` (sans effet une fois WP09 passé) ; jamais de valeur retirée gardée pour
  faire taire `tsc`.
- `tsc` compile aussi `test/` : une valeur retirée de `types.ts` (dont `refundFee`) est
  retirée dans tout usage hors lot par une retouche hors carte d'une ligne, justifiée dans la
  note : `src/configuration/sql-config-resolver.ts`, `test/integration/configuration/
  sql-config-resolver.spec.ts`, `test/scenario/api-config-{fixture,replay.spec}.ts`,
  `src/debit-authority/debit-paths.ts` (entrées `refundCashDue`, `refundPartialCash`, texte de
  `releaseMedia`), `src/anomalies` s'il reste un usage.
- Le contrôle de conformité du contrat (`MediaReleaseResponse`) ne rougit pas par un champ
  retiré (non requis) ; si une suite rougit par un champ encore requis au contrat, même règle
  que WP04 : filtre `// levé par WP09`, listé dans la note.
- Les matrices transverses (`x-roles-*`, `*-isolation`, `onsite`) sont de WP07 : ne pas lancer.

## Subtask T024 : types, matrice des statuts, constructeurs

- `types.ts` : retire `WALLET_REFUND`, `BREAKAGE_REVERSAL`, `cashDue()`, `refundFee` ;
  garde `BREAKAGE`, `legalBreakage()`. `builders/festival/refund.ts` supprimé (et son
  export dans `festival/index.ts`) ; `backoffice.ts` : `buildBreakageReversal` supprimé,
  `buildBreakage` garde sa signature et perd la ligne `cashDue` (l. ~96) ; `registry.ts` :
  entrées retirées, `satisfies` sur le type `Exclude`.
- `status-matrix.ts` : `EVENT_STATUSES` sans `REFUND_WINDOW` ; types sans les deux retirés ;
  `BREAKAGE` admis en `SETTLING` (clé `closing:<événement>:breakage…` existante) **et** en
  `LIVE`, `CLOSING`, `RECONCILING` pour la seule clé `breakage:<wallet_id>:<assignment_seq>` ;
  `CLOSED_LOCKED` vide ; branche `REVERSAL` d'un `WALLET_REFUND` supprimée.
- Tests d'abord : `status-matrix.spec.ts` (types retirés refusés dans tout statut, `BREAKAGE`
  du guichet admis en `LIVE`/`CLOSING`/`RECONCILING` avec sa clé et **refusé sans** cette clé,
  `CLOSED_LOCKED` vide) ; `registry.spec.ts`, `closing-builders.spec.ts`,
  `festival-builders.spec.ts` perdent les cas retirés. `refund-reversal-matrix.spec.ts` est
  réduit à : un `WALLET_REFUND`/`BREAKAGE_REVERSAL` est refusé par le moteur, jamais écrit.
- Mutation : clé du guichet non exigée → le cas « refusé sans cette clé » rougit.

## Subtask T025 : moteur sans découpage d'une recharge au guichet

- `ledger-engine.service.ts` : supprime `OFFLINE_SPLIT_SOURCES`, la marge dans `enrich`, le
  calcul `over`, l'appel `open_cash_due_anomaly`, le cas `refund_cash_due` (liste des
  fonctions, clé interne, `case` l. ~326) et l'`enrich` `BREAKAGE` sur `CUSTOMER_CASH_DUE`.
  `ledger-queries.ts` : `refundCashDue()` supprimé ; `readTopupHeadroom` **gardé** (recharge
  PSP, `psp-topups.service.ts`).
- `builders/festival/topup.ts` : `buildTopupCash` écrit caisse et `L-WAL-P` pour tout le
  montant ; plus de ligne `cashDue` (l. ~72). La base refuse au-delà (`CL008`).
- Tests : `topup-cash-split.spec.ts` supprimé ; dans `cash-topup.spec.ts` et
  `cash-topup-refusals.spec.ts`, le refus au-delà du plafond (`422 WALLET_LIMIT_EXCEEDED`,
  aucune ligne ajoutée au journal ni aux comptes), et **pile au plafond accepté** (cas neuf si
  absent). `mini-fixture.ts` perd `refundFee`.
- Mutation : rétablir le découpage ou une écriture partielle → le cas « au-delà » rougit.

## Subtask T026 : espèces dues et rendu partiel supprimés côté guichet

- `grep` des usages, puis `git rm` de `cash-due.*`, `partial-refund*` ; `return.module.ts` ne
  déclare plus leurs contrôleurs ni services ; `lifecycle.dto.ts` perd les messages
  `cash_due.*`, `partial_refund.*` et le texte de `release.cash_due`.
- `release.service.ts` : retire `CashDueService`, le calcul `cash_due` de `mediaRow` (anomalie
  `CASH_TOPUP_OVER_LIMIT`) et le refus `release.cash_due`. `cash-topup.service.ts` : le
  commentaire qui cite `cash_due`. `cash-desk-guard.spec.ts` : le cas `refundCashDue` part.
  `blind-count.spec.ts` : la référence aux espèces dues part, l'attente de comptage non.
- Les anomalies `CASH_TOPUP_OVER_LIMIT` ne sont plus créées ; le type est retiré de
  `anomalies.dto.ts` par WP04.

## Subtask T027 : guichet de retour, casse avant restitution

Ordre imposé (§3), une transaction, dans `release.service.ts` :

1. `DEPOSIT_REFUNDED` (clé existante) si caution détenue **et** `refund_deposit_by` fourni ;
2. `PROMO_EXPIRY`, clé `promo-expiry:<wallet_id>:<assignment_seq>`, si crédits offerts > 0 ;
3. `BREAKAGE`, clé `breakage:<wallet_id>:<assignment_seq>`, si solde payé > 0 : réutilise
   `buildBreakage` en lui passant la clé du guichet, partage par le même calcul que l'étape de
   clôture (`breakageOrganizerBps`, destination) ; un portefeuille à zéro n'écrit rien ;
4. `release_media` à solde nul et caution non détenue, sinon `CL020` (inchangé).

- `<assignment_seq>` : le rang déjà utilisé par la clé `promo-expiry` (`media.assignments`,
  nombre de `media_assignment`) ; ne change pas sa source, signale tout écart.
- `release.controller.ts` : `settle_balance` quitte le corps et le code ; `refund_deposit_by`
  reste ; l'enchaînement ne dépend plus de `settle_balance`. La casse tourne à tout appel
  (l'appel vaut confirmation, IC-04) ; la session de caisse n'est exigée que pour la caution.
  `ReleaseChain.settleBalance`, `balance_refund_transaction_id`, le calcul de seuil sur le
  solde et la sortie d'espèces du solde partent ; **aucun champ ajouté** à la réponse.
- Le jeton d'approbation sur place (`cash_refund_single_max`) ne porte plus que sur la caution.
- Autorité de débit `EDGE` : refus `DEBIT_AUTHORITY_EDGE` avant toute écriture (inchangé).
- Tests d'abord, rouges avant le code (`release-breakage.spec.ts` et `release-chaining.spec.ts`) :
  SC-002 (3 000 UV, caution 1 000 : mouvements et soldes exacts, `RELEASED`) ; portefeuille
  à zéro : aucune écriture de casse ; rejeu de la même restitution : aucune écriture de plus
  (clés) ; casse refusée au milieu (par ex. `CL020` provoqué) : tout est annulé, caution
  comprise ; `settle_balance` envoyé : ignoré ou refusé selon la validation actuelle du
  corps, la même que pour tout champ inconnu (vérifie, ne devine pas) ; caution en
  `FROM_BALANCE` : rendue au portefeuille **avant** la casse ; compte de casse jamais négatif.
- Mutations : casse après `release_media` → SC-002 rouge ; clé `breakage:` retirée → rejeu
  rouge ; restitution avant la casse → rouge.

## Subtask T028 : types d'audit retirés

- `audit.service.ts` : retire tous les types d'audit des domaines retirés : `MEDIA_CASH_DUE_
  REFUNDED`, `MEDIA_PARTIAL_CASH_REFUNDED`, `LATE_CHARGEBACK_REQUESTED`, `REFUND_*`,
  `LATE_CLAIM_REQUESTED`, `LATE_ADJUSTMENT_REQUESTED`, `REFUND_HOLDER_DECIDED`. Les anciennes
  lignes d'audit restent en base (lisibles). `grep` d'abord : aucun usage restant.

## Subtask T029 : tests du guichet, de la recharge, du moteur, des constructeurs

- `release.spec.ts` : cas `settle_balance` et `cash_due` retirés ; refus `BALANCE_OUTSTANDING`
  devenu sans objet (le solde passe en casse) ; `DEPOSIT_OUTSTANDING` conservé.
- `release-chaining.spec.ts` : réécrit sur l'ordre §3 ; seuil de la seconde personne sur la
  caution seule (`cash_refund_single_max`).
- `scenario-lines.ts` : `refundFee` retiré. Les suites de caution restent vertes sans changement.

## Validation (base `cashless_wp05`)

- `reset-db`, puis en série : `test/unit/{status-matrix.spec.ts,builders,ledger}`,
  `test/integration/{engine,ledger,media/release*,media/deposit.spec.ts,media/replace.spec.ts,
  topups,cash-sessions}`.
- `eslint`, `prettier --check`, `tsc --noEmit` de l'API verts.
- Mutations à noter avec le test qui doit rougir : voir T024, T025, T027.

## Definition of Done

- Guichet dans l'ordre §3, recharge sans découpage, types et matrice sans remboursement ;
  `tsc` vert ; suites listées vertes ; suites supprimées nommées (domaine, C-006).
- Compte rendu : retouches hors carte (une ligne chacune), mutations, point de doute sur
  `<assignment_seq>`, à faire relire : `release.service.ts`, `status-matrix.ts`.

## Reviewer Guidance

- Casse sans clé idempotente, ordre inversé (restitution avant casse), caution touchée :
  bloquants. Compte de casse négatif : bloquant.
- Recharge au-delà du plafond : rien d'écrit, y compris anomalie ; pile au plafond : acceptée.
- `grep -rn "WALLET_REFUND\|BREAKAGE_REVERSAL\|cashDue\|settle_balance" apps/api/src` : vide.
