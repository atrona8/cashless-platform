---
work_package_id: WP07
title: API, matrices transverses et inventaire NFR-002
dependencies: [WP06]
requirement_refs:
- NFR-001
- NFR-002
- SC-005
- FR-011
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 905aa1fc9acfcfc3b5f6aaa9b71a37ad1bb77db4
created_at: '2026-12-02T18:18:00.701020+00:00'
subtasks: [T035, T036, T037]
phase: Phase 2 - Serveur
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/
create_intent: [apps/api/test/integration/transverse/no-balance-refund.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/test/integration/end-to-end/x-roles-cases/**, apps/api/test/support/mission-9b-operations.ts, apps/api/test/integration/invariants-cloture/isolation-9b.spec.ts, apps/api/test/integration/end-to-end/device-auth-matrix.spec.ts, apps/api/test/integration/end-to-end/device-isolation.spec.ts, apps/api/test/integration/end-to-end/media-isolation.spec.ts, apps/api/test/integration/end-to-end/topup-isolation.spec.ts, apps/api/test/integration/end-to-end/topup-journey.spec.ts, apps/api/test/integration/end-to-end/media-port-swap.spec.ts, apps/api/test/integration/end-to-end/identity-journey.spec.ts, apps/api/test/integration/approval/onsite.spec.ts, apps/api/test/integration/transverse/no-balance-refund.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 : API, matrices transverses et inventaire NFR-002

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan /
Role : implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles non recopiées ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §1.8 (inventaire NFR-002 côté base), §6 ; `<M>/contracts/api-changes.md`
  (13 opérations retirées) ; `<M>/plan.md` IC-07 ; `<M>/spec.md` NFR-001, NFR-002, SC-005 ;
- `test/integration/end-to-end/x-roles-matrix.spec.ts` (l. 90-290 : ce que la matrice exige du
  contrat et des cas) et `x-roles-cases/registry.ts` ;
- `test/integration/end-to-end/device-auth-matrix.spec.ts` (l. 95-110, 165-205, 375-405),
  `media-isolation.spec.ts` (l. 185-205, 690-705), `media-port-swap.spec.ts` (l. 55-110) ;
- `test/support/mission-9b-operations.ts`, `invariants-cloture/isolation-9b.spec.ts`
  (l. 1-10, 140-160, 225-260) ; `approval/onsite.spec.ts` (l. 20-60, 105-120, 190-215) ;
- `test/integration/edge/routes/edge-routes-named.spec.ts` (modèle d'introspection du routeur).

## Objective

Les matrices de rôles, d'isolation, d'authentification d'appareil et d'approbation sur place ne
citent plus aucune opération retirée ; leurs décomptes sont ceux du contrat **après** WP09.
Un test d'inventaire prouve qu'aucune route servie ne sort d'argent d'un solde vers un
festivalier et qu'aucune fonction exécutable par un rôle `cashless_*` n'écrit `WALLET_REFUND` ou
`BREAKAGE_REVERSAL` (NFR-002). Les parcours de paiement et de recharge sous le plafond passent
sans changement de leurs attentes (SC-005).

## Branch Strategy

- Planification et fusion sur `feat/retrait-remboursements`, worktree par lane. Dépend de
  WP06 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>` d'abord.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude
  --mission retrait-remboursements-01M8VDPK`. Base de test : `cashless_wp07`.
- Lot de tests seulement : aucun fichier de `src/` ; une retouche hors carte est signalée.

## Périmètre et arbitrages

Inventaire du `grep` obligatoire (198 fichiers pour toute la mission), réduit à ce lot :

- supprimés : `x-roles-cases/refunds.cases.ts` (C-006) ;
- réduits ou corrigés : `x-roles-cases/{customer-app,media,approvals,registry}.ts`,
  `test/support/mission-9b-operations.ts` (20 → 18), `invariants-cloture/isolation-9b.spec.ts`,
  `end-to-end/{device-auth-matrix,device-isolation,media-isolation,topup-isolation,
  topup-journey,media-port-swap,identity-journey}.spec.ts`, `approval/onsite.spec.ts` ;
- nouveau : `transverse/no-balance-refund.spec.ts` ;
- non affectés : `end-to-end/media-journey.spec.ts` et `media/{deposit,replace}.spec.ts`
  (caution, `refundDeposit` : C-004) ; les autres fichiers du `grep` sont rangés dans WP04,
  WP05, WP06 ou déclarés non affectés dans leur tableau.

Cas à trancher dans ce lot :

- **Matrices lues dans le contrat.** `x-roles-matrix`, `media-isolation`, `device-auth-matrix`,
  `device-isolation`, `topup-isolation` et `isolation-9b` dérivent leurs opérations de
  `openapi.yaml`, qui ne perd les 13 opérations qu'en WP09. Écris les cas et les décomptes de
  l'état **après** WP09 (pas de cas pour une opération retirée, pas de valeur figée du contrat
  actuel). Ces suites ne peuvent donc être entièrement vertes qu'avec WP09 : ici, la preuve est
  que leurs seuls échecs sont, par nom, les opérations retirées encore au contrat (liste dans
  la note) ; l'orchestrateur relance les suites après WP09.
- `media-port-swap.spec.ts` borne par `git diff` les contrôleurs de la mission 4 : les lots
  WP04 à WP06 ont supprimé `cash-due.controller.ts`, `partial-refund.controller.ts` et réduit
  `release.controller.ts`. Mets à jour les listes et la tolérance (`MISSION_9C_NEW_CONTROLLER`,
  `MISSION_6_CONTROLLERS`, bornes de lignes de `release.controller.ts`, motif `settle_?balance`)
  en les **resserrant** à ce qui reste, jamais en les élargissant.
- `device-auth-matrix.spec.ts` : `BASE_CONTROLLERS` perd `CashDueController` et
  `PartialRefundController` ; la garde de terminal des routes restantes (`releaseMedia`,
  `refundDeposit`) reste exigée et testée.
- `onsite.spec.ts` : la route de test et les jetons utilisent `refundCashDue` comme nom d'acte ;
  remplace par `releaseMedia` (acte conservé), mêmes assertions, même exigence de seconde
  personne ; le nom du fichier-source des actes n'est plus cité.

## Subtask T035 : matrices des rôles et des opérations 9b

- `x-roles-cases/refunds.cases.ts` supprimé (`listRefundRequests`, `createRefundRequest`,
  `approveRefundRequest`, `confirmRefundRequest`, `rejectRefundRequest`, `postLateClaim`,
  `postLateAdjustment`, …) et retiré de `registry.ts` ; `customer-app.cases.ts` perd
  `createMyRefundRequest`, `listMyRefundRequests`, `decideRefundRequestAsHolder` ;
  `media.cases.ts` perd `refundCashDue`, `refundPartialCash` (garde `refundDeposit`) ;
  `approvals.cases.ts` perd `requestLateChargeback`. Recoupe avec la liste de
  `contracts/api-changes.md` : treize opérations, toutes absentes des cas.
- `mission-9b-operations.ts` : retire `postLateAdjustment`, `createRefundRequest` ; l'en-tête
  dit 18 opérations. `isolation-9b.spec.ts` : cas des deux opérations retirés, `toHaveLength(18)`
  (l. ~238), titre du test et l. 1 ; le contrôle contre `contract-additions.md` de la mission
  9b (document historique, **jamais modifié**) compare à « fichier moins les deux retirées »,
  comptage `refund_request` (l. ~231) retiré de la requête de preuve.
- Mutation : remettre `createRefundRequest` dans la liste → `isolation-9b` rouge sur le décompte.

## Subtask T036 : matrices de bout en bout et approbation sur place

- `device-isolation.spec.ts` (l. 420-425 : `POST /media/{}/cash-due-refunds` retiré, la ligne
  `deposit/refund` reste), `device-auth-matrix.spec.ts` (cas `cash-due-refunds`,
  `partial-cash-refunds`, contrôleurs de base), `media-isolation.spec.ts` (cas `refundCashDue`,
  `refundPartialCash` ; le décompte `toBe(48)` → valeur du contrat après WP09 : `48 − 2` si les
  deux opérations en font partie, vérifie par le contrat), `topup-isolation.spec.ts`
  (`requestLateChargeback`), `topup-journey.spec.ts` (l. ~228 : le rendu des espèces dues part
  du parcours ; le reste du parcours est inchangé), `identity-journey.spec.ts` (étape
  `refundCashDue` : retirée avec sa propre assertion, rien d'autre).
- `media-port-swap.spec.ts` et `onsite.spec.ts` : voir les arbitrages.
- Mutation : remettre `cash-due.controller.ts` dans `BASE_CONTROLLERS` → la matrice rougit.

## Subtask T037 : inventaire NFR-002 côté API

Nouveau `test/integration/transverse/no-balance-refund.spec.ts`, vert sur la chaîne WP04 à
WP06 et rouge si un seul des retraits est défait (mutations ci-dessous) :

1. **Routes servies.** Monte l'application complète (`createTestApp`) et lis le routeur Express
   (`getHttpAdapter().getInstance().router.stack`, comme `edge-routes-named.spec.ts`). Liste
   fermée des chemins interdits : `/refund-requests` (et sous-chemins), `/me/refund-requests`,
   `/ledgers/{id}/late-claims`, `/ledgers/{id}/late-adjustments`,
   `/chargebacks/{id}/approval-requests`, `/media/{id}/cash-due-refunds`,
   `/media/{id}/partial-cash-refunds`. Aucune ne répond (404, pas 401/403 : la route n'existe
   pas). Seul chemin contenant `refund` admis : `/media/{id}/deposit/refund` (caution, C-004).
   Les processus (`src/processes/*`) ne montent aucun de ces chemins non plus.
2. **Fonctions de la base.** Par la connexion propriétaire : aucune fonction `public` dont un
   rôle `cashless_*` a `EXECUTE` (`has_function_privilege`) ne s'appelle `refund_cash_due%`,
   `refund_request_%`, `promote_due_refund_requests`, `check_late_claim` ; aucune ne contient
   `'WALLET_REFUND'` ni `'BREAKAGE_REVERSAL'` dans `prosrc`, hors `post_transaction` ; la table
   `refund_request` n'existe pas ; aucune ligne de `event_status_transition` ne cite
   `REFUND_WINDOW`.
3. **Écriture directe.** Par `cashless_app`, `post_transaction` avec `WALLET_REFUND` puis avec
   `BREAKAGE_REVERSAL` : refus `CL001`, aucune ligne ajoutée au journal ; et par le moteur du
   serveur (`LedgerEngineService`), les mêmes types : refus avant écriture.
4. **Aucune sortie d'argent d'un solde.** Un bracelet à solde positif : restitution (`releaseMedia`)
   → seule la caution sort de la caisse ; la somme des écritures vers une caisse ou un compte PSP
   hors caution est nulle pour ce portefeuille.
- Mutations (au premier plan, restaurées, `cmp` + `git status`) : ajouter un contrôleur
  temporaire `@Post('refund-requests')` → cas 1 rouge ; `CREATE FUNCTION refund_cash_due_x`
  avec `GRANT EXECUTE … TO cashless_app` (sur la base du lot, puis `DROP`) → cas 2 rouge ;
  retirer la garde `CL001` n'est pas faisable ici (migration) : note que `tests_refund_removal.sql`
  la couvre.

## Validation (base `cashless_wp07`)

- `reset-db`, puis en série : `test/integration/transverse/no-balance-refund.spec.ts`,
  `test/integration/approval/onsite.spec.ts`, `end-to-end/{media-port-swap,identity-journey,
  topup-journey}.spec.ts`, puis les matrices du périmètre (voir T035) pour relever leurs échecs.
- `eslint`, `prettier --check`, `tsc --noEmit` de l'API verts.

## Definition of Done

- Aucune opération retirée dans les cas, listes et décomptes ; inventaire NFR-002 vert et
  prouvé rouge par mutation ; `tsc` vert.
- Compte rendu : liste, par nom, des échecs restants des matrices (opérations retirées encore
  au contrat, à relancer après WP09) ; décomptes recalculés avec leur calcul ; à faire relire :
  `no-balance-refund.spec.ts`.

## Reviewer Guidance

- Une tolérance de `media-port-swap` élargie, un cas conservé pour une opération retirée, un
  décompte figé sur l'ancien contrat : bloquants.
- Le test d'inventaire doit rougir si une route de remboursement revient (le vérifier soi-même
  par la mutation) ; `/media/{id}/deposit/refund` reste admis et testé.
