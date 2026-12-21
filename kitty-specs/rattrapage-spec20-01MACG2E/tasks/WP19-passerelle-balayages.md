---
work_package_id: WP19
title: Passerelle et balayages transverses
dependencies:
- WP06
- WP08
- WP09
- WP10
- WP13
- WP15
- WP17
requirement_refs:
- FR-105
- FR-116
- FR-117
- NFR-007
- C-005
- C-004
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T049
- T050
- T051
- T052
- T099
- T100
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP09 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/end-to-end/
create_intent:
- apps/api/test/unit/contracts/mission-c-strip.ts
- apps/api/test/integration/end-to-end/x-roles-cases/mission-c.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/other-payments.cases.ts
- apps/api/test/integration/end-to-end/occurrence-map-c.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/gateway/src/operations/counter/**
- apps/gateway/src/processes/served-operations.ts
- apps/gateway/src/queue/staff-audit-feed.ts
- apps/gateway/src/staff/staff-token.guard.ts
- apps/gateway/src/staff/tolerance-audit.ts
- apps/api/test/integration/end-to-end/**
- apps/api/test/unit/contracts/**
- apps/api/test/integration/docs/**
- apps/api/test/support/mission-11b-operations.ts
- tools/demo-data/seed-backoffice-demo.ts
- apps/gateway/test/**
- apps/api/test/unit/idempotency/device-key-offline.spec.ts
- .github/CI.md
- tools/demo-data/seed-platform-demo.ts
role: implementer
---
# Work Package Prompt: WP19 : Passerelle et balayages transverses

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/occurrence_map.yaml` (entier), `<M>/interfaces-guichet.md` §3.2 (ligne `end-to-end/x-roles-cases/*`, `device-auth-cases/*`) et §4 ;
  `<M>/contracts/contract-delta-guichet.md` (« Modifiée », ligne `EdgeStaffTokenAudit.route`) ; les notes de lane de WP08 (noms réels
  des classes et fichiers renommés) et de WP06 (contrat régénéré) ;
- passerelle : `apps/gateway/src/operations/counter/counter.controller.ts` l. 33-48 (`@Post('topups/cash')`,
  `@ServedOperation('createCashTopup')`), `cash-topup.service.ts` l. 1-30 et l. 160-185 (`route: 'createCashTopup'` de l'audit
  de tolérance), `apps/gateway/src/processes/served-operations.ts` l. 24-40, `queue/staff-audit-feed.ts` l. 9-33 (type et
  ensemble `ROUTES`), `staff/staff-token.guard.ts` l. 18, `staff/tolerance-audit.ts` l. 8-12 ; tests
  `apps/gateway/test/counter/{contract,staff-guard-conditions,staff-token}.spec.ts` (l. 45, 65, 86, 105, 107) ;
- balayages de l'API : `test/integration/end-to-end/x-roles-cases/topups.cases.ts` (l. 4-13), `registry.ts` (lit le dossier :
  un fichier `*.cases.ts` de plus suffit), `device-auth-cases/cash-topup.cases.ts` (entier), `topup-isolation.spec.ts` l. 165-190,
  `cash-concurrency.spec.ts` l. 73, `topup-journey.spec.ts` l. 72 et 259, `topup-latency.spec.ts` l. 10 et 132 ;
- empreintes : `apps/api/test/unit/contracts/mission-w-strip.ts` (modèle d'aide), `device-keys-503.spec.ts` l. 20-70 (chaîne
  `withoutMission…`), `receive-psp-webhook-12b1.spec.ts`, `contract-step1-2.0.spec.ts`, `contract-additions-9b.spec.ts`,
  `contract-refund-removal.spec.ts` ; `apps/api/test/integration/docs/api-docs.spec.ts` ;
- listes d'exclusion à la main : `apps/api/test/support/mission-11b-operations.ts`,
  `end-to-end/operator-console-isolation-cases/registry.ts` l. 14, `backoffice-isolation-cases/registry.ts`,
  `backoffice-isolation-cases/cash-deposits.cases.ts` (modèle d'un cas de lecture par grand livre).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

Le changement en masse `createCashTopup` → `createDeskTopup` est terminé hors base, serveur de WP08 et documents : passerelle,
cas x-roles, cas d'authentification des terminaux, balayages d'isolement, tests d'empreinte du contrat et documentation
interactive suivent le contrat de WP06, sans qu'aucun test existant change d'attente. La passerelle ne sert jamais le moyen
« Autre ». Un contrôle rejouable prouve qu'il ne reste que les occurrences prévues par l'occurrence map.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP06, WP08, WP09, WP10 : `merge-deps.sh <lettre>` d'abord,
  puis `reset-db` sur `cashless_wp09`. Une des dernières lanes : attends que les quatre soient fusionnées dans ta lane.
- Travaille dans le worktree de la lane qui porte WP19 (`lanes.json`). `LC_ALL=C LANG=C spec-kitty agent action implement
  WP19 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- `owned_files` seulement. Hors carte à ne **pas** toucher : tout ce qui est à WP08 (dont `test/support/cash-fixtures.ts`, qui
  porte `/v1/topups/cash` à la ligne 146 et `topupBody` : WP08 y ajoute `method: 'CASH'`), à WP06 (code généré, `roles.json`),
  `docs/**` (WP20 et orchestrateur).
- **Le corps de `createDeskTopup` exige `method`** (contrat WP06) : tout corps posté dans les tests de ta carte reçoit
  `method: 'CASH'` ; sinon 422 et un test « rouge » qui n'est pas une régression de logique.
- Attentes **inchangées** : seuls changent les noms (opération, chemin `/topups/desk`, classes, fichiers) et le champ `method`.
  Une attente qui change pour une autre raison est un constat à signaler, pas à « corriger ».
- Le nom d'action d'audit `CASH_TOPUP` ne change pas (`occurrence_map.yaml`, `logs_telemetry`) ; les noms de fichiers de la
  passerelle (`cash-topup.service.ts`) : renomme-les en `desk-topup.service.ts` seulement si WP08 l'a fait pour l'API et si
  l'import reste lisible ; sinon garde le nom et dis-le (catégorie `filesystem_paths`: `manual_review`).

## Subtask T049 : passerelle, renommage seul, `OTHER` jamais servi

- **But** : la passerelle sert `createDeskTopup` (`POST /topups/desk`) avec les mêmes preuves qu'aujourd'hui, et refuse le moyen
  « Autre ».
- Renvois : `counter.controller.ts:33-47` (chemin, `@ServedOperation`, nom de méthode), `served-operations.ts:36`,
  `cash-topup.service.ts:174` (`route:` de l'audit de tolérance), `staff-audit-feed.ts:27` et `:32`, `staff-token.guard.ts:18`,
  `tolerance-audit.ts:8-12`.
- Règle : `method: 'OTHER'` (ou `other_method`, `proof` présents) est refusé **avant** toute écriture locale, avec le refus
  `OTHER_PAYMENT_NOT_ALLOWED` (409, mêmes champs de problème que l'API) : l'achat « Autre » est en ligne seulement (E3 de
  `interfaces-guichet.md`). `method: 'CASH'` suit le chemin d'aujourd'hui sans autre changement ; `method` absent : 422 comme l'API.
- Nom de route de l'audit : `createDeskTopup` (énumération `EdgeStaffTokenAudit.route` du contrat). Si des lignes **déjà
  persistées** portent l'ancien nom, le lecteur de la file les accepte en lecture seule (aucune écriture de l'ancien nom) : vérifie
  s'il existe un stockage persistant avant d'ajouter cette tolérance, et consigne le choix dans la note.
- Cas à tester (`apps/gateway/test/counter/*`) : le test de contrat (`contract.spec.ts:45`) pointe `createDeskTopup` →
  `/topups/desk` et reste une opération `x-edge-available` du contrat régénéré ; `CASH` servi comme avant (les assertions de
  `staff-token` et `staff-guard-conditions` reprises à l'identique, nom de route changé) ; `OTHER` refusé sans écriture dans la
  file ni dans le journal local ; l'ancienne route `/topups/cash` répond 404 ; la liste des opérations servies
  (`SERVED_OPERATION_IDS`) ne contient plus `createCashTopup`.
- Piège : la passerelle ne contrôle ni seuil ni preuve ni superviseur : elle refuse `OTHER`, c'est tout. Ne recopie aucune règle
  de l'achat « Autre » côté passerelle.

## Subtask T050 : cas x-roles, cas d'authentification des terminaux, matrices

- **But** : les matrices de rôles et de preuves couvrent `createDeskTopup` et les trois opérations nouvelles.
- Renvois : `x-roles-cases/topups.cases.ts:5-13` (renomme l'opération, le chemin `/topups/desk`, ajoute `method: 'CASH'`) ;
  `device-auth-cases/cash-topup.cases.ts` (renomme le fichier en `desk-topup.cases.ts`, clé `'POST /topups/desk'`, contrôleur
  `DeskTopupController`, `method: 'CASH'` dans le corps) ; `topup-isolation.spec.ts:178-189`.
- Nouveau fichier `x-roles-cases/mission-c.cases.ts` : un cas par opération nouvelle, **rôles lus dans le contrat** (jamais
  recopiés) : `listOtherPaymentGaps` (`ORGANIZER_ADMIN`, `OPERATOR_ADMIN`), `getOtherPaymentReceipt` (mêmes rôles),
  `requestOtherPaymentLoss` (mêmes rôles). Si un cas ne peut pas être joué par le faux d'identité, `unplayable` avec la raison
  et le test qui le prouve, comme `topups.cases.ts:16-27`.
- Cas à tester : la matrice `x-roles-matrix.spec.ts` vert avec les quatre cas ; `device-auth-matrix.spec.ts` vert (preuves du
  terminal pour `POST /topups/desk` : même résultat qu'avant) ; un balayage qui liste les contrôleurs du serveur ne trouve plus
  `CashTopupController`.
- Piège : `registry.ts` échoue si deux cas visent la même opération : ne laisse pas l'ancien et le nouveau fichier.

## Subtask T051 : empreintes du contrat, `api-docs`, balayages d'isolement

- **But** : remettre au vert, sans changer d'attente, ce qui suit le contrat.
- Empreintes : les tests de `test/unit/contracts` comparent le contrat courant, **privé des ajouts des missions récentes**, à une
  empreinte figée. Écris `mission-c-strip.ts` sur le modèle de `mission-w-strip.ts` : `withoutMissionC(spec)` retire du contrat
  courant tout ce que la mission ajoute (`/topups/desk`, `/ledgers/{ledger_id}/other-payments/gaps`, `/other-payments/{…}/receipt`,
  `/ledgers/{…}/other-payments/{…}/loss/approval-requests`, les schémas `OtherMethod`, `DeskTopupRequest`, `DeskTopupResult`,
  `OtherPaymentProof`, `OtherCountLine`, `OtherPaymentGap`, `OtherPaymentLossRequest`, `OTHER_PAYMENT_LOSS` de `ApprovalAction`,
  `other_lines`, `other_totals`, les quatre réglages) et **remet** `createCashTopup` / `/topups/cash` / `CashTopupRequest` retirés
  (copie-les depuis le contrat de `main` : `git show main:packages/contracts/openapi.yaml`), de sorte que l'empreinte de `main`
  soit retrouvée. Comme l'aide de W, elle **lève une erreur si un ajout attendu manque** (aucune neutralisation silencieuse).
  Branche-la en tête de la chaîne `load()` de `device-keys-503`, `receive-psp-webhook-12b1`, `contract-step1-2.0`,
  `contract-additions-9b`, `contract-refund-removal`. **Aucune constante d'empreinte ne change** ; si une empreinte rougit
  encore, ton aide oublie quelque chose : trouve quoi (diff canonique), ne recalcule pas la constante.
- `api-docs.spec.ts` : lance-le ; ne corrige que ce que le changement de contrat casse (compte, présence de l'opération).
- Balayages d'isolement : lance `topup-isolation`, `configuration-isolation`, `media-isolation`, `backoffice-isolation`,
  `operator-console-isolation`, `isolation-sweep`. Chaque opération nouvelle doit y être classée :
  `backoffice-isolation-cases/other-payments.cases.ts` (lecture des écarts et de la photo d'un grand livre/achat de A par le
  personnel de B : 403 ou 404, aucune donnée de A dans la réponse ; modèle `cash-deposits.cases.ts`, amorçage par INSERT du
  propriétaire) ; `topup-isolation.spec.ts:178` renommé `createDeskTopup` avec `method: 'CASH'` ; les listes d'exclusion à la main
  (`MISSION_11B_OPERATIONS`, `OPERATOR_CONSOLE_OPERATIONS`) ne reçoivent une opération que si le message d'échec du balayage la
  nomme : consigne chaque ajout dans la note (c'est la « consigne seule » de `CLAUDE.md`, à remplacer après la 14f).
- Autres tests de la carte qui postent sur la route : `cash-concurrency.spec.ts:73`, `topup-journey.spec.ts:72` et `:259`,
  `topup-latency.spec.ts:10` (import `topups/cash/cash-topup.service` → `topups/desk/desk-topup.service`) et `:132`.

## Subtask T052 : contrôle de l'occurrence map

- **But** : un test rejouable qui échoue s'il reste une occurrence hors exceptions.
- `end-to-end/occurrence-map-c.spec.ts` : lit `occurrence_map.yaml` (paquet `yaml`, déjà importé par
  `test/unit/contracts/device-keys-503.spec.ts`), exécute `git grep -l createCashTopup` sur l'arbre suivi, retire les chemins couverts par les
  `exceptions` (motifs de l'occurrence map : migrations `0*.sql`, `*generated*` SQL, `kitty-specs/[!g]*`, `docs/passation-*`,
  `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, `docs/CHANGEMENTS*.md`, `PROMPTS-A-ENVOYER.md`) et exige une liste vide
  **hors** `docs/**` et `PRD.md`, qui restent à WP20 et à l'orchestrateur : le test les exclut en l'écrivant dans un commentaire.
  Ajoute la vérification sœur des identifiants dérivés : plus aucun `topups/cash`, `CashTopupController`, `CashTopupService`,
  `CashTopupModule`, `CashTopupRequest` dans `apps/` et `packages/contracts/` (code généré compris), à l'exception de l'action
  d'audit `CASH_TOPUP` (chaîne différente : `grep -w`).
- Cas à tester : le test échoue sur une copie fautive (une occurrence ajoutée dans un fichier non exempté : mutation, au
  premier plan) et passe sur l'arbre réel.
- Constat à signaler (hors carte, pas à toi) : `docs/02-use-case-diagram.md` et `docs/spec-index.json` citent `createCashTopup`
  et ne sont à aucun lot ; ni `docs/CHANGEMENTS*.md` ni `PROMPTS-A-ENVOYER.md` ne sont à renommer.

## Validation (base `cashless_wp09`)

- Jest de l'API, depuis `apps/api`, **un fichier à la fois** : `test/integration/end-to-end/{x-roles-matrix,device-auth-matrix,
  topup-isolation,topup-journey,cash-concurrency,occurrence-map-c}.spec.ts`, les quatre balayages d'isolement,
  `test/unit/contracts`, `test/integration/docs`. Jest de la passerelle : depuis `apps/gateway`, `npx jest test/counter`.
- `node tools/contract-stability/check.mjs` vert (rien à y changer : WP06). `tsc` de l'API **et** de la passerelle.
- **Mutations** : `OTHER` accepté par la passerelle ; ancienne route `/topups/cash` remise ; `withoutMissionC` sans la vérification
  « ajout attendu présent » ; un cas x-roles aux rôles recopiés à la main ; une occurrence réintroduite.

## Definition of Done

- Code et tests commités ; `eslint`, `prettier --check`, `tsc` verts (API et passerelle) ; hors carte listé ; `git grep` de T052 propre.
- Compte rendu : listes d'exclusion à la main touchées (une par une), choix sur les lignes persistées de l'audit, noms de
  fichiers de la passerelle renommés ou non.

## Risques et points de sécurité

- La passerelle est le seul chemin hors ligne du guichet : elle ne doit **jamais** servir `OTHER` (pas de preuve ni de
  superviseur possibles hors ligne). C'est un contrôle de sécurité, avec test et mutation.
- Une aide `withoutMissionC` trop permissive masque une dérive du contrat : elle doit lever une erreur sur tout ajout absent.

## Ce que le relecteur doit tenter de casser

Envoyer `method: 'OTHER'` à la passerelle (avec et sans `proof`, `other_method`) ; appeler `/topups/cash` sur l'API et sur la
passerelle ; un cas x-roles dont les rôles ne viennent pas du contrat ; une constante d'empreinte modifiée ; une opération du
contrat absente des balayages d'isolement ; `createCashTopup` encore présent hors exceptions ; un test existant dont une attente
a changé sans rapport avec le nom ou `method` ; un `.sql` généré ou une migration touchée.

## Mission RS : extension à D, F et G (sous-tâches T099 et T100)

### T099 — Balayages d'isolement et `x-roles` des nouvelles opérations
- Ajouter aux cas de `apps/api/test/integration/end-to-end/**` (isolement du back-office, `x-roles`) chaque opération
  nouvelle ou modifiée de `<M>/interfaces.md` §2 : `validatePayout`, `blockPayout`, `unblockPayout`,
  `validatePayoutResult`, `confirmPayout` (rôles changés), jours fermés du prestataire, `getOperatorPayoutJustification`
  (plateforme). Chaque cas prouve : rôle autorisé → succès ; autre rôle → 403 ; autre prestataire → 404 sans oracle.
- Mettre à jour les listes d'exclusion tenues à la main (`MISSION_11B_OPERATIONS`, `OPERATOR_CONSOLE_OPERATIONS` :
  consigne de `CLAUDE.md`) si les balayages le demandent.

### T100 — Passerelle
- La passerelle ne sert ni les versements ni `releaseMedia` avec casse confirmée hors ligne : vérifier
  `apps/gateway/src/processes/served-operations.ts` ; un test qui échoue si l'une d'elles devient servie.
