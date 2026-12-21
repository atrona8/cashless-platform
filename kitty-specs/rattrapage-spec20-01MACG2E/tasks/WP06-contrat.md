---
work_package_id: WP06
title: Contrat
dependencies:
- WP02
requirement_refs:
- FR-101
- FR-107
- FR-108
- FR-110
- FR-113
- FR-115
- FR-116
- NFR-007
- C-005
- C-007
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: c209ad1c36dba013272abfad7a65b615e93318f2
created_at: '2026-12-21T15:38:28.038615+00:00'
subtasks:
- T027
- T028
- T029
- T030
- T060
- T061
- T062
phase: Phase 2 - Contrat
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP04 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/openapi.ts
- packages/contracts/generated/problem-codes.ts
- packages/contracts/generated/problem-statuses.ts
- packages/contracts/dart/lib/src/generated/models/
- apps/back-office/src/generated/operation-roles.ts
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/check.mjs
- tools/contract-stability/check.test.mjs
- tools/contract-stability/x-roles/roles.json
- apps/api/src/http/messages.fr.json
- apps/api/src/http/messages.en.json
- apps/api/src/errors/sqlstate-map.ts
- apps/api/src/http/language.ts
- apps/back-office/src/server/bff/operations.ts
role: implementer
---
# Work Package Prompt: WP06 : Contrat

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/contracts/contract-delta-guichet.md` (**fait foi sur le contenu**) ; `<M>/interfaces-guichet.md` §0, §1.5, §2 ; `<M>/occurrence_map.yaml` ;
  `<M>/data-model-guichet.md` (champs) ; `<M>/research/guichet.md` R-04, R-05, R-06, R-11 ;
- `packages/contracts/openapi.yaml` : `createCashTopup` `:2522-2590`, `CashTopupRequest` `:18130-18157`, `TopupResult`
  `:18158-`, `countCashSession` `:2921-2989`, `closeCashSession` `:2991-3040`, `CashSession` `:19930-`,
  `EdgeStaffTokenAudit` `:19867-19895` (`route` `:19889`), `Event`/`EventCreate`/`EventUpdate`
  `:21506`, `:21644`, `:21709` (`cash_refund_single_max` : `:21586`, `:21701`, `:21763`), `TransactionType` `:15875`,
  `ApprovalAction` `:20155-20170`, énumération `ProblemCode` `:15824` (et la liste commentée `:15640-15670`), modèle
  d'opération d'approbation `requestDeskDebtWriteoff` `:3836-3880` et de lecture `getDeskDebt` `:3881-` ;
- `tools/contract-stability/check.mjs` (en-tête `:1-40`, retraits `:16-31`, `x-edge-available` `:127-139` et `:399-407`),
  `contract-baseline.json` (`admitted_additions`, `admitted_removals`, `_comment`), `x-roles/roles.json`
  (`createCashTopup` `:530`), `x-roles/apply.mjs`, `check.test.mjs` (`:96`, `:159`, `:669`).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

Le contrat décrit l'opération unique `createDeskTopup` (moyens `CASH` et `OTHER`), retire `createCashTopup` (retrait
déclaré, ADR-307), porte la déclaration par moyen au comptage et à la fermeture, les deux seuils, l'action de perte et
les trois lectures nouvelles. Le code généré (TypeScript, Dart, back-office) est régénéré, jamais écrit à la main ;
`node tools/contract-stability/check.mjs` sort `0`.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Aucune dépendance : en parallèle de la base.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- Fichiers : `owned_files`. **Contrat partagé** : ne rien ajouter ni retirer hors de `contract-delta.md` et des trois
  points de « Compléments obligatoires » ci-dessous ; chaque ajout est pinné dans la référence (liste blanche stricte).
  Ne touche à aucun TypeScript du serveur ni du back-office (les tests qui figent l'empreinte du contrat rougissent :
  corrigés par WP19).
- **Point bloquant à soumettre au porteur avant de coder cette partie (règle 1)** : `check.mjs` (`:29`, `:399-407`) exige
  que l'ensemble des opérations `x-edge-available` reste identique (16) et interdit d'en retirer une ; or
  `createCashTopup` en porte une (`:2540`). Retirer `POST /topups/cash` change l'ensemble, même si `createDeskTopup` la
  porte à son tour (le chemin change). Le retrait est donc **refusé par le contrôle**, et les tests `T7` et `WP10 10`
  (`check.test.mjs:96`, `:669`) prouvent ce refus. Options à décrire au porteur : (1) un remplacement épinglé
  (`{from: 'POST /topups/cash', to: 'POST /topups/desk', decision: 'ADR-351'}`) admis dans `contract-baseline.json` et lu
  par `check.mjs`, avec test ; (2) retirer l'étiquette `x-edge-available` des deux (ensemble de 15) avec décision ;
  (3) garder le chemin `/topups/cash` (exclu : contredit la décision). Ne modifie pas `check.mjs` avant sa réponse ;
  fais le reste, signale ce blocage en tête de la note de lane. Tout assouplissement du contrôle est un écart de sécurité
  du contrat.
- **Compléments obligatoires non listés dans `contract-delta.md` (à signaler à l'orchestrateur)** : (a) `ProblemCode` :
  quatre valeurs `OTHER_PAYMENT_NOT_ALLOWED` (409), `OTHER_PAYMENT_PROOF_REQUIRED` (422), `OTHER_COUNT_MISSING` (409),
  `RECEIPT_INVALID` (422) avec leur puce `:15640-15670` (`interfaces-guichet.md` §1.5) ; (b) `TransactionType` +
  `TOPUP_OTHER`, `TopupResult.type` + `TOPUP_OTHER`, `ApprovalAction` + `OTHER_PAYMENT_LOSS` ; (c) l'énumération
  d'actions d'audit (`apps/back-office/src/generated/audit-codes.ts`) est **générée depuis les sources de l'API** :
  `RECEIPT_VIEWED` n'y entrera qu'avec WP07 ; ne l'écris pas à la main (régénère, constate, signale).
- Les descriptions existantes qui citent `createCashTopup` (`:2855`, `:19240`, `:19249`, `:19301`, `:19462`, `:19645`,
  `:19723` ; recherche aussi `cash-topup`) sont réécrites (changement en masse, `occurrence_map.yaml`) : chaque
  réécriture est une entrée `description` épinglée (forme ADR-215 : texte d'avant et empreinte d'après).

## Subtask T027 : `createDeskTopup`, retrait de `createCashTopup`

- Remplace le bloc `/topups/cash` par `/topups/desk` (`createDeskTopup`, tag `Recharges`, mêmes `security`, `parameters`,
  `x-roles: [SUPERVISOR, CASHIER, DEVICE]`, `x-edge-available` selon la décision du porteur). Ajoute le paramètre
  facultatif `X-Approval-Token` (en-tête ; modèle : `releaseMedia`, grep `X-Approval-Token`).
- Schémas : `DeskTopupRequest` (champs de `CashTopupRequest` + `method` `CASH|OTHER` obligatoire, `other_method`
  (`OtherMethod`), `proof` (`OtherPaymentProof`, `oneOf` discriminé par `kind` : `REFERENCE_SUFFIX` avec
  `reference_suffix` motif `^[A-Za-z0-9]{4}$`, ou `PHOTO` avec `media_type` `image/jpeg|image/png` et `content_base64`,
  `maxLength` cohérent avec 2 Mio décodés ≈ 2 796 204 caractères base64) ; `DeskTopupResult` (= `TopupResult` +
  `method`, `other_method`, `other_payment_id`) ; `OtherMethod` (`WAVE|ORANGE_MONEY|CARD_TPE|BANK_TRANSFER|OTHER`).
  La règle « `other_method` obligatoire si `OTHER`, interdit sinon ; `proof` seulement pour `OTHER` » se dit en
  `description` (le code la fait respecter, WP08) ; n'invente pas de `if/then` que le générateur ne sait pas rendre.
- Réponses : `201`, `400`, `401`, `403` (`APPROVAL_REQUIRED`), `409` (`OTHER_PAYMENT_NOT_ALLOWED`, session absente),
  `413` (corps > 3 Mio : ajoute `#/components/responses/PayloadTooLarge` s'il n'existe pas, signale-le), `422`
  (`OTHER_PAYMENT_PROOF_REQUIRED`, `RECEIPT_INVALID`, `WALLET_LIMIT_EXCEEDED`, `MONTHLY_TOPUP_LIMIT_EXCEEDED`) ; exemples
  pour `CASH` (comme l'existant) et pour `OTHER`/`WAVE` avec `REFERENCE_SUFFIX` (jamais de photo en clair : pas
  d'`example` de `content_base64`, seulement `<base64>`).
- Retrait : `createCashTopup`, `CashTopupRequest` (remplacé), `EdgeStaffTokenAudit.route` : `createCashTopup` →
  `createDeskTopup` (enum : retrait épinglé puis valeur ajoutée).
- Cas à vérifier : `node tools/contract-stability/check.mjs --list-removals` ne cite que les retraits voulus ; aucun `$ref`
  pendant ; `x-roles` présent sur chaque opération nouvelle (contrôle `x-roles.test.mjs`).

## Subtask T028 : comptage, fermeture, `CashSession`, énumération de la passerelle

- `countCashSession` : corps + `other_totals` (tableau d'`OtherCountLine` `{other_method, amount ≥ 0}`, facultatif, un par
  moyen : `uniqueItems` ne suffit pas, dis-le en `description`) ; la vue `AGENT` reste aveugle (le dire).
- `closeCashSession` : réponse inchangée de type (`CashSession`), refus nouveau `409 OTHER_COUNT_MISSING` décrit ; la
  description décrit la fermeture par moyen (une seule écriture, écart total au payeur, `interfaces-guichet.md` §1.4).
- `CashSession` : + `other_lines` (liste d'`OtherCountLine` étendue de `expected_amount`, `difference` : après fermeture
  seulement, comme les champs existants ; `null` pour `AGENT` avant fermeture). Garde les propriétés existantes et
  l'ordre (ajout facultatif seulement).
- Cas : `CashSession` sans `other_lines` reste valide (rétrocompatible) ; `OtherCountLine` seul schéma partagé entre le
  corps du comptage et la lecture (pas de copie).

## Subtask T029 : seuils, action de perte, lectures nouvelles

- `Event`, `EventCreate`, `EventUpdate` : `other_payment_proof_threshold` et `other_payment_supervisor_threshold`
  (entiers `int64`, `minimum: 0`, défaut `10000` et `50000`), sur le modèle de `cash_refund_single_max` (`:21586`,
  `:21701`, `:21763`), réglés par `ORGANIZER_ADMIN` sous plafond du prestataire. Les plafonds du prestataire
  (`other_payment_proof_threshold_cap`, `other_payment_supervisor_threshold_cap`) se décrivent là où le contrat décrit déjà
  `cash_refund_single_max_cap` (`:15558`, description de `createOperatorConfigVersion` : lis-la) ; si ce dernier n'est
  qu'en `description`, fais de même et ne crée aucun champ.
- `requestOtherPaymentLoss` (`POST /ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests`, tag
  `Approbations`, `x-roles: [ORGANIZER_ADMIN, OPERATOR_ADMIN]`, `humanBearer`, `202 ApprovalRequestAccepted`, refus
  `400/401/403/404/409/422`, modèle `requestDeskDebtWriteoff`) ; corps `OtherPaymentLossRequest` `{amount, reason}`
  (`other_payment_id` et `ledger_id` viennent du chemin ; `OTHER_PAYMENT_LOSS` = `{other_payment_id, amount, reason}`
  dans `ApprovalAction`). Nouveau paramètre de chemin `OtherPaymentId` dans `components/parameters` s'il n'existe pas.
- `listOtherPaymentGaps` (`GET /ledgers/{ledger_id}/other-payments/gaps`, `[ORGANIZER_ADMIN, OPERATOR_ADMIN]`, pagination
  par curseur : copie le patron d'une liste paginée existante et son `…Page`) ; schéma `OtherPaymentGap` (colonnes de la
  vue `other_payment_gap`).
- `getOtherPaymentReceipt` (`GET /other-payments/{other_payment_id}/receipt`, mêmes rôles) : réponse `200` en
  `image/jpeg` et `image/png` (`format: binary`), `Cache-Control: no-store` décrit en en-tête, `404` absente, `410`
  effacée, audit `RECEIPT_VIEWED` dit en `description`.
- Cas : refus `403` pour tout autre rôle décrit ; aucune de ces trois opérations n'est `x-edge-available`.

## Subtask T030 : code généré, `contract-baseline.json`, `roles.json`, `check.test.mjs`

- `x-roles/roles.json` : retire `createCashTopup` (`:530`) ; ajoute `createDeskTopup` (mêmes rôles et `source`
  `apps/api/src/media/lifecycle/counter-access.ts:93`, note qui nomme `desk-topup.controller.ts`), `listOtherPaymentGaps`,
  `getOtherPaymentReceipt`, `requestOtherPaymentLoss` (source : le contrôleur attendu, `apps/api/src/other-payments/`
  ou `receipts/` ; si le fichier n'existe pas encore, nomme le chemin prévu de `interfaces-guichet.md` §3). Ensuite
  `node tools/contract-stability/x-roles/apply.mjs` puis `--check`.
- `contract-baseline.json` : une entrée par ajout (chemins, schémas, propriétés, valeurs d'énumération, réponses,
  paramètres, descriptions réécrites) et par retrait (`admitted_removals`, `decision: "ADR-307"`), empreintes calculées
  par l'outil (`check.mjs --list-removals`, `subtreeHash`), jamais à la main ; complète `_comment` (mission C, ADR-351,
  ADR-307). **Le commit qui touche ce fichier contient la ligne** `Décision du porteur : 11/12/2026 ADR-351`
  (`check-baseline-decision.mjs`).
- `check.test.mjs` : les compteurs épinglés (`:159` : « 116 + 194 = 310 »… ) bougent avec les entrées nouvelles ;
  mets-les à jour et ajoute les cas de la mission : retrait de `createCashTopup` admis seulement avec son entrée ; ajout
  non listé refusé ; selon la décision du porteur sur `x-edge-available`, le cas du remplacement.
- Code généré : `npm run generate -w @cashless/contracts` (TypeScript : `generated/openapi.ts`, `problem-codes.ts`,
  `problem-statuses.ts`), `npm run generate:dart -w @cashless/contracts` (si Dart est absent du poste, dis-le : ne recopie
  rien à la main), puis les générateurs du back-office (`apps/back-office/src/generated/operation-roles.ts`, `audit-codes.ts` :
  trouve leur commande dans `apps/back-office/package.json`). Aucun fichier généré édité à la main ; `npm run check -w
  @cashless/contracts` vert.

## Tests

- Pas de TypeScript de test ici : les contrôles sont `node tools/contract-stability/check.mjs` (code **2** avant,
  **0** après), `node tools/contract-stability/check-baseline-decision.mjs`, `x-roles/apply.mjs --check`,
  `node --test tools/contract-stability/`, `npm run check -w @cashless/contracts`, `npm run typecheck -w
  @cashless/contracts`. Lis le **code de sortie** (jamais à travers `| tail`).
- Mutation vérifiée au premier plan : retire une entrée épinglée, constate le refus `2` qui nomme le pointeur, rétablis,
  `cmp` ; idem pour `roles.json` (`apply.mjs --check` échoue).

## Definition of Done

- Contrat conforme à `contract-delta.md` et aux compléments ; retrait déclaré ; code généré régénéré sans écart
  (`generate` puis `git diff --stat` ne montre que le généré attendu) ; contrôles ci-dessus verts ; blocage
  `x-edge-available` soumis au porteur avec ses options ; liste des tests du serveur qui rougissent (pour WP19) dans la note.

## Risques et points de sécurité

- `contract-baseline.json` « ne change que sur décision du porteur » : fichier **à faire relire par une personne**.
- Un contrat plus large qu'`openapi.yaml` ne le dit (rôle ajouté à `x-roles`, `security` plus faible, jeton superviseur
  non décrit) est un écart de sécurité : le contrat de `createDeskTopup` garde exactement les quatre schémas de sécurité
  de `createCashTopup` ; la photo n'a jamais d'exemple ; la lecture de la photo est limitée à deux rôles.

