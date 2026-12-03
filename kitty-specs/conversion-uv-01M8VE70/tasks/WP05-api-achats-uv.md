---
work_package_id: WP05
title: Serveur - moteur et achats d'UV par C-CONVERSION
dependencies: [WP02, WP04]
requirement_refs:
- FR-002
- FR-003
- FR-004
- NFR-002
- NFR-003
- SC-001
- SC-005
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-conversion-uv-01M8VE70
base_commit: a17b59345a33b784b127693d186ff858f55a86a6
created_at: '2026-12-03T16:08:17.274701+00:00'
subtasks: [T020, T021, T022, T023, T024]
phase: Phase 3 - Serveur
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/ledger/
create_intent: [apps/api/test/unit/builders/festival/topup-platform.spec.ts, apps/api/test/integration/platform-conversion/platform-fixtures.ts, apps/api/test/integration/platform-conversion/topup-conversion.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/ledger/types.ts, apps/api/src/ledger/builders/registry.ts, apps/api/src/ledger/status-matrix.ts, apps/api/src/ledger/builders/festival/topup.ts, apps/api/src/ledger/builders/closing/cash.ts, apps/api/src/ledger/builders/closing/index.ts, apps/api/src/ledger/db/ledger-queries.ts, apps/api/src/ledger/ledger-engine.service.ts, apps/api/src/statements/account-mappings.service.ts, apps/api/test/unit/builders/festival/topup-platform.spec.ts, apps/api/test/integration/platform-conversion/platform-fixtures.ts, apps/api/test/integration/platform-conversion/topup-conversion.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP05 : Serveur, moteur et achats d'UV par `C-CONVERSION`

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1.4 (garde que tes lignes doivent satisfaire), §1.5 (lignes de `DESK_DEBT_TO_OPERATOR`),
  §2.1, §2.3, §3 ;
- `API/ledger/builders/festival/topup.ts` (68 lignes), `API/ledger/types.ts` (l. 6-31 types, 49-51 `AccountRef`,
  62-107 `ResolvedConfig` et `BuildContext`, 142-162 fabriques), `API/ledger/builders/registry.ts` (l. 63-80),
  `API/ledger/builders/closing/cash.ts`, `API/ledger/builders/closing/index.ts`,
  `API/ledger/ledger-engine.service.ts` (l. 116-180 : `writeLines`, `ledgerContext`, `buildContext`),
  `API/ledger/db/ledger-queries.ts` (`readLedgerContext` l. ~17-45), `API/ledger/status-matrix.ts` (l. 56-146),
  `API/statements/account-mappings.service.ts` (l. 20-44) ;
- appelants : `API/topups/psp/psp-payment-processor.ts:245`, `API/topups/cash/cash-topup.service.ts:198` (ils ne
  changent pas : le constructeur choisit les lignes) ;
- tests modèles : `apps/api/test/unit/builders/festival/festival-builders.spec.ts`,
  `apps/api/test/integration/topups/cash-topup.spec.ts`, `…/topups/psp-process.spec.ts`, leurs fixtures.

## Objective

Dans un grand livre `PLATFORM`, `TOPUP` et `TOPUP_CASH` écrivent l'argent reçu vers `C-CONVERSION`, puis
`C-CONVERSION` vers le portefeuille, dans la même transaction ; la base (WP02) refuse toute autre forme. En `LEGACY`,
les lignes sont identiques à aujourd'hui. Le type `DESK_DEBT_TO_OPERATOR` existe côté serveur (constructeur, registre,
matrice). Les relevés montrent les deux temps.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP02 et WP04 : `merge-deps.sh <lettre>` d'abord (la base
  `0106`-`0107` et les types générés du contrat sont nécessaires).
