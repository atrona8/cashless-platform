---
work_package_id: WP01
title: 'Contrat et registres communs'
dependencies: []
requirement_refs:
- FR-001
- FR-003
- FR-004
- FR-005
- FR-009
- FR-011
- FR-013
- FR-014
- FR-015
- C-002
- C-003
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
subtasks: [T001, T002, T003, T004, T005, T006]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/openapi.yaml
create_intent: [apps/api/test/unit/contracts/mission-e-strip.ts, apps/api/test/unit/contracts/mission-e-contract.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [packages/contracts/openapi.yaml, packages/contracts/generated/openapi.ts, packages/contracts/generated/problem-codes.ts, packages/contracts/generated/problem-statuses.ts, packages/contracts/dart/lib/**, tools/contract-stability/contract-baseline.json, tools/contract-stability/x-roles/roles.json, apps/back-office/src/generated/operation-roles.ts, apps/back-office/src/generated/audit-codes.ts, apps/back-office/src/features/config/settings-catalog.ts, apps/api/src/errors/sqlstate-map.ts, apps/api/src/http/messages.fr.json, apps/api/src/http/messages.en.json, apps/api/src/audit/audit.service.ts, apps/api/src/configuration/settings-catalog.ts, apps/api/test/unit/contracts/mission-e-strip.ts, apps/api/test/unit/contracts/mission-e-contract.spec.ts, apps/api/test/unit/contracts/staff-accounts-strip.ts, apps/api/test/unit/errors/sqlstate-map.spec.ts, apps/api/test/unit/configuration/settings-catalog.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP01 : Contrat et registres communs

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la recopie pas), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E1, E3), §1 entier, §4.1, §4.2, §5 ; `<M>/contracts/openapi-additions.yaml` (**prime** sur
  `contracts/operations.md`) ; `<M>/research.md` R-24, R-26, R-27, R-28 ; `<M>/data-model.md` §2 (liste d'audit) ;
- modèles : `apps/api/test/unit/contracts/mission-k-strip.ts` et `staff-accounts-strip.ts` (bande de retrait, ordre
  d'application), `tools/contract-stability/x-roles/apply.mjs` (en-tête : `--check`, `--repin`), `check.mjs` (en-tête :
  `admitted_additions`, `admitted_removals`, forme des entrées), `apps/api/src/errors/sqlstate-map.ts` (bloc CL083-CL085) ;
- la dernière entrée de `_comment` de `tools/contract-stability/contract-baseline.json` (mission K : forme de la décision).

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E9** : descriptions de `resendCashierAccess` et `activateCashier` élargies au `SUPERVISOR` ; `DeviceConfig.cashiers`
  gagne `role` (`CASHIER` | `SUPERVISOR`, requis). Rétrocompatible : à déclarer dans `contract-baseline.json` si
  l'outil le demande. **E13** : ci-dessous (T006).

## Objective

Poser **au contrat et dans les registres communs** tout ce que les lots suivants consomment : 8 opérations et leurs
schémas, modifications et retraits, `x-roles`, base de stabilité, rôles générés, types TS et Dart, `ProblemCode` et
messages, `CL086` à `CL092`, actions d'audit, deux réglages. Aucun autre lot ne touche ces fichiers. Aucune route ni
fonction SQL n'est écrite ici.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Aucune dépendance : la lane part de la base.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission personnel-droits-01M9R1ES`.
- Le message de commit contient la ligne `Décision du porteur : 13/12/2026 DM-01M9R3YY33PXA4RCYQZCYK1BT0 ADR-307`.

## Périmètre et arbitrages

- Ce lot est la **seule** écriture de `packages/contracts/openapi.yaml` de la mission. Recopie
  `contracts/openapi-additions.yaml` à la lettre (noms, codes, schémas) ; s'il diffère de `interfaces.md`, ce fichier
  prime. Le contrat reste rétrocompatible hors des deux retraits admis (ADR-307) : consigne du 05/11 sur le contrat.
- Entre WP01 et WP14, les opérations ajoutées n'ont pas de route : la matrice `x-roles` et les balayages sont rouges, et
  seul WP14 les remet au vert. Ne les « répare » pas ici (pas de route factice, pas d'exclusion silencieuse).
- Aucune opération pour `OFFLINE_LIMITS_CHANGE` ni les réglages `enrollment_*` (E7).

## Subtask T001 : 8 opérations ajoutées et schémas

- `openapi.yaml` : `enableUser`, `activateCashier`, `createStaffSession`, `createApprovalToken`, `activateVendor`,
  `changeVendorPin`, `unlockVendor`, `unlockCashier` (tableau §1.1 : chemins, sécurité, `Idempotency-Key`, réponses).
- Schémas : `CashierActivation`, `StaffSessionCreate`, `StaffSession`, `ApprovalTokenCreate`, `ApprovalTokenIssued`,
  `VendorActivation`, `VendorPinSelfChange`, `VendorCreated`, `VendorSecretIssued`, `CashierState`, `DeviceCashier`,
  `UserAuditEntry`. Réponses de secret : décris « transitoire » dans la description (E3).

## Subtask T002 : modifications, retraits, `DeviceConfig.cashiers`

- §1.2 : `managed`, `can_disable` sur `StaffUser`, `role_assignments[].managed`, `recent_audit` (`getUser`), `state` de
  `listTerminalVendors`, `cashiers` de `DeviceConfig`, réponses `VendorCreated` et `VendorSecretIssued`.
- Retraits (ADR-307) : `VendorCreate.pin` et `VendorPinChange.pin` (R-28 : `setVendorPin` n'a plus de corps).
- `x-roles` (par `roles.json`, T003) : `createMerchant` `[ORGANIZER_ADMIN]` ; `createVendor`, `setVendorPin`,
  `setVendorStatus` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; `grantRole`, `revokeRole` quatre administrateurs ; `disableUser`
  trois ; `activate*` et `createStaffSession` `[DEVICE]` ; `changeVendorPin` `[VENDOR, DEVICE]` (voir le tableau §1.1).

## Subtask T003 : base de stabilité, rôles, générations

- `roles.json` : une entrée par opération ajoutée (`roles`, `source` = fichier:ligne **cible** du contrôle, à revoir par
  WP14) ; entrées des sept opérations modifiées. Puis `node tools/contract-stability/x-roles/apply.mjs`, et
  `--repin <pointeur>` pour `createMerchant`, `createVendor`, `setVendorPin`, `setVendorStatus`, `grantRole`,
  `revokeRole`, `disableUser` (empreintes recalculées, jamais un ajout).
- `contract-baseline.json` : `admitted_additions` et `admitted_removals` de §1.3 (retraits cités ADR-307) ; le texte de
  `_comment` gagne la ligne `Décision du porteur : 13/12/2026 ADR-307` (`check-baseline-decision.mjs`).
- Régénère : `npm run generate -w @cashless/contracts`, `npm run generate:dart -w @cashless/contracts`,
  `node apps/back-office/scripts/gen-operation-roles.mjs`. Aucune écriture à la main de ces fichiers.
- Tests figés : crée `mission-e-strip.ts` (modèle `mission-k-strip.ts` : retire les seuls ajouts de E, lève s'il en
  manque) et chaîne-le **en premier** dans `staff-accounts-strip.ts` ; `mission-e-contract.spec.ts` prouve les 8
  opérations, les `x-roles`, les deux retraits et que la bande restitue le contrat d'avant.

## Subtask T004 : `ProblemCode`, messages, SQLSTATE [P]

- `ProblemCode` : `STAFF_PIN_INVALID` (401), `ACTIVATION_CODE_INVALID` (401), `USER_HAS_OTHER_MANAGERS` (403), dans
  `openapi.yaml` (description + énumération) puis `problem-codes.ts` et `problem-statuses.ts` générés.
- `messages.fr.json` et `messages.en.json` : un message par code (le `satisfies` de `language.ts` fait échouer le
  typecheck de l'API sinon). Ton neutre, **aucun détail qui serve d'oracle** (même texte pour tous les motifs de refus).
- `sqlstate-map.ts` : `CL086`, `CL089`, `CL092` → `CONFLICT_STATE` (409) ; `CL087`, `CL090` → `ACTIVATION_CODE_INVALID`
  (401) ; `CL088` → `STAFF_PIN_INVALID` (401) ; `CL091` → `APPROVAL_INVALID` (403). Commentaire de bloc comme CL083-CL085.
  `sqlstate-map.spec.ts` : chaque code et son statut.

## Subtask T005 : actions d'audit [P]

- `audit.service.ts`, union `AuditAction` : `USER_ENABLED`, `CASHIER_ACTIVATED`, `CASHIER_CODE_FAILED`,
  `STAFF_SESSION_OPENED`, `STAFF_PIN_FAILED`, `STAFF_LOCKED`, `CASHIER_UNLOCKED`, `VENDOR_ACTIVATED`,
  `VENDOR_PIN_CHANGED`, `VENDOR_UNLOCKED`, `APPROVAL_TOKEN_ISSUED` (data-model §2). Régénère `audit-codes.ts`
  (`node apps/back-office/scripts/gen-audit-codes.mjs`) ; ne porte **aucun** champ secret : le type d'objet seul.

## Subtask T006 : réglages du catalogue [P]

- `vendor_pin_mode` (`GENERATED` par défaut, `SELF_CHOSEN`) et `cashier_access_method` (`IN_PERSON` par défaut, `SMS`,
  `EMAIL`) dans `apps/api/src/configuration/settings-catalog.ts` (R-24 : sans double validation en `LIVE`, exception
  nommée de la SPEC §4.2) ; **la copie du back-office**
  (`apps/back-office/src/features/config/settings-catalog.ts`) à l'identique, car un test les compare champ par champ.
- `SettingDefinition.setBy` : élargis le type au `MERCHANT_ADMIN` pour `vendor_pin_mode` **seul** (E13, research
  R-24, conforme à la SPEC), avec un test qui échoue si une autre clé le reçoit. Pas de `staff_session_max_minutes`.

## Points de sécurité du lot

- Aucun écart accepté ici. Les réductions de droits d'`x-roles` renforcent la sécurité : se font, se consignent.
- Test de borne : `mission-e-contract.spec.ts` échoue si un `ProblemCode` de E n'a pas de statut, si une opération de
  terminal perd ses trois schémas de sécurité, ou si une réponse portant un secret perd la mention « transitoire ».
- Aucun exemple du contrat ne contient de code, PIN ou jeton réel (NFR-002) : valeurs d'exemple évidentes (`00000000`).

## Tests ciblés à lancer

- `node tools/contract-stability/check.mjs` et `node tools/contract-stability/x-roles/apply.mjs --check` ;
- `npm run check -w @cashless/contracts` ; `node apps/back-office/scripts/gen-operation-roles.mjs --check`,
  `node apps/back-office/scripts/gen-audit-codes.mjs --check` ;
- depuis `apps/api` (base du lot, fiche commune) : `npx jest test/unit/contracts test/unit/errors/sqlstate-map.spec.ts
  test/unit/configuration/settings-catalog.spec.ts --runInBand --forceExit` ; typecheck de l'API (code de sortie lu).
- Back-office : `npx jest test/server/config/settings-catalog.test.ts test/server/socle/operation-roles.test.ts`.

## Ce que le relecteur doit tenter de casser

- Une opération de terminal sans `deviceMtls`, `deviceToken` ou `deviceSignature` ; un `x-roles` plus large que le
  tableau §1.1 ; `OPERATOR_ADMIN` encore présent sur `createMerchant`, `createVendor`, `setVendorPin`, `setVendorStatus` ;
  `PLATFORM_ADMIN` ajouté sans raison ; un retrait non cité par ADR-307 ; un ajout absent de `admitted_additions`.
- Un code SQLSTATE hors `CL086` à `CL092`, ou qui retombe sur `CL065` à `CL085` ; un message d'erreur qui distingue
  « PIN faux » de « compte inconnu » ; un fichier généré édité à la main (régénère et compare avec `--check`).
- Une copie du catalogue du back-office qui diverge de celle de l'API.

## Definition of Done

- Les contrôles ci-dessus verts (sauf matrice `x-roles` et balayages, rouges attendus et nommés dans la note du lot).
- Mutations vérifiées (fiche commune) : retire un `admitted_additions`, un `ProblemCode`, un message ; chaque fois un test
  échoue ; rétablis, `cmp`.
- Commit, `mark-status T001 … T006`, `align-lane`, `move-task --to for_review`. **Fichiers à faire relire par une
  personne** : `contract-baseline.json` et `roles.json` (décision du porteur, droits).