## Ce que le relecteur doit tenter de casser

- Un retrait du contrat qui n'est pas épinglé, ou une opération nouvelle sans `x-roles`.
- Un `x-roles` de `getOtherPaymentReceipt` plus large que `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`.
- Une `description` existante réécrite sans entrée épinglée ; une valeur d'énumération ajoutée sans entrée.
- Un fichier généré différent de la sortie du générateur (régénérer et comparer).
- Le blocage `x-edge-available` : le contrôle a-t-il été assoupli sans décision écrite du porteur ?

## Mission RS : extension à D, F et G (sous-tâches T060 à T062)

Ce lot porte **tout** le contrat de RS. La partie C ci-dessus est inchangée (`<M>/contracts/contract-delta-guichet.md`,
décision du 11/12/2026). La partie D, F, G suit `<M>/contracts/contract-delta.md` (accepté le 21/12/2026,
`DM-01MACH8TSRFVC8F2SV9SK5J22G`) et `<M>/interfaces.md` §1, §2, qui **font foi** sur les noms.

### T060 — Contrat D, F, G
- `releaseMedia` (`confirmed_breakage`, réponses `409 BREAKAGE_MISMATCH`, `422 BREAKAGE_CONFIRMATION_REQUIRED`,
  `409 DEPOSIT_NOT_REFUNDABLE`) ; écriture de la caution d'un lot (`409 DEPOSIT_FROZEN`).
