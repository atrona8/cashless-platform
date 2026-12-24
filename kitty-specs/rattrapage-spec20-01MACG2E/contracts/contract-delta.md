# Changements du contrat d'API (mission RS) — acceptés par le porteur le 21/12/2026 (DM-01MACH8TSRFVC8F2SV9SK5J22G)

Guichet (C) : `contract-delta-guichet.md`, déjà accepté le 11/12/2026 (`createCashTopup` retirée, `createDeskTopup` et
lectures ajoutées).

| Opération | Changement | Rôles | Partie |
|---|---|---|---|
| `releaseMedia` | Corps : `confirmed_breakage` (obligatoire si un solde payé reste) ; refus `409 BREAKAGE_MISMATCH` | inchangés | D |
| `updateMediaBatch` (ou équivalent) | Refus `409` de la caution après publication | inchangés | D |
| `listPayouts`, `getPayout` | États `PREPARED`, `BLOCKED`, `due_date`, motif | + `PLATFORM_ADMIN` ; prestataire en lecture | F |
| `validatePayout` (nouvelle) | `PREPARED` → `INITIATED` | `PLATFORM_ADMIN` | F |
| `blockPayout`, `unblockPayout` (nouvelles) | Motif obligatoire | `PLATFORM_ADMIN` | F |
| `confirmPayout` | Saisie, puis `validatePayoutResult` (nouvelle) par une autre personne | `PLATFORM_ADMIN` (retiré à `OPERATOR_ADMIN` pour le versement unique) | F |
| `getOperatorPayoutJustification` | Ouverte au `PLATFORM_ADMIN` (OP-N237) | inchangés | F |
| `requestPayoutBatch` | Retirée pour le versement unique en `PLATFORM` (préparation par le système) | — | F |
| Contrat de l'organisateur, profil | `payout_delay`, `payout_day_type`, défauts du profil | inchangés | F |
| `listClosedDays`, `addClosedDay`, `removeClosedDay` | Jours du prestataire ; retrait borné (`409`) | + `OPERATOR_ADMIN` pour les siens | F |
| `confirmRoyaltyPayment` | Exige le versement `PLATFORM` lié (`payout_id`) | inchangés | F |
| `getOperatorDashboard` | `alerts` : `CLOSING_LATE`, `PAYOUT_BLOCKED`, `ENROLLMENT_FAILURES` | inchangés | G |
| Réglages du prestataire | `enrollment_max_failures_per_hour` (3 à 10, 6 par défaut, DM-01MACH926V50BT9M2G62QKSQ82), `enrollment_alert_failures_per_hour` (5 à 200, 20) | `OPERATOR_ADMIN` | G |

Chaque ligne entre dans `contract-baseline.json` avec « Décision du porteur : <date> ADR-<n> ». Les noms exacts sont fixés
au lot du contrat, avant tout code d'API.
