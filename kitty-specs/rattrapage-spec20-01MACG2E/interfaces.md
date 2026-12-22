# Interfaces communes — mission RS, parties D, F, G (fait foi pour WP06, WP12 à WP18)

La partie C (WP03 à WP11) suit `interfaces-guichet.md`. Ce fichier fixe les noms que plusieurs lots partagent pour D, F
et G. Un lot qui a besoin d'un nom absent d'ici le choisit dans **ses** fichiers et le signale dans sa note ; il ne
change jamais un nom écrit ici sans l'accord de l'orchestrateur. Contrat accepté par le porteur le 21/12/2026
(`contracts/contract-delta.md`, `DM-01MACH8TSRFVC8F2SV9SK5J22G`).

## 0. Repères du code (relevé du 21/12/2026, lignes indicatives)

- Restitution : `apps/api/src/media/lifecycle/release.controller.ts:50-100` (corps `:75-83`), `release.service.ts`
  (`release` `:97-183`, `chained` `:189-283`, somme `paid` sous verrou `:252-259`, `BREAKAGE` `:282-294`), refus par
  `counterRefusal` (`lifecycle.dto.ts:124-135`). SQL : `release_media` (`0105_refund_drops.sql:343`).
- Caution : `media_batch.deposit_amount`, `deposit_mode` (`FROM_BALANCE` = mode C, `SEPARATE` = mode D) ; modification
  `batches.service.ts:142` (lots `ORDERED` seulement), `0091_media_batch_functions.sql:13-80` ; espèces seulement
  `deposit.service.ts:227-229` ; rendu `refund()` `:138-175`.
- Versements : `0085_payouts.sql` (`payout`, `create_payout_batch`, gardes), `settle_payout` (`0089`, `0132`),
  `apps/api/src/payouts/*`, justificatif `operator_payout_justification` (`0108_platform_views_payout.sql:98-112`,
  contrôleur `operator-payout-justification.controller.ts`), alerte 48 h `processes/controls/payout-overdue.worker.ts`.
- Jours fermés : `0114_closed_days.sql` (pays seulement), `apps/api/src/platform/closed-days/*`.
- Redevance : `0113_royalty_lines.sql`, `apps/api/src/royalty/*`.
- Rappels : `0118_closing_reminders.sql` (`ops_issue_closing_reminders` `:132-185`, `ops_notify_recipients` `:108`),
  `0119_notifier.sql`, `0121`, `0122` ; `notifications/closing-reminders.worker.ts`, `notifier/messages.ts` (fr, en),
  `event_status_history` (`to_status`, `changed_at`).
- Tableau de bord : `operator-console/operator-dashboard.service.ts:27-77` (`alerts` `:44-47`), `operator-console.sql.ts`.
- Enrôlement : `enrollment_attempts_exceeded` (`0030_enrollment_limit_atomic.sql:68`, 10 par code et par heure, 30 par
  adresse), `devices/enrollment/enrollment.service.ts:275`.
- Plafonds hors ligne : `offline/policy/offline-limits-action.ts` (action `OFFLINE_LIMITS_CHANGE` déjà là),
  `offline-policy.controller.ts:61, 78, 95, 112`.

## 1. Codes d'erreur de la base (SQLSTATE) et `ProblemCode`

Le plus haut code pris sur `main` est `CL092`. C prend `CL093` à `CL096`. D, F et G prennent :

| SQLSTATE | `ProblemCode` | HTTP | Sens | Lot qui le lève |
|---|---|---|---|---|
| — (API) | `BREAKAGE_MISMATCH` | 409 | Casse confirmée ≠ solde payé réel | WP13 |
| — (API) | `BREAKAGE_CONFIRMATION_REQUIRED` | 422 | Solde payé restant et aucun `confirmed_breakage` | WP13 |
| — (API) | `DEPOSIT_NOT_REFUNDABLE` | 409 | Rendu d'une caution de mode C (`FROM_BALANCE`) | WP13 |
| `CL097` | `DEPOSIT_FROZEN` | 409 | Caution d'un lot changée après la publication de l'événement | WP12 |
| `CL098` | `PAYOUT_TRANSITION_REFUSED` | 409 | Transition de versement interdite (`PREPARED`, `BLOCKED`, …) | WP14 |
| `CL099` | `PAYOUT_SAME_PERSON` | 409 | Résultat validé par la personne qui l'a saisi | WP14 |
| `CL100` | `CLOSED_DAY_LOCKED` | 409 | Jour fermé passé ou ayant servi à dater un versement | WP14 |
| `CL101` | `ROYALTY_PAYOUT_MISMATCH` | 409 | Redevance sans versement `PLATFORM` confirmé du même événement et du même montant, ou déjà liée | WP14 |

WP06 inscrit **tous** ces codes (contrat, `messages.fr.json`, `messages.en.json`, `sqlstate-map.ts`, `language.ts`) dans
le même commit que le contrat. Les lots de base lèvent les SQLSTATE ; les lots d'API ne créent aucun code.

## 2. Contrat (WP06, noms définitifs)

