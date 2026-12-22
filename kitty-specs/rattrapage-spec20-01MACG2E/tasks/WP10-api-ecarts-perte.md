---
work_package_id: WP10
title: Écarts de rapprochement et perte confirmée
dependencies:
- WP05
- WP08
requirement_refs:
- FR-113
- FR-114
- FR-115
- NFR-001
- C-001
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: 4db2362d5def75f432333644974cfce7167fef36
created_at: '2026-12-22T13:32:09.041986+00:00'
subtasks:
- T046
- T047
- T048
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP08 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/other-payments/
create_intent:
- apps/api/src/other-payments/other-payments.module.ts
- apps/api/src/other-payments/other-payment-gaps.controller.ts
- apps/api/src/other-payments/other-payment-gaps.service.ts
- apps/api/src/other-payments/other-payment-loss.controller.ts
- apps/api/src/other-payments/other-payment-loss-action.ts
- apps/api/test/unit/builders/closing/other-payment-loss.spec.ts
- apps/api/test/integration/other-payments/other-payment-fixtures.ts
- apps/api/test/integration/other-payments/gaps.spec.ts
- apps/api/test/integration/other-payments/loss.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/other-payments/**
- apps/api/src/ledger/builders/closing/backoffice.ts
- apps/api/test/integration/other-payments/**
- apps/api/test/unit/builders/closing/other-payment-loss.spec.ts
role: implementer
---
# Work Package Prompt: WP10 : Écarts de rapprochement et perte confirmée

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §1.3 (vue `other_payment_gap`, `record_other_payment_loss`, action `OTHER_PAYMENT_LOSS`), §1.4 (ligne
  `ADJUSTMENT`), §1.5 (`CL082`) ; `<M>/research/guichet.md` R-10 ; `<M>/contracts/contract-delta-guichet.md` (« Demandes d'approbation »,
  « Ajoutées (lectures) ») ; dans `openapi.yaml` de ta lane : `listOtherPaymentGaps`, `OtherPaymentGap`,
  `OtherPaymentLossRequest`, `requestOtherPaymentLoss` ; la note de lane de WP05 (colonnes réelles de la vue) ;
- modèles d'action à deux personnes, mêmes rôles : `apps/api/src/cash-sessions/cash-deposit-action.ts` (entier : l. 20-35
  rôles et charge, l. 37-43 `SQL_FAILURES`, l. 60-99 `request`, l. 101-156 `definition`/`execute`, l. 159-196 `failure` et
  `validatePayload`), `cash-sessions/desk-debt-writeoff-action.ts` l. 116-121 (`guardDecision` : valideur distinct) ;
  contrôleur : `cash-sessions/desk-debt.controller.ts` l. 41-65 (`respondAccepted`, `@Idempotent({ scope: 'bo:', keyUuid: true })`) ;
  module : `cash-sessions/cash-sessions.module.ts` ;
- liste paginée par curseur : `cash-sessions/cash-deposit-list.service.ts` l. 45-76 (`parseCashDepositList`) et l. 122-158,
  contrôleur `cash-deposit-list.controller.ts` ; portée d'un grand livre : `reconciliation/statements.service.ts` l. 45-75
  (`loadLedger`) ;
- écritures : `apps/api/src/ledger/builders/closing/backoffice.ts` l. 15-75 (`requireBackoffice`, `buildAdjustment`),
  `closing/cash.ts` l. 40-44 (payeur des écarts selon `cashDiffBearer`) ; `status-matrix.ts` l. 77, 117, 135 (`ADJUSTMENT`) ;
- tests modèles : `apps/api/test/integration/cash-sessions/cash-deposit.spec.ts` (demande, deux personnes, `FAILED`,
  concurrence), `test/integration/reconciliation/{match-statement-line,statement-fixtures}.ts`.

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

Une personne qui rapproche voit la liste des achats « Autre » sans ligne de relevé (écarts). Une perte confirmée sur un
de ces achats s'écrit par une demande à deux personnes : `ADJUSTMENT` source `BACKOFFICE` au débit du payeur des écarts de caisse
et au crédit de `A-TRANSIT`, une seule fois par achat, jamais sur un achat rapproché ou contre-passé, jamais au-delà de la dette.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP05 (vue, `record_other_payment_loss`, action
  d'approbation en base) et de WP08 (achat « Autre », `ADJUSTMENT` et ses codes) : `merge-deps.sh <lettre>` d'abord.
- Travaille dans le worktree de la lane qui porte WP10 (`lanes.json`). `LC_ALL=C LANG=C spec-kitty agent action implement
  WP10 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- `owned_files` seulement. **Retouche hors carte, une ligne, signalée dans la note** : `apps/api/src/app.module.ts`
  (importer `OtherPaymentsModule` : `interfaces-guichet.md` §3.2). WP07 touche aussi ce fichier : en cas de conflit à la fusion, garde
  les deux lignes.
- **Registre des actions** : `ApprovalActionRegistry` est partagé mais **ne s'édite pas** : chaque action s'y inscrit
  elle-même dans son constructeur (`cash-deposit-action.ts:53`). L'énumération `ApprovalAction` vient du contrat (WP06).
  Rien d'autre à inscrire côté API ; côté back-office (`features/approvals/*`) c'est à WP11.
- **Où se calcule le payeur** : le moteur n'expose la configuration (`cashDiffBearer`) qu'aux constructeurs. Étends
  `AdjustmentPayload` (`backoffice.ts:52`) d'une variante `{ kind: 'OTHER_PAYMENT_LOSS', amount }` que `buildAdjustment`
  transforme en deux lignes selon `ctx.config.cashDiffBearer` (comme `closing/cash.ts:40-44`), `requireBackoffice` et le motif
  obligatoire (`metadata.reason`) **inchangés** ; le chemin `lines` existant reste identique (tests actuels verts).
  `status-matrix.ts` (WP08) admet déjà `ADJUSTMENT` : ne le touche pas ; vérifie par le test que l'écriture passe en
  `RECONCILING` et `SETTLING`.
- Les comptes « Autre » se rapprochent par l'existant (`importAccountStatement`, `matchStatementLine`) : **aucune route
  d'import nouvelle**. Si un test d'import sur un compte `A-AUTRE-*` échoue, c'est un constat à signaler, pas à corriger ici.
- Le rapprochement d'un achat se lit par `external_statement_line.matched_tx_id = other_payment.tx_id` ; l'écart est déjà
  calculé par la vue de WP05 : n'en refais pas le calcul en TypeScript.

## Subtask T046 : `listOtherPaymentGaps`

- **But** : `GET /ledgers/{ledger_id}/other-payments/gaps`, rôles `ORGANIZER_ADMIN`, `OPERATOR_ADMIN`, curseur et `limit`.
- Renvois : `cash-deposit-list.controller.ts:14-33` (rôles, 404 neutre, `access.read`) ; `cash-deposit-list.service.ts:45-76`
  (curseur `base64url` `{t, i}`, `limit` 1 à 200, 422 sur curseur invalide) ; vue `other_payment_gap`
  (`other_payment_id, ledger_id, tx_id, other_method, amount, created_at, cash_session_id`).
- Service : grand livre de l'événement du prestataire (404 sinon), portée comme `listCashDeposits` (OPERATOR_ADMIN du
  prestataire, ou ORGANIZER_ADMIN de l'organisateur de l'événement ; autre rôle : 403 au contrôleur, hors portée : 404), tri
  `created_at DESC, id DESC`. Liste blanche des champs du schéma `OtherPaymentGap` : jamais de `proof`, `reference_suffix`,
  `approved_by` ni de `receipt_photo`. Ajoute si le contrat le déclare un booléen « photo présente » (relis `openapi.yaml`).
- Cas à tester (`gaps.spec.ts`) : quatre achats, dont un rapproché (ligne importée puis `matchStatementLine`), un contre-passé
  (session ouverte) et un en perte : **seul l'achat sans aucune de ces trois issues reste dans la liste** ; pagination (limite 2, curseur) sans doublon ni trou ; curseur falsifié : 422 ; autre événement, autre prestataire :
  404 ; CASHIER, SUPERVISOR : 403 ; `LEGACY` : liste vide ; après rapprochement, l'achat sort de la liste au tour suivant.
- Piège : une ligne de relevé rapprochée à une **anomalie** (`matched_anomaly_id`) ne rapproche pas l'achat : teste-le.

## Subtask T047 : `requestOtherPaymentLoss`, action à deux, `ADJUSTMENT`

- **But** : `POST /ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests` (`202`, rien d'écrit) puis, à
  l'approbation par une autre personne du même rôle, l'écriture de la perte.
- Renvois : `cash-deposit-action.ts` en entier (rôles `ORGANIZER_ADMIN`/`OPERATOR_ADMIN`, portée relue en base) ;
  `desk-debt-writeoff-action.ts:116-121` pour le valideur distinct ; `desk-debt.controller.ts:41-65`.
- Demande : corps `{ amount, reason }` seuls (champ inconnu : 422) ; `amount` entier > 0 ≤ montant de l'achat ; `reason` une ligne
  de 1 à 500 caractères (comme `WRITEOFF_REASON_MAX`). Contrôles **avant** de créer la demande : achat connu du prestataire et
  du grand livre du chemin (404), pas rapproché, pas contre-passé, pas déjà en perte, pas déjà visé par une demande `PENDING`
  (409 `CONFLICT_STATE`). Charge figée : `{ other_payment_id, amount, reason, scope_type: 'EVENT', scope_id }`, portée lue en base.
  Audit : celui du registre d'approbation (`APPROVAL_REQUESTED`).
- Exécution (`execute`) : **tout est relu** (achat, rapprochement, contre-passation, dette) ; `engine.execute({ type:
  'ADJUSTMENT', source: 'BACKOFFICE', idempotencyKey: 'other-payment-loss:<request.id>', createdBy: requestedBy, approvedBy,
  payload: { kind: 'OTHER_PAYMENT_LOSS', amount }, metadata: { approval_request_id, other_payment_id, reason } })`, puis
  `SELECT record_other_payment_loss($1, $2)` avec l'identifiant de la transaction écrite, **dans la même transaction**. Refus de la
  base → demande `FAILED` avec motif lisible (`SQL_FAILURES` comme `cash-deposit-action.ts:38-43`) : `CL007` « Perte supérieure à
  la dette du guichet. », `CL082` « Achat déjà rapproché, contre-passé ou passé en perte. », `CL003`, `CL004`, `CL005`.
- `guardDecision` : valideur ≠ demandeur (le service d'approbation et la base le refont, la garde donne le bon message).
- Cas à tester (`loss.spec.ts`, modèle `cash-deposit.spec.ts`) : demande 202 sans écriture ; approbation par une autre personne :
  `ADJUSTMENT` BACKOFFICE, payeur +montant, `A-TRANSIT` −montant (payeur `ORGANIZER` puis `OPERATOR`), `loss_tx_id` posé, achat
  sorti de la liste des écarts, auteur et valideur tracés ; **auto-approbation : 403, demande `PENDING`, rien d'écrit** ; deuxième
  demande sur un achat déjà en perte : 409 ; approbation d'une demande dont l'achat a été rapproché entre-temps : `FAILED`,
  aucune écriture ; perte au-delà de `A-TRANSIT` (dépôt déjà fait) : `FAILED` (`CL007`) ; deux approbations simultanées de deux
  demandes sur le même achat : une seule passe ; montant partiel (a < achat) accepté une fois, puis refusé (une perte par achat) ;
  autres rôles 403, autre prestataire 404, sans jeton 401, grand livre `LEGACY` 409 ; rejeu de la clé d'idempotence ; **NFR-001** :
  équilibre, soldes en cache, comptes chauds, `issuance_coverage` à 0 après chaque parcours.
- Piège : la dette lue par la demande et celle de l'exécution ne sont pas la même ; ne fais confiance qu'à la seconde (verrou de
  `A-TRANSIT` par la base).

## Subtask T048 : tests des écarts et de la perte

- Unitaire `other-payment-loss.spec.ts` : `buildAdjustment` variante `OTHER_PAYMENT_LOSS` (deux lignes, payeur `ORGANIZER` et
  `OPERATOR`, montant 0 ou négatif refusé, source autre que `BACKOFFICE` refusée, valideur absent ou égal à l'auteur refusé,
  motif absent refusé) ; le chemin `lines` inchangé (copie des assertions de `closing-builders.spec.ts`).
- Fixtures (`other-payment-fixtures.ts`) : achats « Autre » écrits par le moteur de WP08 sur un événement `PLATFORM` (aides de
  `platform-conversion/platform-fixtures.ts`), session de caisse et dette amorcées comme `desk-debt.spec.ts:156` (`fundTransit`).
- Suites existantes vertes sans changement d'attente : `integration/cash-sessions/cash-deposit*.spec.ts`,
  `integration/reconciliation/*`, `integration/approval/*`, `test/unit/builders`, `test/unit/status-matrix.spec.ts`.

## Validation (base `cashless_wp08`)

- Jest ciblé : `test/integration/other-payments`, `test/integration/reconciliation`, `test/integration/approval`,
  `test/unit/builders`, `test/unit/errors/sqlstate-map.spec.ts`.
- **Mutations**, une par contrôle : valideur autorisé = demandeur ; contrôle « déjà rapproché » retiré de la demande puis de
  l'exécution (la base `CL082` doit rougir seule : constate-le) ; borne `amount ≤ achat` retirée ; `record_other_payment_loss`
  non appelée ; payeur codé en dur ; rôle `SUPERVISOR` ajouté ; vue des écarts remplacée par une liste complète.

## Definition of Done

- Code et tests commités ; `eslint`, `prettier --check`, `tsc` verts sur tes fichiers ; retouche d'`app.module.ts` listée.
- Compte rendu : **fichier à faire relire par une personne** : `other-payment-loss-action.ts` et `backoffice.ts` (écriture d'argent
  à deux) ; toute différence avec les noms de colonnes de la vue de WP05.

## Risques et points de sécurité

- Une perte écrite par une seule personne, deux fois ou sur un achat déjà couvert fausse la dette : les trois contrôles sont dans
  l'API **et** dans la base (`CL082`, valideur distinct). N'en retire aucun parce que l'autre « suffit ».
- Aucune donnée de la preuve (suffixe de référence, photo) dans la liste, la charge de la demande, le motif d'échec ni l'audit.
- La portée de la demande vient de la base, jamais du corps.

## Ce que le relecteur doit tenter de casser

Approuver sa propre demande ; écrire deux pertes sur le même achat (deux demandes, deux approbations simultanées) ; une perte sur
un achat rapproché (avant la demande, entre la demande et l'approbation) ou contre-passé ; une perte au-delà de la dette ou de
l'achat ; un corps qui désigne un autre événement ou un autre prestataire ; un rôle de caisse qui lit la liste ou demande ;
un achat rapproché qui reste dans les écarts, ou un achat sans ligne qui en sort ; un curseur qui saute ou répète un achat ;
un `ADJUSTMENT` ordinaire (chemin `lines`) dont le comportement a changé ; une perte qui laisse `issuance_coverage` non nul.