- `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement (liste de `interfaces.md` §2.3 pour WP05, plus tes tests). Les appelants de TOPUP ne
  changent pas.
- **`LEGACY` inchangé à la ligne près** : les tests de constructeurs et de scénario existants restent verts sans
  retouche (`festival-builders.spec.ts`, `closing-builders.spec.ts`, `test/scenario/*`). S'ils rougissent, corrige ton
  code.
- L'empreinte de requête d'idempotence dépend des lignes : un même paiement rejoué produit les mêmes lignes (même
  modèle de grand livre) donc la même empreinte. Vérifie-le par le test NFR-003.

## Subtask T020 — `fundsModel` dans le contexte

- `readLedgerContext` lit `l.funds_model` ; le moteur le passe dans `BuildContext` (`fundsModel: 'LEGACY' |
  'PLATFORM'`, obligatoire). Toutes les constructions de `BuildContext` dans `API/` et dans les aides de test que tu
  possèdes reçoivent la valeur ; les aides de test hors de ton lot qui construisent un `BuildContext` à la main :
  ajoute `fundsModel: 'LEGACY'` (retouche hors carte admise, une ligne par fichier, listée dans la note).

## Subtask T021 — `buildTopup`, `buildTopupCash`

- `PLATFORM` : `buildTopup` : `A-PSP-<canal> +amount` ; les lignes de frais **actuelles, inchangées** ; puis
  `C-CONVERSION −x` et `C-CONVERSION +x`, `wallet P −x`, où `x` est **exactement** le montant crédité au portefeuille
  aujourd'hui (`amount` ou `amount − pspFee` selon `pspFeeBearer`). Règle fixée : **les frais ne passent jamais par
  `C-CONVERSION`** (sinon la garde 2 de WP02, crédits `WALLET_PAID` = débits de `C-CONVERSION`, refuse). Concrètement,
  la ligne qui créditait le portefeuille est remplacée par `C-CONVERSION −x` côté argent et la paire
  `C-CONVERSION +x` / `wallet P −x` ; le montant crédité ne change jamais.
- `buildTopupCash` : `A-CAISSE-<caisse> +amount`, `C-CONVERSION −amount`, `C-CONVERSION +amount`, `wallet P −amount`.
- Référence du compte : `money('C-CONVERSION')`. `push` omet les lignes nulles : un achat de 0 reste refusé comme
  aujourd'hui.

## Subtask T022 — Type `DESK_DEBT_TO_OPERATOR`

- `TRANSACTION_TYPES` (types.ts), `registry.ts`, `closing/index.ts`, constructeur `buildDeskDebtToOperator`
  (`closing/cash.ts`, payload `{ amount: bigint }`, lignes `ope('OPE_PERTES') +amount`, `money('A-TRANSIT') −amount`,
  `requirePositive`).
- `status-matrix.ts` : accepté en `RECONCILING` et `SETTLING`, source `BACKOFFICE` seulement.
- `account-mappings.service.ts` : type ajouté à la liste ; purpose `CONVERSION` sans correspondance comptable
  (comportement « non mappé » actuel) : note-le pour WP10.
- `TRANSACTION_TYPES` est aussi copié ailleurs (`offline/batches/batch.types.ts`) : lis-le ; s'il s'agit des
  opérations d'un terminal, n'y touche pas.

## Subtask T023 — Tests unitaires

- `apps/api/test/unit/builders/festival/topup-platform.spec.ts` (nouveau) : lignes exactes en `PLATFORM` pour les
  deux payeurs des frais PSP et pour l'espèce ; lignes `LEGACY` identiques à un instantané écrit en dur ;
  `buildDeskDebtToOperator` ; somme nulle et `C-CONVERSION` net nul dans chaque cas.

## Subtask T024 — Intégration

- `apps/api/test/integration/platform-conversion/` : `platform-fixtures.ts` (événement inséré en SQL avec
  `funds_model = 'PLATFORM'`, grand livre ouvert par `open_event_ledger`, configuration PSP **au titulaire
  plateforme** posée en SQL, caisse ouverte) et `topup-conversion.spec.ts` :
  1. recharge Wave confirmée : grand livre = réception sur `A-PSP-WAVE` (plateforme), conversion, portefeuille ;
     relevé du festivalier (`getMyWalletStatement` ou le service) : deux temps visibles ;
  2. recharge en espèces : dette du guichet = montant (`A-CAISSE-*` au détenteur du guichet) ;
  3. annulation au guichet (contre-passation) : conversion et dette défaites, `C-CONVERSION` à 0 ;
  4. NFR-003 : 100 rejeux du même webhook confirmé → une seule transaction, une seule conversion ;
  5. même parcours sur un grand livre `LEGACY` : lignes actuelles.

## Validation (base `cashless_wp05`)

- Jest ciblé : tes nouveaux fichiers, puis `test/unit/builders`, `test/scenario/replay.spec.ts`,
  `test/integration/topups/cash-topup.spec.ts`, `psp-process.spec.ts`, `reversals/`, `cash-sessions/close.spec.ts`.
- Mutations : branche `PLATFORM` retirée de `buildTopupCash` → la base refuse (cas 2) ; `fundsModel` forcé à `LEGACY`
  → cas 1 ; lignes `LEGACY` modifiées → instantané rouge.

## Definition of Done

- Code et tests commités ; `tsc`, `eslint`, `prettier` verts sur tes fichiers ; retouches hors carte listées.
- Compte rendu : traitement des frais PSP, fichiers à faire relire par une personne : `topup.ts`, `closing/cash.ts`.

## Reviewer Guidance

- Comparer les lignes `LEGACY` avant et après (instantané) ; montant crédité inchangé dans chaque cas de frais.
- Tenter un `TOPUP` `PLATFORM` dont `C-CONVERSION` ne finit pas à 0 : la base doit le refuser, le test doit le montrer.
