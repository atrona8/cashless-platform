---
work_package_id: WP09
title: Contrat aligné - retraits
dependencies:
- WP07
- WP08
requirement_refs:
- FR-013
- SC-001
- C-005
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 4add794eff19e6c931df6c2330becac931002832
created_at: '2026-12-02T18:34:34.347848+00:00'
subtasks: [T041, T042, T043, T044, T045]
phase: Phase 3 - Contrat
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/unit/contracts/contract-refund-removal.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- packages/contracts/dart/**
- packages/contracts/scripts/generate.mjs
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/x-roles/roles.json
- tools/export/files/REPONSE-ENDPOINTS-FESTIVALIER.md
- apps/api/test/unit/contracts/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP09 : Contrat aligné - retraits

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role :
implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (ne la recopie pas), ce prompt, puis seulement :

- `<M>/interfaces.md` §5, §6 (codes de problème) et §8 ; `<M>/contracts/api-changes.md` (**liste
  exacte des retraits : elle fait foi**) ; `<M>/research.md` R-09, R-10 ; `<M>/spec.md` FR-013,
  SC-001, C-005 ;
- `tools/contract-stability/check.mjs` tel que WP08 l'a livré (en-tête : sérialisation de
  l'empreinte, `--list-removals`, `--adr-file`) ; `check-baseline-decision.mjs` ;
  `x-roles/apply.mjs` (`--check`, `--repin`) ;
- `packages/contracts/openapi.yaml` : repère chaque retrait par `grep -n` sur les `operationId` et
  noms de `api-changes.md` (les numéros de ligne changent à chaque retrait) ;
- `packages/contracts/scripts/generate.mjs` (cas `LATE_CLAIM_INVALID`, l. ~48-60) et `package.json`
  ;
- `apps/api/test/unit/contracts/*.spec.ts` : surtout `contract-additions-9b.spec.ts`,
  `contract-gateway-v2.spec.ts` (modèle d'un test « aucun retrait » de la mission A, ici inversé),
  `receive-psp-webhook-12b1.spec.ts` et `device-keys-503.spec.ts` (empreintes figées du contrat).

## Objective

Le contrat servi (`openapi.yaml`) ne contient plus aucune opération, aucun schéma, aucun champ,
aucune valeur ni aucun texte du remboursement de solde, des réclamations tardives, du rendu partiel
et des espèces dues ; chaque retrait est épinglé dans la référence de stabilité avec la décision
ADR-307 ; les types TypeScript et Dart suivent ; le document des routes du festivalier est aligné.
**Aucun ajout** (C-005).

## Branch Strategy

- Branche de planification et de fusion : `feat/retrait-remboursements`. Worktree alloué par lane.
- Dépend de WP07 et WP08 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>` avant de
  commencer.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission
  retrait-remboursements-01M8VDPK`.

## Périmètre et arbitrages

- **Retraits seulement.** Seules écritures nouvelles admises : les textes réécrits des opérations
  gardées (liste de `api-changes.md`, « Textes à réécrire »). Un champ, une valeur ou une réponse
  que tu juges utile d'ajouter est **signalé, pas fait**. `cash_refund_single_max` (et `_cap`)
  reste.
- **Le serveur a cessé d'utiliser ce qui est retiré** (WP04 à WP07). Si `tsc` ou un test rougit à
  cause d'un type retiré, c'est un **oubli d'un lot serveur** : tu le **signales** (fichier,
  symbole), tu ne le corriges pas en silence (hors de ta carte).
- Deux sortes de retrait : (a) ce que la **référence épinglée** (`d2a7c538`) contient :
  `admitted_removals` (empreinte et décision) ; (b) ce qu'une mission **postérieure** a ajouté (9b,
  9c, 10a, 11b, 12b, A : leurs entrées sont dans `admitted_additions`) : l'ajout disparaît du
  contrat, donc son entrée `admitted_additions` est **retirée** ; si l'ajout reste mais rétrécit
  (schéma `Anomaly` sans deux valeurs de `kind`, `Event` sans des champs), son empreinte est
  **recalculée**, et seulement à la baisse (le contenu d'après est inclus dans celui d'avant ;
  compare avant d'épingler). Une entrée devenue sans objet qui reste est une erreur.
- **Fichiers à faire relire par une personne** : `tools/contract-stability/contract-baseline.json`.

## Subtask T041 — Opérations, schémas, paramètre et étiquette retirés

- Retire de `openapi.yaml` les **13 opérations** de `api-changes.md` (méthode et chemin : tableau du
  document), le chemin entier quand il ne reste aucune méthode, l'étiquette « Remboursements »
  (liste `tags` de tête et toute opération gardée qui la porterait), le paramètre `RefundRequestId`,
  et les **11 schémas** listés (`PartialCashRefundCreate` à `RefundRequestBackofficeCreate`).
- Vérifie **chaque nom** par `grep -n` avant de le retirer (le contrat a pu bouger depuis le 02/12)
  ; un nom absent ou une opération supplémentaire que tu juges liée : signale-le.
- Après coup, deux `grep -n -i -E` sur `openapi.yaml` : `RefundRequest|PartialCash|CashDue`,
  puis `LateClaim|late-adjust|late-claims|refund-requests|cash-due|partial-cash`. Seuls restent
  des mots de la
  caution (`refundDeposit`, `refund_deposit_by`, `DEPOSIT_REFUNDED`) ou de `cash_refund_single_max`.
  Aucun `$ref` pendant : `npm run check -w @cashless/contracts` et `check.mjs` le montrent.

## Subtask T042 — Champs, valeurs et textes

- Suis le tableau « Champs et valeurs retirés » de `api-changes.md` ligne à ligne :
  `settle_balance`, `balance_refund_transaction_id`, `TransactionType` (2 valeurs), `REFUND_WINDOW`
  dans `EventStatus`, `DeviceConfig.status`, `EdgeEventSettings.status`, `ClosingStep`
  (`OPERATOR_FEE_REGULARIZATION`, textes de phase et de `refund_deadline`), cinq champs de `Event`,
  `EventCreate`, `EventUpdate`, `Wallet.refund` **et son entrée dans `required`**,
  `min_refund_window_days`, `late_claim_years` et `NONE` de `breakage_destination` (lecture et
  écriture), `ApprovalAction` (3 valeurs), `Anomaly.kind` (2 valeurs), `ProblemCode` (4 valeurs
  **et** leurs puces de statut dans la description ; `OTP_INVALID` et `OTP_RATE_LIMITED` restent),
  `RemainingBalances` (`cash_due`, s'il est présent), réglages `refund_policy` et
  `cash_partial_refund_allowed` (opérateur et prestataire) avec leurs textes.
- Textes à réécrire (opérations gardées), sans rien ajouter : `releaseMedia` (ordre : caution,
  crédits offerts expirés, casse, restitution à solde nul ; plus d'espèces dues ni de demande de
  remboursement ; le jeton d'approbation sur place ne porte que sur la caution), `receivePspWebhook`
  (contestation sur grand livre verrouillé refusée, webhook gardé), `openCashSession`,
  `createCashTopup` (refus `422 WALLET_LIMIT_EXCEEDED` au plafond, plus de reliquat),
  `/approval-requests`, en-tête du contrat (l. 57, 69-71, 80-81), paramètre d'approbation sur place,
  `ProblemCode.description`. Reprends la formulation de `SPECIFICATION.md` du moment ; en cas de
  doute sur un texte, garde l'ancien et signale-le.
- Les exemples (`example`, `examples`) qui citent une valeur ou un champ retiré sont corrigés dans
  le même geste ; un exemple resté faux est un défaut de ce lot.
- Le décompte des opérations `x-edge-available` (16) ne bouge pas : aucune des 13 ne le porte.

## Subtask T043 — `roles.json` et référence de stabilité

1. `tools/contract-stability/x-roles/roles.json` : retire les **13 entrées** des opérations retirées
   (et leurs mentions éventuelles dans `_notes` et `doubt`). `node
   tools/contract-stability/x-roles/apply.mjs` puis `… --check` : code 0 ; relis `git diff` du
   contrat et de la référence : seules les lignes `x-roles` et les entrées `extension` des
   opérations retirées disparaissent.
2. **Empreintes** : `node tools/contract-stability/check.mjs --list-removals` (WP08) donne, pour
   chaque retrait par rapport à la référence, pointeur et `sha256`. **Compare la liste à
   `api-changes.md`** : elle doit contenir tout ce que le document retire (si la référence le
   contient) et rien d'autre. Un retrait en plus ou en moins : arrête-toi, c'est une erreur de T041
   ou T042.
3. `contract-baseline.json` : ajoute le tableau `admitted_removals` (une entrée `removal` par
   sous-arbre, une `enum-removal` par valeur d'`enum` ou d'étiquette retirée, la `required` de
   `Wallet` selon la forme de WP08), toutes avec `"decision": "ADR-307"` ; retire les entrées
   `admitted_additions` devenues sans objet ; recalcule celles qui ont rétréci (voir arbitrages) ;
   complète `_comment` d'une phrase « Mission B (retrait des remboursements), décision du porteur du
   01/12/2026 (ADR-307) : retraits épinglés (`admitted_removals`), entrées d'ajouts devenues sans
   objet retirées. Aucun ajout. » (les descriptions réécrites de la référence entrent comme les
   entrées `description` existantes, ADR-215).
4. `node tools/contract-stability/check.mjs` : code 0, **aucune** ligne `REFUSÉE`, et chaque retrait
   `ADMISE` ; `node tools/contract-stability/check-baseline-decision.mjs` : décision consignée.
5. **Commit** : le message contient la ligne exacte `Décision du porteur : 01/12/2026 (ADR-307)`,
   puis la ligne `Co-Authored-By` de la fiche. Le commit qui touche la référence est celui-là, et
   lui seul.

## Subtask T044 — Génération TypeScript et Dart

- Depuis la racine de la lane : `npm run generate`, puis `npm run generate:dart -w
  @cashless/contracts` (jamais d'édition à la main de `generated/**` ni de `dart/**`). Dans
  `scripts/generate.mjs`, retire le cas spécial `LATE_CLAIM_INVALID` (fonction
  `statusesFromMentions` et son appel) si plus aucun code n'en a besoin ; sinon garde-le et dis
  pourquoi.
- Le SDK Dart peut manquer sur le poste (le script le dit et sort 0) : **ne prétends pas** que Dart
  est régénéré ; signale « Dart non régénéré, à faire par l'orchestrateur ou la CI » et ne commite
  aucun fichier Dart écrit à la main.
- `npm run check -w @cashless/contracts` (types à jour) ; `npx tsc --noEmit -p
  apps/api/tsconfig.json` et `npm run typecheck` : verts. Rouge : voir les arbitrages (signalement,
  pas de correction silencieuse).

## Subtask T045 — Tests du contrat et document des routes festivalier

- **Nouveau** `apps/api/test/unit/contracts/contract-refund-removal.spec.ts` (modèle :
  `contract-gateway-v2.spec.ts`, ici dans l'autre sens) : (1) les 13 `operationId` et leurs chemins
  sont absents ; (2) les 11 schémas, le paramètre et l'étiquette sont absents ; (3) chaque champ et
  chaque valeur du tableau de `api-changes.md` est absent (dont `Wallet.required`) ; (4)
  `cash_refund_single_max`, `refundDeposit`, les routes `/customer-auth` et les `OTP_*` sont
  présents ; (5) **aucun ajout** par rapport à `git show main:packages/contracts/openapi.yaml` :
  aucune opération, chemin, schéma, propriété, valeur d'`enum`, réponse ni paramètre nouveau
  (C-005). Lis `main` par `git show` ; si `main` est introuvable, le test **échoue** avec un message
  clair, il ne passe pas en silence.
- **Mutations** : remets `refundCashDue` dans une copie du contrat : cas 1 rouge ; ajoute un champ :
  cas 5 rouge ; retire `refundDeposit` : cas 4 rouge.
- **Tests existants** de `unit/contracts/` : ajuste les compteurs et listes
  (`contract-additions-9b.spec.ts` : opérations, chemins, schémas ajoutés par 9b, 9c, 11b ; le test
  « 9c, exactement les ajouts décidés » disparaît avec ses ajouts) en **expliquant par un
  commentaire** chaque nombre changé (« moins N : retiré par la mission B, ADR-307 ») ; jamais un
  contrôle assoupli pour passer. Les empreintes figées de `receive-psp-webhook-12b1.spec.ts` et
  `device-keys-503.spec.ts` (contrat de `main` privé de leurs textes) sont recalculées comme l'a
  fait la mission A, avec un commentaire qui cite ADR-307 et la mission B.
- Autres tests qui lisent le contrat hors de `unit/contracts/`
  (`unit/configuration/settings-catalog.spec.ts`, `integration/docs/api-docs.spec.ts`,
  `end-to-end/*-isolation.spec.ts`, `x-roles-matrix.spec.ts`, `test/support/contract-schema.ts`) :
  **ne les modifie pas** ; lance-les s'ils ne demandent pas de base ; signale ceux qui rougissent
  avec la cause (ils appartiennent à WP06 ou WP07).
- `tools/export/files/REPONSE-ENDPOINTS-FESTIVALIER.md` : retire les routes `/me/refund-requests` et
  `/refund-requests/{id}/holder-decision`, la section « Éligibilité » et ses exemples (`refund`), la
  colonne `refund { … }` de `GET /me/wallets` et l'exemple JSON ; ajoute en tête une ligne datée «
  mis à jour le <date> : remboursement de solde retiré (mission B, ADR-309), voir la note aux
  équipes ». Garde le reste et le style du document ; `grep -n -i refund` ne laisse que la caution,
  s'il y en a.

## Validation

- `node --test tools/contract-stability/check.test.mjs
  tools/contract-stability/check-baseline-decision.test.mjs
  tools/contract-stability/x-roles/x-roles.test.mjs` ; `npm run check:stability` ; `npm run check -w
  @cashless/contracts` ; `npx tsc --noEmit -p apps/api/tsconfig.json`.
- Depuis `apps/api` : `npx jest test/unit/contracts --runInBand --forceExit` (pas de base
  nécessaire).
- **Mutations de la référence** (fiche commune) : (a) change un caractère d'une empreinte
  `admitted_removals` : `check.mjs` code 2 ; (b) supprime une entrée `enum-removal` : code 2 ; (c)
  ajoute une propriété quelconque au contrat : code 2 (C-005). Rétablis, `cmp`, `git status --short`
  propre.
- SC-001 : liste `git diff main -- packages/contracts/openapi.yaml | grep "^-.*operationId"` : 13
  lignes, les mêmes que le tableau de `api-changes.md` ; colle-la dans la note (WP10 en a besoin).

## Definition of Done

- Contrat, référence, rôles, types TypeScript (et Dart si le SDK existe), test, document festivalier
  commités ; `check:stability`, `check -w @cashless/contracts`, `tsc` et `unit/contracts` verts.
- Un seul commit touche la référence, avec la ligne `Décision du porteur : 01/12/2026 (ADR-307)`.
- Compte rendu : liste des retraits et des textes réécrits ; entrées de référence retirées,
  recalculées, ajoutées (nombres) ; tests hors carte rouges ; oublis de lots serveur trouvés ; Dart
  régénéré ou non.

## Reviewer Guidance

- `git diff main -- packages/contracts/openapi.yaml` : **que des lignes retirées**, plus les textes
  réécrits de `api-changes.md`. Une ligne ajoutée hors de ces textes est bloquante (C-005).
- Régénère `generated/**` toi-même et compare ; relance `--list-removals` et vérifie que chaque
  empreinte de la référence est celle que tu obtiens, et chaque décision `ADR-307`.
- Tente d'ajouter un champ, de retirer une valeur non listée, de retirer `required` d'un autre
  schéma : `check.mjs` doit refuser (code 2). Vérifie qu'aucune entrée sans objet ne subsiste.
- `refundDeposit`, `cash_refund_single_max`, `/customer-auth` : intacts.
