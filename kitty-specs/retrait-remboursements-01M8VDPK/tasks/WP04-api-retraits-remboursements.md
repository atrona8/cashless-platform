---
work_package_id: WP04
title: API, demandes de remboursement, réclamations et contestations tardives retirées
dependencies: [WP02]
requirement_refs:
- FR-001
- FR-006
- FR-012
- C-006
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 17e023c9b678fd6980f22967cdc3645374df94bb
created_at: '2026-12-02T16:47:36.015496+00:00'
subtasks: [T018, T019, T020, T021, T022, T023]
phase: Phase 2 - Serveur
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/chargebacks/
create_intent: [apps/api/test/support/otp-fixtures.ts, apps/api/test/support/http-call.ts, apps/api/test/support/customer-fixtures.ts, apps/api/test/support/locked-ledger-fixtures.ts, apps/api/test/integration/chargebacks/late-chargeback-refused.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/refunds/**, apps/api/src/late-claims/**, apps/api/src/chargebacks/**, apps/api/src/processes/maintenance-refund-promotion.ts, apps/api/src/processes/maintenance.module.ts, apps/api/src/app.module.ts, apps/api/src/customer-app/me.service.ts, apps/api/src/customer-auth/**, apps/api/src/kyc/kyc-revocation.controller.ts, apps/api/src/statements/account-mappings.service.ts, apps/api/src/statements/statement-categories.ts, apps/api/src/debit-authority/debit-paths.ts, apps/api/src/errors/sqlstate-map.ts, apps/api/src/http/messages.fr.json, apps/api/src/http/messages.en.json, apps/api/src/anomalies/anomalies.dto.ts, apps/api/test/integration/refunds/**, apps/api/test/integration/late-claims/**, apps/api/test/integration/chargebacks/**, apps/api/test/integration/customer-auth/**, apps/api/test/integration/kyc/**, apps/api/test/integration/customer-app/me-refund.spec.ts, apps/api/test/integration/customer-app/me.spec.ts, apps/api/test/integration/invariants-cloture/concurrency.spec.ts, apps/api/test/integration/invariants-cloture/limits-9b.spec.ts, apps/api/test/integration/invariants-cloture/payment-data-exposure.spec.ts, apps/api/test/integration/reconciliation/statement-fixtures.ts, apps/api/test/integration/reconciliation/match-statement-line.spec.ts, apps/api/test/integration/debit-authority/debit-paths-refused.spec.ts, apps/api/test/integration/backoffice/anomalies-classification.spec.ts, apps/api/test/integration/maintenance/purge.spec.ts, apps/api/test/unit/customer-auth/**, apps/api/test/unit/errors/sqlstate-map.spec.ts, apps/api/test/unit/approval/action-registry.spec.ts, apps/api/test/support/otp-fixtures.ts, apps/api/test/support/http-call.ts, apps/api/test/support/customer-fixtures.ts, apps/api/test/support/locked-ledger-fixtures.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 : API, remboursements, réclamations et contestations tardives retirés

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan /
Role : implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles non recopiées ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §1.2, §1.5, §6, §8 (font foi) ;
- `<M>/contracts/api-changes.md` (tableau des opérations retirées) ;
- `<M>/spec.md` US1, US5, FR-001, FR-006, FR-012 ; `<M>/plan.md` IC-02 ; `<M>/research.md` R-08 ;
- `apps/api/src/chargebacks/chargeback.service.ts` (l. 60-135, `RECORD_REFUSALS` l. ~322) ;
- `apps/api/src/customer-auth/customer-auth.service.ts` (l. 50-70, 130-215), `otp-sender.ts` ;
- `apps/api/src/customer-app/me.service.ts` (l. 1-20, 45-60, 120-160) ;
- sources des aides à déplacer (§6) : `test/integration/refunds/{holder-fixtures,
  create-fixtures,refund-flow-fixtures}.ts` et `late-claims/late-claim-fixtures.ts`.

## Objective

Plus aucun module, route, action d'approbation ni tâche de maintenance de remboursement de
solde, de réclamation tardive ou de contestation tardive dans l'API. Une contestation carte
sur un grand livre `LOCKED` est refusée par la base (`CL003`), l'API ne l'écrit nulle part
(écart accepté OP-N222, ADR-309, aucun autre). L'OTP de connexion est intact. `tsc` reste vert :
le contrat n'est retiré qu'en WP09, le serveur cesse d'utiliser les types générés retirés.

## Branch Strategy

- Planification et fusion sur `feat/retrait-remboursements`, worktree par lane. Dépend de
  WP02 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>` d'abord.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude
  --mission retrait-remboursements-01M8VDPK`. Base de test : `cashless_wp04`.

## Périmètre et arbitrages

Inventaire du `grep` obligatoire (198 fichiers pour toute la mission), réduit à ce lot :

- supprimés : `src/refunds/**`, `src/late-claims/**`,
  `src/chargebacks/late-chargeback-action.ts`,
  `src/processes/maintenance-refund-promotion.ts`, `test/integration/refunds/**`,
  `test/integration/late-claims/**`, `customer-app/me-refund.spec.ts`,
  `chargebacks/late-chargeback.spec.ts` (C-006) ;
- retouchés (src) : `app.module.ts`, `customer-app/me.service.ts`,
  `customer-auth/{customer-auth.service,otp-sender}.ts`, `debit-authority/debit-paths.ts`,
  `errors/sqlstate-map.ts`, `http/messages.{fr,en}.json`, `anomalies/anomalies.dto.ts`,
  `statements/{account-mappings.service,statement-categories}.ts`,
  `chargebacks/{chargeback.service,chargebacks.controller,chargebacks.module,
  chargebacks.dto}.ts`, `processes/maintenance.module.ts`,
  `kyc/kyc-revocation.controller.ts` (commentaire) ;
- réduits ou corrigés (tests) : `chargebacks/{approval-routes,chargeback-fixtures}`,
  `customer-auth/{verify-challenge,verify-then-consume,otp-chain}`,
  `kyc/{create,limits,revoke}`, `customer-app/me.spec.ts`,
  `invariants-cloture/{concurrency,limits-9b,payment-data-exposure}`,
  `reconciliation/{statement-fixtures,match-statement-line}`,
  `debit-authority/debit-paths-refused`, `backoffice/anomalies-classification`,
  `maintenance/purge`, `test/unit/customer-auth/otp-chain`,
  `test/unit/errors/sqlstate-map`, `test/unit/approval/action-registry` ;
- non affectés, aucun lot ne les touche : remboursement PSP d'un relevé
  (`src/psp/stripe/stripe-adapter.ts`, `test/unit/psp/**`) ; caution, `refundDeposit`, C-004
  (`src/media/lifecycle/deposit.*`, `src/approval/onsite/onsite-approval.ts`,
  `test/integration/media/{deposit,replace}.spec.ts`, `end-to-end/media-journey.spec.ts`,
  `edge/journal/{journal-support,online-ref-unknown}`, `test/support/seed-cash-session.ts`,
  `organization/tenant.spec.ts`) ; chemins d'exemple ou commentaires
  (`test/unit/approval/act-hash.spec.ts`, `test/unit/architecture.spec.ts`).

Décalage contrat et serveur : jusqu'à WP09, `ProblemCode`, `Wallet.refund` (requis) et les
listes de valeurs du contrat existent encore.

- Un test de conformité (`contractViolations`) qui ne rougit que par un champ que le serveur
  n'émet plus mais que le contrat exige encore (`refund` de `Wallet`) filtre ce seul chemin,
  avec `// levé par WP09` ; liste chaque filtre dans ta note. Jamais de bouchon qui
  continue d'émettre le champ.
- Les mondes de clôture (`closing-world.ts`, `statements-world.ts`) sont alignés par WP06 :
  ne lance pas leurs suites. `concurrency.spec.ts` n'est vérifié ici que sur ses blocs sans
  monde de clôture (`-t 'versements'`) ; WP06 vérifie le reste.

## Subtask T018 : aides de test déplacées avant toute suppression

Crée d'abord les quatre fichiers (noms exportés inchangés, §6), corrige leurs importeurs,
lance `tsc`, et seulement ensuite passe à T019.

- `test/support/otp-fixtures.ts` : `RecordingSender`, `wrongCode` (de `holder-fixtures.ts`).
- `test/support/http-call.ts` : `call` (de `refunds/refund-flow-fixtures.ts`).
- `test/support/customer-fixtures.ts` : `fundedCustomer` et les types qu'il porte (de
  `refunds/create-fixtures.ts`), sans `createRefundWorld` ni `postRefund`.
- `test/support/locked-ledger-fixtures.ts` : `LateWorld` réduit au monde verrouillé (de
  `late-claims/late-claim-fixtures.ts`) : ce qu'il faut pour poser un grand livre `LOCKED`.
- Importeurs : `customer-auth/{verify-challenge,verify-then-consume}.spec.ts`,
  `kyc/{create,limits,revoke}.spec.ts`, `invariants-cloture/*` (trois fichiers),
  `chargebacks/chargeback-fixtures.ts`. `createRefundWorld` et `expectRefundInvariants` :
  supprimés.

## Subtask T019 : modules supprimés

- `grep` des usages avant `git rm` (seuls `app.module.ts`, `me.service.ts` et les tests du lot
  doivent sortir), puis `git rm -r src/refunds src/late-claims` et les fichiers
  `chargebacks/late-chargeback-action.ts`, `processes/maintenance-refund-promotion.ts`.
- `app.module.ts` : retire `RefundsModule`, `RefundsHolderModule`, `LateClaimsModule` et leurs
  imports. `maintenance.module.ts` : retire `RefundPromotionMaintenanceModule` ;
  `purge.spec.ts` : la liste perd `refund-promotion`, le compte passe de 12 à 11.
- `me.service.ts` : retire l'import de `refund-eligibility`, la boucle d'éligibilité, le
  bloc `refund` de `GET /me/wallets`, et `WALLET_REFUND`, `BREAKAGE_REVERSAL` des libellés
  (type `Partial<Record>`). `me.spec.ts` (l. ~147) : l'attente `refund` part.
- `kyc-revocation.controller.ts` : le commentaire cite `late-claims.controller.ts` ; à réécrire.

## Subtask T020 : contestations, action tardive supprimée

- `chargebacks.controller.ts` : retire la route `requestLateChargeback` et
  `LATE_CHARGEBACK_ROLES` ; `chargebacks.module.ts` : retire `LateChargebackActions` ;
  `chargebacks.dto.ts` : le corps de la demande tardive part, `requestWalletUnblock` reste.
- `chargeback.service.ts` : on garde l'appel `record_chargeback(…, late)`. Sur `LOCKED`,
  `late` vaut vrai et la base lève `CL003` (§1.5) : ajoute `CL003` à `RECORD_REFUSALS`, avec
  une raison existante de `mismatch` si le type l'admet, sinon `LEDGER_LOCKED` (signalée).
  La branche `if (late)` qui enregistrait sans écriture disparaît. Le webhook brut reste
  stocké, son traitement est marqué en échec par le chemin `mismatch` actuel. **Aucune**
  anomalie, écriture, demande d'approbation ni ligne `psp_chargeback`.
- Test d'abord, rouge avant le code : `chargebacks/late-chargeback-refused.spec.ts`, sur
  `locked-ledger-fixtures`. Webhook de contestation sur grand livre `LOCKED` : comptages
  avant et après identiques (transactions, `psp_chargeback`, `anomaly`, `approval_request`,
  `audit_log`), événement du webhook en échec. Contestation entre `CLOSED` et le
  verrouillage : écrite comme avant. Doublon de `dispute_id` : inchangé.
- Supprime `late-chargeback.spec.ts` ; réduis `approval-routes.spec.ts` à
  `requestWalletUnblock` ; `chargeback-fixtures.ts` perd les aides de réclamation tardive
  sans objet (`lockLedger` reste).
- Mutation : retirer `CL003` de `RECORD_REFUSALS` (ou rétablir la branche tardive) doit
  rougir le nouveau test.

## Subtask T021 : app festivalier et OTP sans remboursement

- `customer-auth.service.ts` : `ChallengePurpose` devient `'LOGIN'` ; supprime
  `issueChallenge`, la branche `REFUND_HOLDER` de `createChallenge`, de la vérification et
  de la consommation, et `HolderLink` dans `otp-sender.ts` (paramètre `link` de `send`
  compris). Les envoyeurs de test à trois arguments restent valides.
- La connexion ne change **pas** : mêmes codes, même limite par numéro et par adresse, même
  blocage. Les suites `verify-challenge`, `verify-then-consume` et les deux `otp-chain`
  perdent leurs cas `REFUND_HOLDER` et `refundRequestId`, jamais un cas de connexion.
- `me-refund.spec.ts` supprimé ; dans `me.spec.ts`, seule l'attente du bloc `refund` change.

## Subtask T022 : registres communs

- `sqlstate-map.ts` : retire `CL024` (`LATE_CLAIM_INVALID`) et `CL057` ; `CL001`, `CL003`,
  `CL018`, `CL019`, `CL020`, `CL047`, `CL008` gardent leur entrée. `sqlstate-map.spec.ts` :
  lignes `CL024` (l. 41) et `CL057` (l. 80) retirées ; un cas prouve `CL003` → `LEDGER_LOCKED`
  409.
- `messages.{fr,en}.json` : retire `REFUND_NOT_ALLOWED`, `REFUND_WINDOW_CLOSED`,
  `REFUND_ALREADY_OPEN`, `LATE_CLAIM_INVALID` ; `OTP_INVALID`, `OTP_RATE_LIMITED` restent.
- `debit-paths.ts` : retire les entrées des opérations retirées (`createRefundRequest`,
  `createMyRefundRequest`, `listMyRefundRequests`, `confirmRefundRequest`,
  `rejectRefundRequest`, `decideRefundRequestAsHolder`, `approveRefundRequest`,
  `postLateClaim`, `postLateAdjustment`, `requestLateChargeback`). `refundDeposit` reste.
  `refundCashDue`, `refundPartialCash` et `releaseMedia` : WP05. `debit-paths-refused.spec.ts`
  ne lit plus `src/refunds/*` ; ses chemins retirés partent.
- `anomalies.dto.ts` : retire `LATE_CHARGEBACK` et `CASH_TOPUP_OVER_LIMIT` ;
  `anomalies-classification.spec.ts` perd ce second type de son `it.each` (la base refuse
  désormais d'en insérer).
- `statements/{account-mappings.service,statement-categories}.ts` : retire `WALLET_REFUND`,
  `BREAKAGE_REVERSAL` (types `Partial<Record>`, sans attendre WP05). `action-registry.spec.ts`
  prend `LATE_CLAIM` en exemple : une action conservée (`WALLET_UNBLOCK`), même assertion.

## Subtask T023 : tests supprimés, importeurs corrigés

- `git rm -r test/integration/refunds test/integration/late-claims` et les spec du tableau.
  Une ligne par suite supprimée dans la note (domaine, raison C-006).
- `limits-9b.spec.ts` : ne garde que le bloc `redact` (IBAN). `payment-data-exposure.spec.ts` :
  que le premier bloc (lots de versement). `concurrency.spec.ts` : retire le bloc 4
  (décision 14), son en-tête et ses imports.
- `statement-fixtures.ts` : `makeRefund` supprimé ; `match-statement-line.spec.ts` : les cas de
  la décision « 14 » partent, le reste de l'appariement est inchangé.
- `grep -rn "refunds/\|late-claims/" apps/api` : plus aucune occurrence.

## Validation (base `cashless_wp04`)

- `reset-db`, puis en série et ciblé : `test/unit/{customer-auth,errors,approval}/`,
  `test/integration/{chargebacks,customer-auth,kyc,reconciliation,debit-authority}/`,
  `customer-app/me.spec.ts`, `backoffice/anomalies-classification.spec.ts`,
  `maintenance/purge.spec.ts`, `invariants-cloture/{limits-9b,payment-data-exposure}.spec.ts`.
- `eslint`, `prettier --check` sur les fichiers touchés ; `tsc --noEmit` de l'API vert.
- Mutations à noter : `CL003` retiré de `RECORD_REFUSALS` → `late-chargeback-refused` rouge ;
  branche `LOGIN` cassée → `verify-challenge` rouge ; `CL024` remis → `sqlstate-map.spec` rouge.

## Definition of Done

- Modules, routes, tâche de maintenance et suites des domaines retirés partis ; aides
  déplacées d'abord ; `tsc` vert ; suites listées vertes ; test de refus rouge avant le code.
- Compte rendu : fichiers supprimés ; suites réduites (quels cas) ; filtres `// levé par WP09` ;
  écart OP-N222 (le seul) ; à faire relire : `chargeback.service.ts`, `customer-auth.service.ts`.

## Reviewer Guidance

- Contestation sur `LOCKED` : rien (écriture, anomalie, approbation) ne naît ; avant
  verrouillage, elle reste écrite. OTP de connexion inchangé, aucune trace de `REFUND_HOLDER`.
- Aide de test supprimée encore importée, ou attente existante changée hors des blocs
  retirés : bloquant. `grep` de `refund` dans `src/` : seuls caution et relevés PSP restent.