- Versements : états `PREPARED`, `BLOCKED`, champs `due_date`, `prepared_at`, `blocked_reason` ; `validatePayout`,
  `blockPayout`, `unblockPayout`, `validatePayoutResult` ; `confirmPayout` réservé au `PLATFORM_ADMIN` pour le
  versement unique ; `requestPayoutBatch` (`409` en `PLATFORM`) ; `getOperatorPayoutJustification` lisible par le
  `PLATFORM_ADMIN` ; délai de versement (contrat de l'organisateur, profil) ; jours fermés du prestataire
  (`operator_id`, `409 CLOSED_DAY_LOCKED`) ; `confirmRoyaltyPayment` (`payout_id`, `409 ROYALTY_PAYOUT_MISMATCH`).
- `getOperatorDashboard` (`CLOSING_LATE`, `PAYOUT_BLOCKED`, `ENROLLMENT_FAILURES`) ; réglages d'enrôlement (3 à 10,
  6 ; 5 à 200, 20).
- `x-roles` et `roles.json` à jour ; `contract-baseline.json` : chaque ajout et retrait pinné avec
  `Décision du porteur : 21/12/2026 ADR-413`.

### T061 — Codes et messages de toute la mission
- `ProblemCode` de `interfaces.md` §1 et de `interfaces-guichet.md` §1.5 ; messages fr et en
  (`apps/api/src/http/messages.*.json`) ; `language.ts` (`satisfies` : le typecheck de l'API doit rester vert) ;
  `sqlstate-map.ts` : `CL093` à `CL101`. Ces deux fichiers appartiennent désormais à ce lot (plus à WP08).

### T062 — Génération et opérations du back-office
- Régénérer TypeScript, Dart, `operation-roles.ts` ; déclarer les nouvelles opérations dans
  `apps/back-office/src/server/bff/operations.ts` (désormais à ce lot) ; `node tools/contract-stability/check.mjs` = 0.
- Après ce lot, prévenir l'orchestrateur : le Jest du back-office est à relancer (tout ajout au contrat change les
  rôles générés).
