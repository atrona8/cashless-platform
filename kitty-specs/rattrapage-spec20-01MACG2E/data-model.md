# Data Model: Rattrapage de la SPEC 2.0 (mission RS)

Guichet « Autre » (C) : voir `data-model-guichet.md` (repris de C, migrations `0136` à `0138`).

## D — Caution et casse (`0139`)
- `media_batch.deposit_amount`, `deposit_mode` : **figés** dès que l'événement du lot a quitté `DRAFT` (garde, code libre).
- `releaseMedia` : corps + `confirmed_breakage` (entier ≥ 0, UV). Invariant : `confirmed_breakage = Σ paid` sous verrou,
  sinon refus sans écriture. Caution `FROM_BALANCE` (mode C) : `refund_deposit_by` refusé.

## F — Versements (`0140`)
- `contract` (OPERATOR_ORGANIZER) : `payout_delay` (jours, ≥ 0), `payout_day_type` (`BUSINESS`, `CALENDAR`).
- `jurisdiction_profile` : `default_payout_delay`, `default_payout_day_type`, `payout_delay_max`.
- `closed_day` : `operator_id` facultatif (null = jour du pays) ; retrait refusé si le jour est passé ou a servi à dater
  un versement préparé.
- `payout` : statuts `PREPARED` → (`BLOCKED` ⇄) → `INITIATED` → `CONFIRMED` | `FAILED` ; `due_date`, `prepared_at`,
  `blocked_reason`, `blocked_by` ; `prepared_by` = système ; `result_entered_by`, `result_validated_by` (distincts).
- `royalty_line.payout_id` (unique, versement `PLATFORM` confirmé, même événement, même montant).

| Depuis | Vers | Par |
|---|---|---|
| (aucun) | `PREPARED` | Système, à `due_date`, événement en `SETTLING` ou après |
| `PREPARED` | `BLOCKED` / `BLOCKED` → `PREPARED` | `PLATFORM_ADMIN`, motif obligatoire |
| `PREPARED` | `INITIATED` | `PLATFORM_ADMIN` (une personne, écart consigné) ; montant relu ≤ justificatif |
| `INITIATED` | `CONFIRMED` / `FAILED` | Saisie par un `PLATFORM_ADMIN`, validation par un autre |

## G — Rappels et enrôlement (`0141`)
- `event_reminder` : échéance calculée depuis `event_status_history.changed_at` de l'état courant ; rang ; escalade au 4e.
- Réglages `OPERATOR` : `enrollment_max_failures_per_hour` (6 ; 3 à 10, décision du porteur DM-01MACH926V50BT9M2G62QKSQ82), `enrollment_alert_failures_per_hour` (20 ; 5 à 200).
- `OperatorDashboard.alerts` : nouveaux types `CLOSING_LATE`, `PAYOUT_BLOCKED`, `ENROLLMENT_FAILURES`.
