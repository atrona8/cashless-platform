# Data Model — 14i

Migrations additives au premier numéro libre (0112 et suivantes), RLS `ENABLE` + `FORCE`, `REVOKE ALL ... FROM PUBLIC`,
droits dans `post-roles.sql` section 20 (« A FAIRE RELIRE PAR UNE PERSONNE »). Montants en unités mineures (`bigint`).

## stand_call (appel d'un stand) — tenant prestataire

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid | clé |
| `operator_id` | uuid | tenant, politique `tenant_isolation` |
| `event_id`, `device_id`, `pos_id` | uuid | copiés du contexte du terminal ; `pos_id` NOT NULL |
| `reason` | text | `ANNULATION`, `BRACELET`, `TERMINAL`, `ESPECES`, `AUTRE` |
| `note` | text NULL | ≤ 140 caractères |
| `status` | text | `OPEN`, `TAKEN`, `CLOSED` |
| `taken_by`, `taken_at` | uuid, timestamptz NULL | posés ensemble |
| `outcome` | text NULL | `RESOLU`, `ANNULATION_DEMANDEE`, `RENVOYE_PRESTATAIRE`, `SANS_SUITE`, `ANNULE_PAR_STAND` |
| `closed_by`, `closed_at` | uuid NULL, timestamptz NULL | `closed_by` nul si annulé par le stand |
| `created_at` | timestamptz | |

Invariants : index unique partiel `(device_id) WHERE status <> 'CLOSED'` (un seul appel ouvert par terminal) ;
transitions `OPEN → TAKEN → CLOSED`, `OPEN|TAKEN → CLOSED (ANNULE_PAR_STAND)` ; seul `taken_by` clôt ; écriture par
fonctions `SECURITY DEFINER` (`stand_call_create`, `_take`, `_close`, `_cancel`) qui verrouillent la ligne
(`FOR UPDATE`) et contrôlent statut d'événement (`LIVE` pour créer ; non `CLOSED` pour prendre et clore).

```mermaid
stateDiagram-v2
  [*] --> OPEN: terminal appelle
  OPEN --> TAKEN: superviseur prend
  OPEN --> CLOSED: terminal annule
  TAKEN --> CLOSED: superviseur clôt / terminal annule
```

## royalty_line (ligne de redevance) — tenant prestataire, lisible par la plateforme

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid | clé |
| `operator_id` | uuid | tenant |
| `event_id` | uuid UNIQUE | une ligne par événement |
| `event_name`, `operator_name`, `currency` | text | copiés (la plateforme ne lit ni `event` ni `party` du prestataire) |
| `amount_ttc`, `amount_ht`, `amount_tax` | bigint | somme des écritures `PLT_REDEV` + `PLT_TAX` de l'événement, figée |
| `status` | text | `TO_VALIDATE`, `TO_PAY`, `PAID`, `BLOCKED`, `CONTESTED` |
| `status_before_block` | text NULL | pour `unblock` |
| `block_reason`, `contest_reason`, `validation_note` | text NULL | motifs ≥ 10 caractères |
| `contested_at`, `contest_deadline` | timestamptz NULL | échéance = `contested_at` + délai du prestataire |
| `paid_on`, `payment_reference`, `paid_by` | date, text, uuid NULL | confirmation du prestataire |
| `created_at`, `updated_at` | timestamptz | |

Naissance : déclencheur `AFTER UPDATE OF status ON event WHEN (NEW.status = 'CLOSED')`, fonction `SECURITY DEFINER`
qui insère la ligne si la somme est > 0 (`ON CONFLICT (event_id) DO NOTHING`). Montant jamais modifié (garde de
colonnes : `GRANT UPDATE (status, ...)` sans les montants ; trigger qui refuse un changement de montant).

Échéance de contestation : **calculée à la lecture** (motif du KYC) — une ligne `CONTESTED` dont `contest_deadline`
est passée est rendue et traitée comme `TO_VALIDATE` avec `contest_expired = true` (alerte) ; toute action la
réécrit d'abord dans cet état sous verrou. Aucun travailleur planifié (le rôle `cashless_maint` n'a pas accès).

```mermaid
stateDiagram-v2
  [*] --> TO_VALIDATE: événement CLOSED
  TO_VALIDATE --> TO_PAY: plateforme valide
  TO_VALIDATE --> CONTESTED: prestataire conteste
  TO_PAY --> CONTESTED: prestataire conteste
  CONTESTED --> TO_PAY: plateforme valide (note)
  CONTESTED --> TO_VALIDATE: échéance passée
  TO_VALIDATE --> BLOCKED: plateforme bloque
  TO_PAY --> BLOCKED: plateforme bloque
  CONTESTED --> BLOCKED: plateforme bloque
  BLOCKED --> TO_VALIDATE: débloque (état d'avant)
  BLOCKED --> TO_PAY: débloque (état d'avant)
  TO_PAY --> PAID: prestataire confirme
```

## royalty_contest_delay (délai par prestataire) — écrit par la plateforme

| Colonne | Type | Règle |
|---|---|---|
| `operator_id` | uuid PK | |
| `days` | int | 1 à 90 ; absent → 15 (provisoire, `confirm_by: porteur du projet`) |
| `updated_by`, `updated_at` | uuid, timestamptz | |

## closed_day (jour fermé) — plateforme, sans tenant

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid | clé |
| `country_code` | char(2) | ISO 3166-1 alpha-2 (liste embarquée dans l'API) |
| `kind` | text | `WEEKLY` (jour de semaine 1-7), `FIXED` (mois-jour, chaque année), `DATED` (date) |
| `weekday`, `month_day`, `on_date` | int, text `MM-DD`, date NULL | un seul renseigné selon `kind` (CHECK) |
| `label` | text | ≤ 80 caractères |
| `created_by`, `created_at` | uuid, timestamptz | |

Unicité : index partiels `(country_code, weekday)`, `(country_code, month_day)`, `(country_code, on_date)`. Bandeau :
aucune ligne `DATED` de l'année en cours pour le pays.

## Audit (actions nouvelles de `AuditAction`)

`STAND_CALL_TAKEN`, `STAND_CALL_CLOSED`, `STAND_CALL_CANCELLED` (création tracée par la ligne elle-même),
`ROYALTY_LINE_VALIDATED`, `ROYALTY_LINE_BLOCKED`, `ROYALTY_LINE_UNBLOCKED`, `ROYALTY_LINE_CONTESTED`,
`ROYALTY_PAYMENT_CONFIRMED`, `ROYALTY_CONTEST_DELAY_SET`, `CLOSED_DAY_ADDED`, `CLOSED_DAY_REMOVED`.
