# Tasks : Guichet : moyen « Autre » et fermeture de caisse par moyen (mission C)

**Mission** : `guichet-deux-detenteurs-01M9K9KD` · **Branche** : `feat/guichet-deux-detenteurs` (planification et
fusion) · **Sources** : [spec.md](spec.md), [plan.md](plan.md), [interfaces.md](interfaces.md) (fait foi),
[data-model.md](data-model.md), [contracts/contract-delta.md](contracts/contract-delta.md),
[occurrence_map.yaml](occurrence_map.yaml) · **Fiche des agents** : `docs/passation-C/fiche-implementation.md`.

Les lignes `Txxx` ci-dessous sont des références : l'avancement se note par
`spec-kitty agent tasks mark-status Txxx --status done`, jamais en cochant.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | `TOPUP_OTHER` : type, `post_transaction` repris de 0107, refus CL078 | WP01 | |
| T002 | `ensure_other_payment_account`, `account_purpose_guard` | WP01 | |
| T003 | Seuils de l'événement (colonnes, CHECK) | WP01 | [P] |
| T004 | Table `other_payment`, garde CL079/CL080, immuabilité | WP01 | |
| T005 | `issuance_coverage` avec `TOPUP_OTHER` | WP01 | [P] |
| T006 | pgTAP `tests_desk_other_payment.sql` | WP01 | |
| T007 | Table `cash_session_other_count` | WP02 | |
| T008 | `cash_session_other_totals` | WP02 | |
| T009 | `begin_cash_close` : refus CL081 | WP02 | |
| T010 | `desk_debt` et `DESK_DEBT_OPEN` avec `A-AUTRE-*` | WP02 | [P] |
| T011 | pgTAP `tests_cash_close_by_method.sql` | WP02 | |
| T012 | `receipt_photo`, `store_receipt_photo`, `read_receipt_photo`, `purge_after` | WP03 | |
| T013 | `purge_receipt_photos` | WP03 | |
| T014 | Vue `other_payment_gap` | WP03 | [P] |
| T015 | Action `OTHER_PAYMENT_LOSS`, `record_other_payment_loss` | WP03 | |
| T016 | `post-roles.sql` : droits de 0123 à 0125 ; inventaires de droits | WP03 | |
| T017 | pgTAP `tests_receipts_gaps_loss.sql` | WP03 | |
| T018 | Contrat : `createDeskTopup`, retrait de `createCashTopup` | WP04 | |
| T019 | Contrat : comptage, fermeture, `CashSession`, énumération de la passerelle | WP04 | [P] |
| T020 | Contrat : seuils, action de perte, trois opérations nouvelles | WP04 | [P] |
| T021 | Code généré, `contract-baseline.json`, `roles.json`, `check.test.mjs` | WP04 | |
| T022 | `receipt-format.ts` (JPEG, PNG, 2 Mio) | WP06 | [P] |
| T023 | `receipt-vault.ts`, `RECEIPT_KEYRING`, refus de démarrage en production | WP06 | |
| T024 | `ReceiptsService.store`, `getOtherPaymentReceipt`, audit `RECEIPT_VIEWED` | WP06 | |
| T025 | Travail d'effacement du processus de maintenance | WP06 | |
| T026 | Tests de borne : rôles, journaux, production | WP06 | |
| T027 | `topups/cash` → `topups/desk`, moyen `CASH` inchangé | WP05 | |
| T028 | Moyen `OTHER` : compte, `TOPUP_OTHER`, `other_payment`, photo | WP05 | |
| T029 | Seuils et plafonds au catalogue de configuration | WP05 | [P] |
| T030 | Jeton du superviseur facultatif, `APPROVAL_REQUIRED`, valideur distinct | WP05 | |
| T031 | Codes d'erreur, messages fr/en, `status-matrix`, `debit-paths` | WP05 | |
| T032 | Suites `desk-topup*.spec.ts` (renommées et nouvelles) | WP05 | |
| T033 | `countCashSession` : déclarations par moyen, vues aveugles | WP07 | |
| T034 | `closeCashSession` : CL081, `CASH_CLOSE` par moyen | WP07 | |
| T035 | Dette du guichet : lecture et message du dépôt | WP07 | [P] |
| T036 | Tests de comptage, fermeture et dette | WP07 | |
| T037 | `listOtherPaymentGaps` | WP08 | |
| T038 | `requestOtherPaymentLoss`, action à deux, `ADJUSTMENT` | WP08 | |
| T039 | Tests des écarts et de la perte | WP08 | |
| T040 | Passerelle : renommage seul, `OTHER` jamais servi | WP09 | [P] |
| T041 | Cas x-roles, cas d'authentification des terminaux, matrice | WP09 | |
| T042 | Empreintes du contrat, `api-docs`, balayages d'isolement | WP09 | |
| T043 | Contrôle de l'occurrence map (`git grep`) | WP09 | |
| T044 | Page de session : lignes par moyen | WP10 | [P] |
| T045 | Rapprochement : achats sans ligne, photo, demande de perte | WP10 | |
| T046 | Configuration : deux seuils et leurs plafonds | WP10 | [P] |
| T047 | Cinq langues, inventaire des champs, tests | WP10 | |
| T048 | `SPECIFICATION.md` et SPEC 2.0 cible | WP11 | [P] |
| T049 | Référence d'API et note à l'équipe de l'app terminal | WP11 | [P] |
| T050 | ADR-351, ADR-352, points ouverts : alignement final | WP11 | |

