---
work_package_id: WP08
title: Achat d'UV au guichet (createDeskTopup)
dependencies:
- WP03
- WP06
- WP07
requirement_refs:
- FR-101
- FR-102
- FR-104
- FR-105
- FR-106
- FR-107
- FR-108
- FR-109
- FR-117
- NFR-001
- NFR-002
- NFR-003
- NFR-007
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T036
- T037
- T038
- T039
- T040
- T041
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP05 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/topups/desk/
create_intent:
- apps/api/src/topups/desk/desk-body.ts
- apps/api/src/topups/desk/desk-topup.controller.ts
- apps/api/src/topups/desk/desk-topup.dto.ts
- apps/api/src/topups/desk/desk-topup.module.ts
- apps/api/src/topups/desk/desk-topup.service.ts
- apps/api/test/integration/topups/desk-guard.spec.ts
- apps/api/test/integration/topups/desk-topup-other.spec.ts
- apps/api/test/integration/topups/desk-topup-refusals.spec.ts
- apps/api/test/integration/topups/desk-topup.spec.ts
- apps/api/test/unit/builders/festival/topup-other.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/topups/desk/**
- apps/api/src/ledger/types.ts
- apps/api/src/ledger/status-matrix.ts
- apps/api/src/ledger/builders/registry.ts
- apps/api/src/ledger/builders/festival/topup.ts
- apps/api/src/configuration/settings-catalog.ts
- apps/api/src/configuration/messages.ts
- apps/api/src/configuration/provisional-defaults.ts
- apps/api/src/debit-authority/debit-paths.ts
- apps/api/src/app.module.ts
- apps/api/test/integration/topups/desk-topup.spec.ts
- apps/api/test/integration/topups/desk-topup-refusals.spec.ts
- apps/api/test/integration/topups/desk-guard.spec.ts
- apps/api/test/integration/topups/desk-topup-other.spec.ts
- apps/api/test/unit/builders/festival/topup-other.spec.ts
- apps/api/test/support/cash-fixtures.ts
- apps/api/src/topups/cash/**
- apps/api/src/closing/calculators/operator-fee.ts
- apps/api/src/operator-console/operator-console.sql.ts
- apps/api/src/statements/account-mappings.service.ts
- apps/api/test/integration/topups/cash-topup.spec.ts
- apps/api/test/integration/topups/cash-topup-refusals.spec.ts
- apps/api/test/integration/topups/cash-desk-guard.spec.ts
role: implementer
---
# Work Package Prompt: WP08 : Achat d'UV au guichet (`createDeskTopup`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §0 (E3), §1.1, §1.4, §1.5, §3.1, §3.2, §4 ; `<M>/contracts/contract-delta-guichet.md` (bloc
  `createDeskTopup`) ; `<M>/occurrence_map.yaml` ; `<M>/research/guichet.md` R-02, R-04, R-05, R-06, R-11, R-12 ;
- à renommer et étendre : `apps/api/src/topups/cash/` (`cash-topup.service.ts` en entier : ordre `:140-260`, refus
  `:268-298`, `topupContent` `:70-84` ; `cash-topup.controller.ts` ; `cash-topup.dto.ts` ; `cash-topup.module.ts`) ;
- moteur : `apps/api/src/ledger/builders/festival/topup.ts:20-84` (`creditWallet`, `buildTopupCash`), `ledger/types.ts:6-34`,
  `ledger/builders/registry.ts:63-67`, `ledger/status-matrix.ts:52-110`, `ledger/ledger-engine.service.ts:116-180` ;
- jeton du superviseur : `apps/api/src/approval/onsite/onsite-approval.ts:42-69, 192-269` (garde optionnelle,
  `consumeOnsiteApproval`, `recordApprovalUse`), modèle de route `apps/api/src/media/lifecycle/release.controller.ts:55-92` ;
- configuration : `configuration/settings-catalog.ts:130-134` (`cash_refund_single_max`) et `:178` (`_cap`), `messages.ts:65-70`,
  `apps/api/src/events/events.dto.ts:20`, lecture du seuil en SQL `media/lifecycle/release.service.ts:219-223` ;
- corps volumineux : `apps/api/src/offline/batches/batch-body.ts` en entier (précédent : analyseur propre à la route,
  identité vérifiée avant lecture), appelé par `processes/bootstrap.ts:265` ; `media/lifecycle/counter-access.ts:93,138` ;
- tests modèles : `apps/api/test/integration/topups/cash-topup.spec.ts` et ses voisins, `apps/api/test/support/cash-fixtures.ts`.

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

Une seule opération, `POST /topups/desk` (`createDeskTopup`), sert les moyens `CASH` (comportement **identique** à
`createCashTopup`, FR-117) et `OTHER` (cinq détails) : écriture `TOPUP_OTHER`, preuve au-delà du seuil de preuve, jeton de
superviseur distinct au-delà du seuil du superviseur, photo du reçu chiffrée par WP07, ligne `other_payment`. L'ancienne
route disparaît (changement en masse). Aucun achat « Autre » hors ligne, hors modèle `PLATFORM` ou hors `ONLINE`.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP03 (base), WP06 (types générés du contrat) et
  WP07 (coffre et `ReceiptsService`) : `bash <R>/docs/passation-RS/scripts/merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- Fichiers : `owned_files`. Retouches **hors carte**, une ligne justifiée chacune dans la note : `processes/bootstrap.ts`
  (un appel `applyDeskTopupBody(app)` à côté de `applyBatchBody`), `events/events.dto.ts:20` (les deux clés de seuil) et le
  SQL des lectures d'événement qui énumère `cash_refund_single_max`, `app.module.ts` (déjà dans la carte).
- **Manques de `interfaces-guichet.md` / de la carte, à signaler** : (a) `other_payment` s'écrit par la fonction
  `record_other_payment(...)` ajoutée par WP03 (lis sa signature dans `0136`) ; il n'y a aucun `INSERT` direct ;
  (b) `attach_cash_tx` ne s'applique pas à `TOPUP_OTHER` (aucune ligne sur `A-CAISSE`) : la session est portée par
  `other_payment.cash_session_id` et `metadata.cash_session_id` ; (c) `apps/api/test/support/cash-fixtures.ts` écrit
  `/topups/cash` : renommé ici ; (d) messages : `apps/api/src/http/messages.{fr,en}.json` et `language.ts` sont à WP06 (déjà
  remplis ; ne pas les écrire) ; (e) autres lecteurs de `TOPUP_CASH` à compléter ou à signaler selon le typecheck et les tests :
  `customer-app/me.service.ts:40`, `statements/statement-categories.ts:94` (libellés), `statements/account-mappings.service.ts:22`,
  `operator-console/operator-console.sql.ts:27`, `closing/calculators/operator-fee.ts:28`. Pour ce dernier, la base de la
  redevance du prestataire exclurait les achats « Autre » : **décision d'argent, ne la tranche pas** ; décris-la au
  porteur (règle 1) et laisse le calcul inchangé.
- **Contenu chaîné de l'idempotence** : `topupContent` (`:70-84`) n'embarque que les 11 champs de
  `packages/shared-rules/src/chained-content.ts`. `type` distingue `TOPUP_CASH` de `TOPUP_OTHER` ; `other_method`, `proof`
  et le jeton n'y entrent pas (norme : `sync_protocol.md` §3.3, hors mission). Vérifie par un test qu'un rejeu de la même
  clé avec un autre `other_method` ou une autre preuve est refusé (`IDEMPOTENCY_KEY_REUSED`) et non rendu comme un rejeu ; si
  le seul contenu chaîné décide, c'est un écart de sécurité : **stop**, décris-le au porteur, continue le reste.
- Le jeton de superviseur présenté sous le seuil est tout de même consommé et son valideur est enregistré (usage
  unique) : à consigner comme choix.

## Subtask T036 : `topups/cash` → `topups/desk`, moyen `CASH` inchangé

- `git mv` des quatre fichiers vers `desk-topup.{controller,service,dto,module}.ts` ; classes `DeskTopup*`, `@Controller
  ('topups/desk')`, `app.module.ts:43,107`, `debit-paths.ts:116-121` (`POST /topups/desk`, `createDeskTopup`, `CREDIT`).
  Suites : `git mv` vers `desk-topup.spec.ts`, `desk-topup-refusals.spec.ts`, `desk-guard.spec.ts`, plus
  `test/support/cash-fixtures.ts` (chemin). **Aucune attente de test existante ne change**, hormis le nom, la route et
  le corps qui porte `method: 'CASH'`.
- DTO : `method` obligatoire (`CASH`|`OTHER`), `other_method`, `proof` ; champs inconnus refusés comme avant ; `CASH` avec
  `other_method` ou `proof` → `invalid` ; `OTHER` sans `other_method` → `invalid`. Les contrôles de forme du contrat (motif
  des 4 caractères, `media_type`) sont refaits ici.
- Cas : les trois suites renommées passent sans autre diff ; `CASH` explicite et la voie sans `method` n'existe plus (le
  contrat le rend obligatoire : vérifie `DeskTopupRequest`).

## Subtask T037 : moyen `OTHER` : compte, `TOPUP_OTHER`, `other_payment`, photo

- Ordre dans **la** transaction (modèle `:140-260`) : terminal `FOR UPDATE`, autorisation, mode `TOPUP_DESK`, devise,
  session, bracelet ; puis pour `OTHER` : `funds_model = 'PLATFORM'` sinon `409 OTHER_PAYMENT_NOT_ALLOWED` ; seuils (T038-T039) ;
  `checkReceipt` de WP07 si photo (`RECEIPT_INVALID`) ; `SELECT ensure_other_payment_account($ledger, $method)` ; moteur
  `TOPUP_OTHER` (source `ONLINE` fixée ici, jamais lue du corps) ; `record_other_payment(...)` ; `ReceiptsService.store(tx,
  otherPaymentId, operatorId, base64)` (`interfaces-guichet.md` §3.1) ; lecture du bracelet consommée ; registre des numéros ;
  audit `CASH_TOPUP` conservé (`after` : `method`, `other_method`, `other_payment_id`, `proof_kind`, jamais la photo).
- Constructeur `buildTopupOther` (`festival/topup.ts`) : `TopupOtherPayload {walletId, otherMethod, amount}` ; lignes de
  `interfaces-guichet.md` §1.4 (`money('A-AUTRE-<suffixe>')` +a, puis `creditWallet`) ; `ctx.fundsModel !== 'PLATFORM'` →
  `BuildError`. Suffixes `WAVE|OM|TPE|VIREMENT|DIVERS` : une table unique, citée dans le test. Vérifie dans
  `ledger-engine.service.ts` comment `money(code)` est résolu (le compte doit exister avant `execute`).
- `types.ts` : `TOPUP_OTHER` à la même place que la contrainte de `0136` (lis-la) ; `registry.ts` : `lines(buildTopupOther)` ;
  `status-matrix.ts` : `TOPUP_OTHER` dans `LIVE_TYPES` seulement (ni `CLOSING`, ni `RECONCILING` : cohérent avec la base).
- Réponse `DeskTopupResult` : `type: 'TOPUP_OTHER'` pour `OTHER`, + `method`, `other_method`, `other_payment_id`.
- Corps de 3 Mio : `desk-body.ts` sur le modèle de `batch-body.ts` (analyseur propre à `POST /topups/desk`, limite 3 145 728
  octets, identité du terminal et de la personne **vérifiée avant** la lecture du corps, `rawBody` gardé pour
  `Content-Digest`), au-delà `413` ; l'analyseur global reste à 100 ko pour toutes les autres routes (test).
- Cas : achat `OTHER`/`WAVE` accepté (lignes, `other_payment`, session, solde, `issuance_coverage.gap = 0`, `ledgerIsSound`) ;
  chacun des cinq moyens ; rejeu même clé = même réponse, rien d'écrit ; même clé, autre moyen ou autre preuve : refus ;
  session absente `409` ; grand livre `LEGACY` `409` et rien d'écrit ; événement non `LIVE` ; bracelet bloqué ou non
  activé comme en espèces ; plafond de solde et mensuel `422` entier, sans découpage ; photo JPEG et PNG 1×1 acceptées,
  GIF, 2 097 153 octets et base64 invalide `422 RECEIPT_INVALID` sans écriture ; corps 3 Mio + 1 `413` ; photo absente des
  journaux et des erreurs (test sur le journal capturé) ; la caution due est prise ensuite comme en espèces.

## Subtask T038 : seuils et plafonds au catalogue de configuration

- `settings-catalog.ts` : `column('other_payment_proof_threshold', {kind: 'amount'}, 'ORGANIZER_ADMIN', {default: 10000,
  cappedBy: 'other_payment_proof_threshold_cap'})` et son pendant `…_supervisor_threshold` (défaut 50000) ; deux
  `setting('…_cap', ['OPERATOR'], {kind: 'amount'}, 'OPERATOR_ADMIN', {default: …})` (défauts 10 000 et 50 000) ; messages
  de refus fr/en dans `messages.ts` sur le modèle de la ligne `:65-70` ; `provisional-defaults.ts` s'il liste les défauts.
- Lecture des seuils dans la transaction de l'achat par le SQL de la ligne `event` du grand livre (modèle
  `release.service.ts:219-223`), **valeurs en vigueur à l'heure de l'achat** ; seuil inclus (`montant ≤ seuil` : rien
  d'exigé).
- Cas : `cascade.spec.ts` (colonnes de la base et catalogue concordent, CHECK de bornes) ; seuil de l'organisateur au-dessus
  du plafond du prestataire refusé ; plafond abaissé ensuite ; valeurs par défaut ; seuils à 0.

## Subtask T039 : jeton du superviseur facultatif, `APPROVAL_REQUIRED`, valideur distinct

- Contrôleur : `@RequiresOnsiteApproval({operationId: 'createDeskTopup', role: 'SUPERVISOR', optional: true, scope: (req) =>
  ({type: 'EVENT', id: requestDevice(req).eventId ?? ''})})` **au-dessus** de `@CounterAuth()` (la garde du jeton s'applique
  après celle du terminal, comme `release.controller.ts:58-64`) ; consommation par `consumeOnsiteApproval` dans la transaction ;
  `approver` et `jti` passés à `record_other_payment`.
- Règles : `amount > seuil du superviseur` sans jeton → `403 APPROVAL_REQUIRED` avant toute écriture ; jeton déjà utilisé,
  émis pour un autre montant, un autre terminal ou une autre opération (`act`, `act_hash`), expiré, ou dont le valideur est le
  caissier ou n'est pas `SUPERVISOR` de l'événement → `403 APPROVAL_INVALID`, rien d'écrit et jeton non consommé en cas de
  refus du travail.
- Cas : 50 000 sans jeton accepté, 50 001 sans jeton refusé, avec jeton valide accepté ; chaque cas de refus ci-dessus ;
  jeton consommé une seule fois (`approval_token_use`), rejeu de la même clé sans second usage.

## Subtask T040 : codes d'erreur, messages, `status-matrix`, `debit-paths`

- **Inscrits par WP06** (propriétaire, dans la mission RS, de `sqlstate-map.ts`, `language.ts` et
  `http/messages.{fr,en}.json`) : vérifier la présence de ce qui suit ; s'il en manque, **le signaler, ne pas l'écrire**.
  `sqlstate-map.ts` (après `:103`) : `CL093` → `OTHER_PAYMENT_NOT_ALLOWED` (409), `CL094` → `OTHER_PAYMENT_PROOF_REQUIRED`
  (422), `CL095` → `APPROVAL_REQUIRED` (403), `CL096` → `OTHER_COUNT_MISSING` (409), `CL082` → `CONFLICT_STATE` (409) ;
  `RECEIPT_INVALID` (422) vient de l'API (WP07). Messages fr et en de `interfaces-guichet.md` §1.5 dans
  `http/messages.{fr,en}.json` ; le `satisfies` de `language.ts` doit faire échouer le typecheck si l'un manque.
- Cas : un test par code (la base refuse, l'API répond avec le bon statut et le bon `code`) ; typecheck vert (code de
  sortie lu directement, jamais `| tail`).

## Subtask T041 : suites `desk-topup*.spec.ts`

- Renommées (T036) puis `desk-topup-other.spec.ts` (nouvelle) pour T037 à T039 ; test unitaire du constructeur
  `topup-other.spec.ts` (équilibre, `C-CONVERSION` soldé, cinq suffixes, `LEGACY` refusé). Imite les fixtures de
  `cash-fixtures.ts` (`createCashWorld`) ; ajoute ce qu'il faut (grand livre `PLATFORM`, session, seuils) dans ce fichier
  seulement. Aucun faux de fournisseur d'identité en production : le jeton de test passe par le faux de test existant.

## Tests

- Test qui échoue **avant** le code pour chaque règle. **Mutation vérifiée au premier plan** de : refus `LEGACY`, session,
  chaque seuil (preuve, superviseur), valideur distinct, usage unique, format et taille de la photo, limite de corps,
  source `ONLINE` fixée, écriture de `other_payment`, plafonds `CL008`/`CL009`. Base : `cashless_wp05`, `reset-db.sh` puis
  Jest d'abord sur les suites du lot, jamais en parallèle d'un autre agent sur la même base (fiche). Couverture des
  anciennes suites : `desk-topup.spec.ts`, `desk-topup-refusals.spec.ts`, `desk-guard.spec.ts`.

## Definition of Done

- Les quatre suites du lot vertes, suites voisines (`topups/*`, `media/*` qui utilisent la recharge) vertes ; typecheck et lint
  verts (codes de sortie lus) ; `git grep createCashTopup` du lot ne garde que les exceptions de l'occurrence map ; note
  de lane : manques (a) à (e), contenu chaîné, jeton consommé sous le seuil, retouches hors carte.

## Risques et points de sécurité

- Écriture d'argent : **à faire relire par une personne** (`desk-topup.service.ts`, `desk-body.ts`). La route ne doit
  jamais lire une photo non authentifiée ; la photo n'est jamais dans un journal, une réponse d'erreur ou un commit.
- Écart accepté de la mission : OP-N324 seul. Tout contrôle retiré ou reporté (contenu chaîné, valideur, limite de corps)
  est soumis au porteur avant le code (règle 1).

## Ce que le relecteur doit tenter de casser

- Un achat « Autre » en ligne sans session, hors modèle `PLATFORM`, avec `source` forcée par le corps, au-delà d'un plafond
  du portefeuille (découpé ?), après `CLOSING`.
- 10 001 sans preuve, 50 001 sans jeton, jeton rejoué, jeton d'un autre montant, valideur = caissier ou sans rôle.
- Une photo GIF déguisée en JPEG, 2 Mio + 1, base64 tronqué, corps de 3 Mio non authentifié (la route lit-elle avant de
  vérifier ?), photo qui apparaît dans un journal ou un message d'erreur.
- Le rejeu d'une clé avec un autre moyen ou une autre preuve ; un `CASH` avec `other_method`.
- Une dérive du moyen `CASH` : comparer octet à octet avec l'ancienne suite.
