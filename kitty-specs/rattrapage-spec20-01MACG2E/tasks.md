# Tasks: Rattrapage de la SPEC 2.0 (mission RS)

**Mission**: `rattrapage-spec20-01MACG2E` | **Branche**: `feat/rattrapage-spec20` (planification et fusion) | **Date**: 2026-12-21

Sources : `spec.md`, `plan.md`, `interfaces.md` (D, F, G), `interfaces-guichet.md` (C), `contracts/contract-delta.md`, `contracts/contract-delta-guichet.md`. Fiche commune : `docs/passation-RS/fiche-implementation.md`. Les lots WP03 à WP11, WP19 et WP20 reprennent la mission C (`guichet-deux-detenteurs-01M9K9KD`), renumérotés.

**Arrêts du porteur** : WP01 livre l'inventaire de l'alignement ; les lots d'alignement (IC-A2) sont créés après sa décision ligne par ligne (`/spec-kitty.tasks` relancé sur ce point). Tout écart qui affaiblit la sécurité est soumis avant le code.

Progression : `spec-kitty agent tasks mark-status Txxx --status done --mission rattrapage-spec20-01MACG2E` (journal d'événements, pas de case à cocher).

## Subtask Index

| ID | Sous-tâche | WP | Parallel |
|---|---|---|---|
| T001 | Gabarit et méthode | WP01 | [P] |
| T002 | Relevé par domaine (lecture seule, peut être réparti entre sous-agents en lecture) | WP01 | [P] |
| T003 | Classement et sécurité | WP01 | [P] |
| T004 | Synthèse pour le porteur | WP01 | [P] |
| T005 | Remise | WP01 | [P] |
| T006 | C : guichet « Autre » (§5, §8.5, §11) | WP02 | [P] |
| T007 | D : caution et casse (§7.9 et « Guichet de retour ») | WP02 | [P] |
| T008 | F : versements (§4.2, §4.3, §11.4) | WP02 | [P] |
| T009 | Historique et cible archivée | WP02 | [P] |
| T010 | `TOPUP_OTHER` : type, `post_transaction`, refus CL093 | WP03 |  |
| T011 | `ensure_other_payment_account`, `account_purpose_guard` | WP03 |  |
| T012 | seuils de l'événement | WP03 |  |
| T013 | table `other_payment`, garde CL094/CL095, immuabilité | WP03 |  |
| T014 | `issuance_coverage` avec `TOPUP_OTHER` | WP03 |  |
| T015 | pgTAP `tests_desk_other_payment.sql` | WP03 |  |
| T016 | table `cash_session_other_count`, fonction d'écriture | WP04 |  |
| T017 | `cash_session_other_totals` | WP04 |  |
| T018 | `begin_cash_close` : refus CL096 | WP04 |  |
| T019 | `finish_cash_close`, `desk_debt`, `DESK_DEBT_OPEN` | WP04 |  |
| T020 | pgTAP `tests_cash_close_by_method.sql` | WP04 |  |
| T021 | `receipt_photo`, `store_receipt_photo`, `read_receipt_photo`, `purge_after` | WP05 |  |
| T022 | `purge_receipt_photos` | WP05 |  |
| T023 | vue `other_payment_gap` | WP05 |  |
| T024 | action `OTHER_PAYMENT_LOSS`, `record_other_payment_loss` | WP05 |  |
| T025 | `post-roles.sql`, inventaires de droits | WP05 |  |
| T026 | pgTAP `tests_receipts_gaps_loss.sql` | WP05 |  |
| T027 | `createDeskTopup`, retrait de `createCashTopup` | WP06 |  |
| T028 | comptage, fermeture, `CashSession`, énumération de la passerelle | WP06 |  |
| T029 | seuils, action de perte, lectures nouvelles | WP06 |  |
| T030 | code généré, `contract-baseline.json`, `roles.json`, `check.test.mjs` | WP06 |  |
| T060 | Contrat D, F, G | WP06 |  |
| T061 | Codes et messages de toute la mission | WP06 |  |
| T062 | Génération et opérations du back-office | WP06 |  |
| T031 | `receipt-format.ts` | WP07 |  |
| T032 | `receipt-vault.ts`, `RECEIPT_KEYRING`, refus de démarrage | WP07 |  |
| T033 | `ReceiptsService`, lecture auditée | WP07 |  |
| T034 | travail d'effacement du processus de maintenance | WP07 |  |
| T035 | tests de borne | WP07 |  |
| T036 | `topups/cash` → `topups/desk`, moyen `CASH` inchangé | WP08 |  |
| T037 | moyen `OTHER` : compte, `TOPUP_OTHER`, `other_payment`, photo | WP08 |  |
| T038 | seuils et plafonds au catalogue de configuration | WP08 |  |
| T039 | jeton du superviseur facultatif, `APPROVAL_REQUIRED`, valideur distinct | WP08 |  |
| T040 | codes d'erreur, messages, `status-matrix`, `debit-paths` | WP08 |  |
| T041 | suites `desk-topup*.spec.ts` | WP08 |  |
| T042 | `countCashSession`, déclarations par moyen | WP09 |  |
| T043 | `closeCashSession`, CL096 et `CASH_CLOSE` par moyen | WP09 |  |
| T044 | dette du guichet, lecture et message du dépôt | WP09 |  |
| T045 | tests | WP09 |  |
| T046 | `listOtherPaymentGaps` | WP10 |  |
| T047 | `requestOtherPaymentLoss`, action à deux, `ADJUSTMENT` | WP10 |  |
| T048 | tests des écarts et de la perte | WP10 |  |
| T053 | page de session, lignes par moyen | WP11 |  |
| T054 | rapprochement, achats sans ligne, photo, demande de perte | WP11 |  |
| T055 | configuration, deux seuils et leurs plafonds | WP11 |  |
| T056 | cinq langues, inventaire des champs, tests | WP11 |  |
| T063 | Test qui échoue d'abord (pgTAP) | WP12 |  |
| T064 | Migration `0139_deposit_freeze.sql` | WP12 |  |
| T065 | Mutation vérifiée | WP12 |  |
| T066 | Gardes transverses | WP12 |  |
| T067 | Tests qui échouent d'abord | WP13 |  |
| T068 | Casse confirmée | WP13 |  |
| T069 | Caution de mode C et gel | WP13 |  |
| T070 | Tests existants alignés | WP13 |  |
| T071 | Mutations et fin | WP13 |  |
| T072 | Tests qui échouent d'abord (`tests_payout_schedule.sql`) | WP14 |  |
| T073 | Schéma | WP14 |  |
| T074 | Fonctions | WP14 |  |
| T075 | Droits (`post-roles.sql`, bloc à la suite de C) | WP14 |  |
| T076 | Tests existants alignés | WP14 |  |
| T077 | Mutations | WP14 |  |
| T078 | Gardes transverses | WP14 |  |
| T079 | Tests qui échouent d'abord (`payout-schedule.spec.ts` et suites existantes) | WP15 |  |
| T080 | Opérations des versements | WP15 |  |
| T081 | Travail planifié `payout-due.worker.ts` | WP15 |  |
| T082 | Jours fermés, redevance, délai | WP15 |  |
| T083 | Tests existants alignés | WP15 |  |
| T084 | Mutations et fin | WP15 |  |
| T085 | Versements (plateforme et prestataire) | WP16 |  |
| T086 | Jours fermés et délai | WP16 |  |
| T087 | Redevance | WP16 |  |
| T088 | Tests et langues | WP16 |  |
| T089 | Tests qui échouent d'abord (pgTAP `tests_reminders_enrollment.sql`, Jest) | WP17 |  |
| T090 | Migration `0141_reminders_enrollment.sql` | WP17 |  |
| T091 | Messages en cinq langues | WP17 |  |
| T092 | Tableau de bord | WP17 |  |
| T093 | Enrôlement | WP17 |  |
| T094 | Tests existants alignés | WP17 |  |
| T095 | Mutations et fin | WP17 |  |
| T096 | Alertes du tableau de bord | WP18 |  |
| T097 | Réglages d'enrôlement et plafonds hors ligne | WP18 |  |
| T098 | Langues et vérifications | WP18 |  |
| T049 | passerelle, renommage seul, `OTHER` jamais servi | WP19 |  |
| T050 | cas x-roles, cas d'authentification des terminaux, matrices | WP19 |  |
| T051 | empreintes du contrat, `api-docs`, balayages d'isolement | WP19 |  |
| T052 | contrôle de l'occurrence map | WP19 |  |
| T099 | Balayages d'isolement et `x-roles` des nouvelles opérations | WP19 |  |
| T100 | Passerelle | WP19 |  |
| T057 | `SPECIFICATION.md` et SPEC 2.0 cible | WP20 |  |
| T058 | référence d'API et note à l'équipe de l'app terminal | WP20 |  |
| T059 | ADR-351, ADR-352, points ouverts : alignement final | WP20 |  |
| T101 | ADR et points ouverts | WP20 |  |
| T102 | Référence d'API et diagrammes globaux | WP20 |  |
| T103 | Note aux équipes clientes | WP20 |  |
| T104 | Regrouper les lignes validées | WP21 | |
| T105 | Écrire alignment-plan.md | WP21 | |
| T106 | Remise et relance de /spec-kitty.tasks | WP21 | |

## Work Packages

### WP01 — Inventaire de l'alignement sur la SPEC (ADR-411)

- **Prompt** : `tasks/WP01-inventaire-alignement.md`
- **Phase** : Phase 0 - Inventaire
- **Dépendances** : aucune
- **Fichiers** : `kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md`

**Sous-tâches** :

T001 Gabarit et méthode (WP01)
T002 Relevé par domaine (lecture seule, peut être réparti entre sous-agents en lecture) (WP01)
T003 Classement et sécurité (WP01)
T004 Synthèse pour le porteur (WP01)
T005 Remise (WP01)

### WP02 — La SPEC d'abord : règles de C, D, F et G

- **Prompt** : `tasks/WP02-spec-dabord.md`
- **Phase** : Phase 0 - SPEC
- **Dépendances** : aucune
- **Fichiers** : `docs/SPECIFICATION.md`, `docs/archive/SPECIFICATION-2.0-CIBLE.md`

**Sous-tâches** :

T006 C : guichet « Autre » (§5, §8.5, §11) (WP02)
T007 D : caution et casse (§7.9 et « Guichet de retour ») (WP02)
T008 F : versements (§4.2, §4.3, §11.4) (WP02)
T009 Historique et cible archivée (WP02)

### WP03 — Base : achat « Autre » (0123)

- **Prompt** : `tasks/WP03-base-achat-autre.md`
- **Phase** : Phase 1 - Base de données
- **Dépendances** : WP02
- **Fichiers** : `packages/ledger-sql/migrations/0136_desk_other_payment.sql`, `packages/ledger-sql/tests/tests_desk_other_payment.sql`

**Sous-tâches** :

T010 `TOPUP_OTHER` : type, `post_transaction`, refus CL093 (WP03)
T011 `ensure_other_payment_account`, `account_purpose_guard` (WP03)
T012 seuils de l'événement (WP03)
T013 table `other_payment`, garde CL094/CL095, immuabilité (WP03)
T014 `issuance_coverage` avec `TOPUP_OTHER` (WP03)
T015 pgTAP `tests_desk_other_payment.sql` (WP03)

### WP04 — Base : comptage par moyen et dette (0124)

- **Prompt** : `tasks/WP04-base-fermeture-par-moyen.md`
- **Phase** : Phase 1 - Base de données
- **Dépendances** : WP03
- **Fichiers** : `packages/ledger-sql/migrations/0137_cash_close_by_method.sql`, `packages/ledger-sql/tests/tests_cash_close_by_method.sql`

**Sous-tâches** :

T016 table `cash_session_other_count`, fonction d'écriture (WP04)
T017 `cash_session_other_totals` (WP04)
T018 `begin_cash_close` : refus CL096 (WP04)
T019 `finish_cash_close`, `desk_debt`, `DESK_DEBT_OPEN` (WP04)
T020 pgTAP `tests_cash_close_by_method.sql` (WP04)

### WP05 — Base : photo, écarts, perte, droits (0125)

- **Prompt** : `tasks/WP05-base-photo-ecarts-perte.md`
- **Phase** : Phase 1 - Base de données
- **Dépendances** : WP03, WP04
- **Fichiers** : `packages/ledger-sql/migrations/0138_receipts_gaps_loss.sql`, `packages/ledger-sql/tests/tests_receipts_gaps_loss.sql`, `packages/ledger-sql/post-roles.sql`, `packages/ledger-sql/tests/tests_execute_grants.sql`

**Sous-tâches** :

T021 `receipt_photo`, `store_receipt_photo`, `read_receipt_photo`, `purge_after` (WP05)
T022 `purge_receipt_photos` (WP05)
T023 vue `other_payment_gap` (WP05)
T024 action `OTHER_PAYMENT_LOSS`, `record_other_payment_loss` (WP05)
T025 `post-roles.sql`, inventaires de droits (WP05)
T026 pgTAP `tests_receipts_gaps_loss.sql` (WP05)

### WP06 — Contrat

- **Prompt** : `tasks/WP06-contrat.md`
- **Phase** : Phase 2 - Contrat
- **Dépendances** : WP02
- **Fichiers** : `packages/contracts/openapi.yaml`, `packages/contracts/generated/openapi.ts`, `packages/contracts/generated/problem-codes.ts`, `packages/contracts/generated/problem-statuses.ts` …

**Sous-tâches** :

T027 `createDeskTopup`, retrait de `createCashTopup` (WP06)
T028 comptage, fermeture, `CashSession`, énumération de la passerelle (WP06)
T029 seuils, action de perte, lectures nouvelles (WP06)
T030 code généré, `contract-baseline.json`, `roles.json`, `check.test.mjs` (WP06)
T060 Contrat D, F, G (WP06)
T061 Codes et messages de toute la mission (WP06)
T062 Génération et opérations du back-office (WP06)

### WP07 — Coffre des photos de reçus

- **Prompt** : `tasks/WP07-coffre-photos.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP05, WP06
- **Fichiers** : `apps/api/src/receipts/**`, `apps/api/src/config/config.ts`, `apps/api/src/processes/maintenance.module.ts`, `apps/api/test/unit/receipts/**` …

**Sous-tâches** :

T031 `receipt-format.ts` (WP07)
T032 `receipt-vault.ts`, `RECEIPT_KEYRING`, refus de démarrage (WP07)
T033 `ReceiptsService`, lecture auditée (WP07)
T034 travail d'effacement du processus de maintenance (WP07)
T035 tests de borne (WP07)

### WP08 — Achat d'UV au guichet (createDeskTopup)

- **Prompt** : `tasks/WP08-api-achat-guichet.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP03, WP06, WP07
- **Fichiers** : `apps/api/src/topups/desk/**`, `apps/api/src/ledger/types.ts`, `apps/api/src/ledger/status-matrix.ts`, `apps/api/src/ledger/builders/registry.ts` …

**Sous-tâches** :

T036 `topups/cash` → `topups/desk`, moyen `CASH` inchangé (WP08)
T037 moyen `OTHER` : compte, `TOPUP_OTHER`, `other_payment`, photo (WP08)
T038 seuils et plafonds au catalogue de configuration (WP08)
T039 jeton du superviseur facultatif, `APPROVAL_REQUIRED`, valideur distinct (WP08)
T040 codes d'erreur, messages, `status-matrix`, `debit-paths` (WP08)
T041 suites `desk-topup*.spec.ts` (WP08)

### WP09 — Comptage et fermeture par moyen

- **Prompt** : `tasks/WP09-api-fermeture-par-moyen.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP04, WP08
- **Fichiers** : `apps/api/src/cash-sessions/**`, `apps/api/src/ledger/builders/closing/cash.ts`, `apps/api/test/integration/cash-sessions/**`, `apps/api/test/unit/builders/closing/cash-close-others.spec.ts`

**Sous-tâches** :

T042 `countCashSession`, déclarations par moyen (WP09)
T043 `closeCashSession`, CL096 et `CASH_CLOSE` par moyen (WP09)
T044 dette du guichet, lecture et message du dépôt (WP09)
T045 tests (WP09)

### WP10 — Écarts de rapprochement et perte confirmée

- **Prompt** : `tasks/WP10-api-ecarts-perte.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP05, WP08
- **Fichiers** : `apps/api/src/other-payments/**`, `apps/api/src/ledger/builders/closing/backoffice.ts`, `apps/api/test/integration/other-payments/**`, `apps/api/test/unit/builders/closing/other-payment-loss.spec.ts`

**Sous-tâches** :

T046 `listOtherPaymentGaps` (WP10)
T047 `requestOtherPaymentLoss`, action à deux, `ADJUSTMENT` (WP10)
T048 tests des écarts et de la perte (WP10)

### WP11 — Back-office

- **Prompt** : `tasks/WP11-back-office.md`
- **Phase** : Phase 4 - Back-office et documents
- **Dépendances** : WP06, WP07
- **Fichiers** : `apps/back-office/src/features/finance/**`, `apps/back-office/src/features/event-settings/diff.ts`, `apps/back-office/src/features/event-settings/fields.ts`, `apps/back-office/src/features/event-settings/event-settings.tsx` …

**Sous-tâches** :

T053 page de session, lignes par moyen (WP11)
T054 rapprochement, achats sans ligne, photo, demande de perte (WP11)
T055 configuration, deux seuils et leurs plafonds (WP11)
T056 cinq langues, inventaire des champs, tests (WP11)

### WP12 — Base : caution figée après la publication (D)

- **Prompt** : `tasks/WP12-base-caution-figee.md`
- **Phase** : Phase 1 - Base
- **Dépendances** : WP02
- **Fichiers** : `packages/ledger-sql/migrations/0139_deposit_freeze.sql`, `packages/ledger-sql/tests/tests_deposit_freeze.sql`

**Sous-tâches** :

T063 Test qui échoue d'abord (pgTAP) (WP12)
T064 Migration `0139_deposit_freeze.sql` (WP12)
T065 Mutation vérifiée (WP12)
T066 Gardes transverses (WP12)

### WP13 — API : casse confirmée par le serveur et caution de mode C (D)

- **Prompt** : `tasks/WP13-api-casse-caution.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP06, WP12
- **Fichiers** : `apps/api/src/media/lifecycle/release.controller.ts`, `apps/api/src/media/lifecycle/release.service.ts`, `apps/api/src/media/lifecycle/lifecycle.dto.ts`, `apps/api/src/media/lifecycle/deposit.service.ts` …

**Sous-tâches** :

T067 Tests qui échouent d'abord (WP13)
T068 Casse confirmée (WP13)
T069 Caution de mode C et gel (WP13)
T070 Tests existants alignés (WP13)
T071 Mutations et fin (WP13)

### WP14 — Base : versement unique préparé par le système, validé par la plateforme (F)

- **Prompt** : `tasks/WP14-base-versements.md`
- **Phase** : Phase 1 - Base
- **Dépendances** : WP02, WP05
- **Fichiers** : `packages/ledger-sql/migrations/0140_payout_schedule.sql`, `packages/ledger-sql/tests/tests_payout_schedule.sql`, `packages/ledger-sql/tests/tests_payouts.sql`, `packages/ledger-sql/tests/tests_14i_closed_days.sql` …

**Sous-tâches** :

T072 Tests qui échouent d'abord (`tests_payout_schedule.sql`) (WP14)
T073 Schéma (WP14)
T074 Fonctions (WP14)
T075 Droits (`post-roles.sql`, bloc à la suite de C) (WP14)
T076 Tests existants alignés (WP14)
T077 Mutations (WP14)
T078 Gardes transverses (WP14)

### WP15 — API et travail planifié des versements (F)

- **Prompt** : `tasks/WP15-api-versements.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP06, WP14, WP07, WP08
- **Fichiers** : `apps/api/src/payouts/**`, `apps/api/src/platform/closed-days/**`, `apps/api/src/royalty/**`, `apps/api/src/processes/controls/payout-due.worker.ts` …

**Sous-tâches** :

T079 Tests qui échouent d'abord (`payout-schedule.spec.ts` et suites existantes) (WP15)
T080 Opérations des versements (WP15)
T081 Travail planifié `payout-due.worker.ts` (WP15)
T082 Jours fermés, redevance, délai (WP15)
T083 Tests existants alignés (WP15)
T084 Mutations et fin (WP15)

### WP16 — Back-office : versements, jours fermés, redevance (F)

- **Prompt** : `tasks/WP16-back-office-versements.md`
- **Phase** : Phase 4 - Back-office
- **Dépendances** : WP06, WP15, WP11
- **Fichiers** : `apps/back-office/src/features/payouts/**`, `apps/back-office/src/features/closed-days/**`, `apps/back-office/src/features/royalty/**`, `apps/back-office/src/features/contracts/**` …

**Sous-tâches** :

T085 Versements (plateforme et prestataire) (WP16)
T086 Jours fermés et délai (WP16)
T087 Redevance (WP16)
T088 Tests et langues (WP16)

### WP17 — Base et API : rappels de clôture, escalade, alertes, enrôlement (G)

- **Prompt** : `tasks/WP17-rappels-enrolement.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP02, WP06, WP08, WP14
- **Fichiers** : `packages/ledger-sql/migrations/0141_reminders_enrollment.sql`, `packages/ledger-sql/tests/tests_reminders_enrollment.sql`, `packages/ledger-sql/tests/tests_14m_reminders.sql`, `packages/ledger-sql/tests/tests_enrollment_limits.sql` …

**Sous-tâches** :

T089 Tests qui échouent d'abord (pgTAP `tests_reminders_enrollment.sql`, Jest) (WP17)
T090 Migration `0141_reminders_enrollment.sql` (WP17)
T091 Messages en cinq langues (WP17)
T092 Tableau de bord (WP17)
T093 Enrôlement (WP17)
T094 Tests existants alignés (WP17)
T095 Mutations et fin (WP17)

### WP18 — Back-office : alertes du tableau de bord, enrôlement, plafonds hors ligne (G)

- **Prompt** : `tasks/WP18-back-office-g.md`
- **Phase** : Phase 4 - Back-office
- **Dépendances** : WP06, WP17, WP11
- **Fichiers** : `apps/back-office/src/features/operator-dashboard/**`, `apps/back-office/src/features/offline-policy/**`, `apps/back-office/src/features/operator-preferences/**`, `apps/back-office/test/ui/operator-dashboard/**` …

**Sous-tâches** :

T096 Alertes du tableau de bord (WP18)
T097 Réglages d'enrôlement et plafonds hors ligne (WP18)
T098 Langues et vérifications (WP18)

### WP19 — Passerelle et balayages transverses

- **Prompt** : `tasks/WP19-passerelle-balayages.md`
- **Phase** : Phase 3 - Serveur
- **Dépendances** : WP06, WP08, WP09, WP10, WP13, WP15, WP17
- **Fichiers** : `apps/gateway/src/operations/counter/**`, `apps/gateway/src/processes/served-operations.ts`, `apps/gateway/src/queue/staff-audit-feed.ts`, `apps/gateway/src/staff/staff-token.guard.ts` …

**Sous-tâches** :

T049 passerelle, renommage seul, `OTHER` jamais servi (WP19)
T050 cas x-roles, cas d'authentification des terminaux, matrices (WP19)
T051 empreintes du contrat, `api-docs`, balayages d'isolement (WP19)
T052 contrôle de l'occurrence map (WP19)
T099 Balayages d'isolement et `x-roles` des nouvelles opérations (WP19)
T100 Passerelle (WP19)

### WP20 — Documents, ADR et dettes (toute la mission)

- **Prompt** : `tasks/WP20-documents.md`
- **Phase** : Phase 4 - Back-office et documents
- **Dépendances** : WP08, WP09, WP10, WP13, WP15, WP16, WP17, WP18, WP19
- **Fichiers** : `docs/07-api-reference.md`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, `docs/notes/equipe-terminal-mission-C.md` …

**Sous-tâches** :

T057 `SPECIFICATION.md` et SPEC 2.0 cible (WP20)
T058 référence d'API et note à l'équipe de l'app terminal (WP20)
T059 ADR-351, ADR-352, points ouverts : alignement final (WP20)
T101 ADR et points ouverts (WP20)
T102 Référence d'API et diagrammes globaux (WP20)
T103 Note aux équipes clientes (WP20)

### WP21 — Découpage des alignements validés par le porteur (A)

- **Prompt** : `tasks/WP21-decoupage-alignements.md`
- **Phase** : Phase 5 - Alignement
- **Dépendances** : WP01 (et la décision du porteur sur l'inventaire)
- **Fichiers** : `kitty-specs/rattrapage-spec20-01MACG2E/alignment-plan.md`

**Sous-tâches** :

T104 Regrouper les lignes validées (WP21)
T105 Écrire alignment-plan.md (WP21)
T106 Remise et relance de /spec-kitty.tasks (WP21)

## Ordre et parallélisme

- Départ en parallèle : WP01 (inventaire), WP02 (SPEC).
- Après WP02 : bases WP03 → WP04 → WP05 (C), WP12 (D) ; contrat WP06 ; WP14 (F) après WP05 ; WP17 (G) après WP06, WP08, WP14.
- Serveur : WP07 → WP08 → WP09, WP10 ; WP13 ; WP15 ; back-office WP11, WP16, WP18.
- Fin : WP19 (balayages de toute la mission), WP20 (documents).

## MVP

WP02 + C (WP03 à WP11) + D (WP12, WP13) : guichet « Autre » et OP-N225 levé, les deux points qui bloquent la démonstration et la production.