## Phase 1 — Base de données

### WP01 — Base : achat « Autre » (`0123`) → [tasks/WP01-base-achat-autre.md](tasks/WP01-base-achat-autre.md)

- **But** : `TOPUP_OTHER` écrit et gardé dans la base ; comptes « Autre » ; seuils ; `other_payment`. Priorité P1.
- **Test indépendant** : pgTAP `tests_desk_other_payment.sql` (achat accepté, refus CL078, CL079, CL080, garde de
  conversion, `LEGACY` inchangé).
- **Dépendances** : aucune.
- **Sous-tâches** :
T001 `TOPUP_OTHER` : type, `post_transaction` repris de 0107, refus CL078 (WP01)
T002 `ensure_other_payment_account`, `account_purpose_guard` (WP01)
T003 Seuils de l'événement (colonnes, CHECK) (WP01)
T004 Table `other_payment`, garde CL079/CL080, immuabilité (WP01)
T005 `issuance_coverage` avec `TOPUP_OTHER` (WP01)
T006 pgTAP `tests_desk_other_payment.sql` (WP01)
- **Risques** : `post_transaction` repris mot à mot (diff dans la note) ; fichier à faire relire par une personne.

### WP02 — Base : comptage par moyen et dette (`0124`) → [tasks/WP02-base-fermeture-par-moyen.md](tasks/WP02-base-fermeture-par-moyen.md)

- **But** : déclarations par moyen, refus de fermeture sans elles, dette « Autre » comptée. Priorité P1.
- **Test indépendant** : pgTAP `tests_cash_close_by_method.sql`.
- **Dépendances** : WP01.
- **Sous-tâches** :
T007 Table `cash_session_other_count` (WP02)
T008 `cash_session_other_totals` (WP02)
T009 `begin_cash_close` : refus CL081 (WP02)
T010 `desk_debt` et `DESK_DEBT_OPEN` avec `A-AUTRE-*` (WP02)
T011 pgTAP `tests_cash_close_by_method.sql` (WP02)
- **Risques** : corps de `begin_cash_close` et de `closing_new_conditions` repris depuis leur dernière définition.

### WP03 — Base : photo, écarts, perte, droits (`0125`) → [tasks/WP03-base-photo-ecarts-perte.md](tasks/WP03-base-photo-ecarts-perte.md)

- **But** : stockage chiffré opaque, effacement, vue des écarts, action de perte ; droits de toute la mission.
  Priorité P1.