| Opération (`operationId`) | Méthode et chemin | Rôles | Corps ou réponse |
|---|---|---|---|
| `releaseMedia` (modifiée) | inchangé | inchangés | + `confirmed_breakage` (entier ≥ 0, UV), facultatif au schéma, exigé par le serveur si un solde payé reste |
| `updateMediaBatch` (modifiée, ou l'écriture existante de la caution) | inchangé | inchangés | + réponse `409 DEPOSIT_FROZEN` |
| `listPayouts`, `getPayout` (modifiées) | inchangés | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` (lecture) | `status` + `PREPARED`, `BLOCKED` ; `due_date`, `prepared_at`, `blocked_reason` |
| `validatePayout` (nouvelle) | `POST /payouts/{payout_id}/validation` | `PLATFORM_ADMIN` | réponse `Payout` |
| `blockPayout` (nouvelle) | `POST /payouts/{payout_id}/block` | `PLATFORM_ADMIN` | corps `{ reason }` (1 à 500 caractères) |
| `unblockPayout` (nouvelle) | `POST /payouts/{payout_id}/unblock` | `PLATFORM_ADMIN` | — |
| `confirmPayout` (modifiée) | inchangé | `PLATFORM_ADMIN` (retiré à `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` pour le versement unique `PLATFORM`) | saisie du résultat `CONFIRMED` ou `FAILED` |
| `validatePayoutResult` (nouvelle) | `POST /payouts/{payout_id}/result-validation` | `PLATFORM_ADMIN`, personne distincte de la saisie | — |
| `requestPayoutBatch` (modifiée) | inchangé | inchangés | refus `409 PAYOUT_TRANSITION_REFUSED` pour un grand livre `PLATFORM` (préparation par le système) ; `LEGACY` inchangé |
| `getOperatorPayoutJustification` | inchangé | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` | le `PLATFORM_ADMIN` lit (OP-N237) |
| `listClosedDays`, `addClosedDay`, `removeClosedDay` (modifiées) | inchangés | + `OPERATOR_ADMIN` pour les jours de son prestataire | + `operator_id` (null = pays) ; `removeClosedDay` : `409 CLOSED_DAY_LOCKED` |
| `confirmRoyaltyPayment` (modifiée) | inchangé | inchangés | + `payout_id` exigé ; `409 ROYALTY_PAYOUT_MISMATCH` |
| Contrat de l'organisateur, profil de législation | inchangés | inchangés | + `payout_delay` (0 à `payout_delay_max`), `payout_day_type` (`BUSINESS`, `CALENDAR`) ; profil : `default_payout_delay` (3), `default_payout_day_type` (`BUSINESS`), `payout_delay_max` (30) |
| `getOperatorDashboard` (modifiée) | inchangé | inchangés | `alerts[].type` + `CLOSING_LATE`, `PAYOUT_BLOCKED`, `ENROLLMENT_FAILURES` |
| Réglages du prestataire (opération existante des réglages `OPERATOR`) | inchangé | `OPERATOR_ADMIN` | + `enrollment_max_failures_per_hour` (3 à 10, 6), `enrollment_alert_failures_per_hour` (5 à 200, 20) |

Chaque ajout et retrait est pinné dans `contract-baseline.json` avec `Décision du porteur : 21/12/2026 ADR-413`.

## 3. Base (noms SQL)

- **D (`0139_deposit_freeze.sql`, WP12)** : garde `media_batch_deposit_freeze_guard` (BEFORE UPDATE de
  `deposit_amount`, `deposit_mode`) qui lève `CL097` si l'événement du lot n'est plus `DRAFT`.
- **F (`0140_payout_schedule.sql`, WP14)** :
  - `payout.status` admet `PREPARED`, `BLOCKED` ; colonnes `due_date date`, `prepared_at`, `prepared_by_system boolean`,
    `blocked_reason text`, `blocked_by uuid`, `result_entered_by uuid`, `result_entered_at`, `result_kind`.
  - `contract` (OPERATOR_ORGANIZER) : `payout_delay int`, `payout_day_type text` ; `jurisdiction_profile` :
    `default_payout_delay`, `default_payout_day_type`, `payout_delay_max`.
  - `closed_day.operator_id uuid null` (RLS : un prestataire ne voit et n'écrit que les siens et lit ceux du pays).
  - `payout_due_date(p_event uuid) returns date` (calendrier du pays, moins les jours fermés du prestataire, jamais
    avant l'entrée en `SETTLING`).
  - `ops_prepare_due_payouts(p_now timestamptz) returns int` (DEFINER, `cashless_maint` seul) : prépare le versement
    unique (bénéficiaire `OPERATOR`) de chaque événement `PLATFORM` dû ; idempotente (un seul versement préparé par
    événement) ; aucune écriture au grand livre ; ne rend qu'un compteur.
  - `validate_payout(p_payout uuid, p_actor uuid)` : `PREPARED` → `INITIATED`, écrit `PAYOUT_INITIATED`, montant relu au
    justificatif (refus s'il a changé à la baisse sous le montant préparé : versement repréparé au passage suivant).
  - `block_payout`, `unblock_payout`, `enter_payout_result`, `validate_payout_result` (personne distincte, `CL099`) ;
    `settle_payout` garde la règle propre à l'échec.
  - `closed_day_remove_guard` (`CL100`) ; `royalty_line.payout_id uuid unique` et `royalty_payout_link_guard` (`CL101`).
  - `operator_payout_justification_for_platform(p_operator uuid, p_event uuid)` (DEFINER, `cashless_platform`), lecture
    étroite du justificatif.
- **G (`0141_reminders_enrollment.sql`, WP17)** : `ops_issue_closing_reminders(p_now)` redéfinie (échéances 1 h, 6 h,
  puis toutes les 24 h après `event_status_history.changed_at` de l'état courant ; escalade aux `OPERATOR_ADMIN` au
  4e envoi ; rien après `CLOSED`) ; réglages `enrollment_max_failures_per_hour`, `enrollment_alert_failures_per_hour`
  (niveau `OPERATOR`, contrôlés en base : 3 à 10, 5 à 200) lus par `enrollment_attempts_exceeded` ;
  `ops_enrollment_failure_alerts(p_now)` (DEFINER, `cashless_maint`).
- **Droits** : `post-roles.sql`, à la suite du bloc de C (WP05) : WP14 puis WP17, chacun son bloc commenté. Aucune
  migration ne nomme un rôle.

## 4. Fichiers partagés et propriétaires

| Fichier | Propriétaire | Autres lots |
|---|---|---|
| `packages/contracts/**`, `tools/contract-stability/**`, `apps/api/src/http/messages.*.json`, `apps/api/src/http/language.ts`, `apps/api/src/errors/sqlstate-map.ts`, `apps/back-office/src/generated/operation-roles.ts`, `apps/back-office/src/server/bff/operations.ts` | WP06 | aucun |
| `packages/ledger-sql/post-roles.sql`, `tests/tests_execute_grants.sql` | WP05 | WP14, WP17 : bloc ajouté à la suite (retouche hors carte annoncée, dépendance à WP05) |
| `apps/api/src/processes/maintenance.module.ts` | WP07 | WP15, WP17 : une ligne d'import chacun (retouche annoncée) |
| `apps/api/src/configuration/settings-catalog.ts`, `configuration/messages.ts`, `provisional-defaults.ts` | WP08 | WP15 (délai de versement), WP17 (réglages d'enrôlement) : entrées ajoutées (retouche annoncée) |
| `apps/back-office/src/features/config/**` | WP11 | WP16, WP18 : entrées et textes ajoutés (retouche annoncée) |
| `docs/SPECIFICATION.md`, `docs/archive/SPECIFICATION-2.0-CIBLE.md` | WP02 | aucun |
| Balayages d'isolement et `x-roles` (`apps/api/test/integration/end-to-end/**`, `apps/api/test/unit/contracts/**`) | WP19 | aucun |

## 5. Messages et langues

- `ProblemCode` : fr et en (WP06). Textes du back-office : fr, en, es, it, pt (WP11, WP16, WP18).
- Rappels et alertes envoyés (`notifier/messages.ts`) : fr, en, es, it, pt (WP17) ; `MessageLocale` étendu.

## Correction du 22/12/2026 — versements (ADR-418 ; prime sur les sections précédentes)

- `ops_prepare_due_payouts` et `validate_payout` exigent les six étapes de clôture (`closing_step`) : ignoré à la préparation, `CL098` à
  la validation.
- `requestPayoutBatch` sur `PLATFORM` : `OPERATOR` refusé (`CL098`) ; `PLATFORM` et `LEGAL` admis, à deux personnes.
- `reject_payout_result(p_payout uuid, p_reason text, p_entry_no int, p_actor uuid)`, `validate_payout_result(p_payout uuid, p_entry_no int, p_actor uuid)` (WP14) : résultat saisi et non validé seulement (`CL098` sinon) ;
  motif de 1 à 500 caractères (`CL001`) ; efface la saisie, garde sa trace, permet une nouvelle saisie.
- `POST /payouts/{payout_id}/result/reject`, `rejectPayoutResult`, `PLATFORM_ADMIN`, corps `{ reason }`, réponse `Payout` (WP15 : contrat, API ;
  WP16 : bouton « Refuser la saisie »). Ajout rétrocompatible, accepté par le porteur le 22/12/2026.
- Montant changé entre préparation et validation : refus (`CL055`), plus strict que « baisse seulement ».
- **Numéro de saisie du résultat** (22/12/2026, renforcement) : `payout.result_entry_no`, augmenté à chaque saisie. `Payout` le rend ;
  `validatePayoutResult` et `rejectPayoutResult` le reçoivent dans leur corps (`{ result_entry_no }`, `{ result_entry_no, reason }`), obligatoire.
  Différent de la saisie en cours : `409 PAYOUT_TRANSITION_REFUSED`, et l'écran (WP16) recharge la saisie avant toute nouvelle action.
  Ces deux opérations n'existent pas encore dans `main` : aucun client n'est cassé.
- Le refus d'une saisie est tracé par la base (`PAYOUT_RESULT_REJECTED`) : l'API (WP15) ne le journalise pas une seconde fois.
