# Modèle de données — mission RE

## `cash_topup_correction` (migration `0165`)

| Champ | Règle |
|---|---|
| `id`, `operator_id`, `event_id`, `ledger_id` | Isolation par partenaire (RLS forcée) |
| `wrong_tx_id` | Recharge erronée, `TOPUP_CASH` ; unique : une seule correction |
| `corrected_tx_id`, `corrected_amount` | Nuls ensemble pour une annulation totale ; `0 < corrected_amount < montant erroné` |
| `reversal_tx_id` | Obligatoire au `COMMIT` ; inverse exact de `wrong_tx_id` |
| `cash_session_id`, `device_id`, `media_id` | Ceux de la recharge ; session `OPEN` |
| `requested_by`, `approved_by`, `approval_jti` | Personnes distinctes ; jeton consommé dans la même transaction, unique |
| `reason` | `AMOUNT_ERROR`, `WRONG_MEDIA`, `CASH_NOT_RECEIVED` |
| `created_at` | Heure de la base |

Ajout seul. Aucun droit d'écriture pour `cashless_app` ; écriture par fonctions seulement.

**Invariants.** (1) Une annulation de `TOPUP_CASH` sans ligne complète de la même transaction est refusée. (2) Caisse : `− montant erroné + montant corrigé`. (3) Portefeuille payé : même variation, jamais sous zéro. (4) Une recharge corrigée peut l'être à son tour, par une nouvelle ligne.

## `customer_message` (migration `0166`)

| Champ | Règle |
|---|---|
| `correction_id` | Unique : un message par correction |
| `customer_id` | Téléphone lu au moment de l'envoi, jamais recopié ici |
| `channel`, `status`, `attempts`, `failure_code`, `next_attempt_at` | Même cycle que les envois au personnel ; 5 essais au plus |
| `old_amount`, `new_amount`, `currency` | `new_amount` nul : annulée |

Purge 30 jours après l'état final. La fermeture d'un compte annule les messages en attente.

## `customer_notification` (migration `0167`, ADR-476)

| Champ | Règle |
|---|---|
| `id`, `customer_id`, `operator_id`, `event_id` | Compte rattaché au portefeuille au moment de la correction, téléphone vérifié ou non |
| `kind`, `correction_id` | `CASH_TOPUP_CORRECTED` ou `CASH_TOPUP_CANCELLED` ; `correction_id` unique |
| `old_amount`, `new_amount`, `currency` | Données de la ligne ; aucun texte stocké, aucun solde |
| `created_at`, `read_at` | `read_at` posé une seule fois, par le compte seulement |

Écrite dans la transaction de la correction. Purge à 12 mois (OP-N457).

## `customer_push_token` et envoi de l'alerte (migration `0167`)

| Champ | Règle |
|---|---|
| `customer_id`, `installation_id` | Unique ensemble ; nombre par compte borné, le plus ancien remplacé |
| `platform`, `token` | `ANDROID` ou `IOS` ; un jeton n'appartient qu'à un compte : l'enregistrer le retire à l'autre, sans le dire |
| `updated_at` | Heure de la base |

L'alerte suit le même cycle que `customer_message` (5 essais au plus, purge à 30 jours). Le jeton ne sort que de la fonction de prise.
La fermeture du compte retire les jetons et annule les alertes en attente.