- **Test indépendant** : pgTAP `tests_receipts_gaps_loss.sql`, `tests_execute_grants.sql`, `tests_default_acl.sql`.
- **Dépendances** : WP01, WP02.
- **Sous-tâches** :
T012 `receipt_photo`, `store_receipt_photo`, `read_receipt_photo`, `purge_after` (WP03)
T013 `purge_receipt_photos` (WP03)
T014 Vue `other_payment_gap` (WP03)
T015 Action `OTHER_PAYMENT_LOSS`, `record_other_payment_loss` (WP03)
T016 `post-roles.sql` : droits de 0123 à 0125 ; inventaires de droits (WP03)
T017 pgTAP `tests_receipts_gaps_loss.sql` (WP03)
- **Risques** : `SELECT` de `ciphertext` refusé à `cashless_app` (droits par colonne) ; fichier de droits à faire
  relire.

## Phase 2 — Contrat

### WP04 — Contrat → [tasks/WP04-contrat.md](tasks/WP04-contrat.md)

- **But** : `contracts/contract-delta.md` dans `openapi.yaml`, code généré, retrait déclaré. Priorité P1.
- **Test indépendant** : `node tools/contract-stability/check.mjs`, régénération sans écart.
- **Dépendances** : aucune (en parallèle de la base).
- **Sous-tâches** :
T018 Contrat : `createDeskTopup`, retrait de `createCashTopup` (WP04)
T019 Contrat : comptage, fermeture, `CashSession`, énumération de la passerelle (WP04)
T020 Contrat : seuils, action de perte, trois opérations nouvelles (WP04)
T021 Code généré, `contract-baseline.json`, `roles.json`, `check.test.mjs` (WP04)
- **Risques** : les tests du serveur qui figent l'empreinte du contrat rougissent (corrigés par WP09).

## Phase 3 — Serveur

### WP06 — Coffre des photos de reçus → [tasks/WP06-coffre-photos.md](tasks/WP06-coffre-photos.md)

- **But** : chiffrer, contrôler, lire sous audit et effacer les photos. Priorité P1.
- **Test indépendant** : tests unitaires du coffre et du format ; intégration de la lecture (rôles) et de
  l'effacement ; démarrage refusé en production sans anneau.
- **Dépendances** : WP03, WP04.
- **Sous-tâches** :
T022 `receipt-format.ts` (JPEG, PNG, 2 Mio) (WP06)
T023 `receipt-vault.ts`, `RECEIPT_KEYRING`, refus de démarrage en production (WP06)
T024 `ReceiptsService.store`, `getOtherPaymentReceipt`, audit `RECEIPT_VIEWED` (WP06)
T025 Travail d'effacement du processus de maintenance (WP06)
T026 Tests de borne : rôles, journaux, production (WP06)
- **Risques** : écart accepté OP-N324 ; `receipt-vault.ts` à faire relire par une personne.

### WP05 — Achat d'UV au guichet (`createDeskTopup`) → [tasks/WP05-api-achat-guichet.md](tasks/WP05-api-achat-guichet.md)

- **But** : l'opération unique, espèces inchangées, « Autre » avec preuve et superviseur. Priorité P1.
- **Test indépendant** : `desk-topup.spec.ts`, `desk-topup-refusals.spec.ts`, `desk-guard.spec.ts`,
  `desk-topup-other.spec.ts`.
- **Dépendances** : WP01, WP04, WP06.
- **Sous-tâches** :
T027 `topups/cash` → `topups/desk`, moyen `CASH` inchangé (WP05)
T028 Moyen `OTHER` : compte, `TOPUP_OTHER`, `other_payment`, photo (WP05)
T029 Seuils et plafonds au catalogue de configuration (WP05)
T030 Jeton du superviseur facultatif, `APPROVAL_REQUIRED`, valideur distinct (WP05)
T031 Codes d'erreur, messages fr/en, `status-matrix`, `debit-paths` (WP05)
T032 Suites `desk-topup*.spec.ts` (renommées et nouvelles) (WP05)
- **Risques** : contenu chaîné de l'idempotence ; limite de corps propre à la route (3 Mio).

### WP07 — Comptage et fermeture par moyen → [tasks/WP07-api-fermeture-par-moyen.md](tasks/WP07-api-fermeture-par-moyen.md)

- **But** : déclarations du caissier, fermeture qui arrête chaque moyen, dette lisible. Priorité P1.
- **Test indépendant** : suites `cash-sessions/*` (comptage aveugle, refus CL081, lignes de `CASH_CLOSE`, dette).
- **Dépendances** : WP02, WP05.
- **Sous-tâches** :
T033 `countCashSession` : déclarations par moyen, vues aveugles (WP07)
T034 `closeCashSession` : CL081, `CASH_CLOSE` par moyen (WP07)
T035 Dette du guichet : lecture et message du dépôt (WP07)
T036 Tests de comptage, fermeture et dette (WP07)
- **Risques** : aucune écriture si tout est nul (comportement gardé) ; écart total au payeur.

### WP08 — Écarts de rapprochement et perte confirmée → [tasks/WP08-api-ecarts-perte.md](tasks/WP08-api-ecarts-perte.md)

- **But** : lire les achats sans ligne ; écrire une perte confirmée à deux. Priorité P2.
- **Test indépendant** : `other-payments/gaps.spec.ts`, `other-payments/loss.spec.ts`.
- **Dépendances** : WP03, WP05.
- **Sous-tâches** :
T037 `listOtherPaymentGaps` (WP08)
T038 `requestOtherPaymentLoss`, action à deux, `ADJUSTMENT` (WP08)
T039 Tests des écarts et de la perte (WP08)
- **Risques** : écriture d'argent à deux : action à faire relire par une personne.

### WP09 — Passerelle et balayages transverses → [tasks/WP09-passerelle-balayages.md](tasks/WP09-passerelle-balayages.md)

- **But** : finir le changement en masse et remettre au vert les balayages qui suivent le contrat. Priorité P2.
- **Test indépendant** : `x-roles-matrix.spec.ts`, cas d'authentification des terminaux, `api-docs.spec.ts`, tests de
  la passerelle, `git grep createCashTopup` limité aux exceptions de l'occurrence map.
- **Dépendances** : WP04, WP05, WP07, WP08.
- **Sous-tâches** :
T040 Passerelle : renommage seul, `OTHER` jamais servi (WP09)
T041 Cas x-roles, cas d'authentification des terminaux, matrice (WP09)
T042 Empreintes du contrat, `api-docs`, balayages d'isolement (WP09)
T043 Contrôle de l'occurrence map (`git grep`) (WP09)
- **Risques** : listes d'exclusion à la main des balayages (`CLAUDE.md`, consigne seule).

## Phase 4 — Back-office et documents

### WP10 — Back-office → [tasks/WP10-back-office.md](tasks/WP10-back-office.md)

- **But** : lignes par moyen, achats sans ligne, photo, demande de perte, seuils. Priorité P2.
- **Test indépendant** : Jest du back-office (écrans touchés, i18n, inventaire des champs).
- **Dépendances** : WP04, WP06 (`audit-codes.ts` régénéré après `RECEIPT_VIEWED`).
- **Sous-tâches** :
T044 Page de session : lignes par moyen (WP10)
T045 Rapprochement : achats sans ligne, photo, demande de perte (WP10)
T046 Configuration : deux seuils et leurs plafonds (WP10)
T047 Cinq langues, inventaire des champs, tests (WP10)
- **Risques** : photo jamais mise en cache du navigateur (`no-store`), affichée seulement à la demande.

### WP11 — Documents → [tasks/WP11-documents.md](tasks/WP11-documents.md)

- **But** : SPEC courante et cible, référence d'API, note à l'équipe de l'app terminal, ADR et points ouverts alignés.
  Priorité P2.
- **Test indépendant** : relecture ; `test/integration/docs/api-docs.spec.ts` si la référence change.
- **Dépendances** : WP05, WP07, WP08.
- **Sous-tâches** :
T048 `SPECIFICATION.md` et SPEC 2.0 cible (WP11)
T049 Référence d'API et note à l'équipe de l'app terminal (WP11)
T050 ADR-351, ADR-352, points ouverts : alignement final (WP11)
- **Risques** : `PRD.md` et `PROMPTS-A-ENVOYER.md` restent à l'orchestrateur.

## Parallélisme

Base (WP01 → WP02 → WP03) et contrat (WP04) en parallèle ; WP10 dès WP04 ; WP06 dès WP03 et WP04 ; WP07 et WP08 en
parallèle après WP05 ; WP09 et WP11 à la fin. **MVP** : WP01, WP04, WP06, WP05 (achat « Autre » de bout en bout).
