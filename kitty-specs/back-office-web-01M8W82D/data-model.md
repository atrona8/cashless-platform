# Data model — Back-office web, premier lot

Le back-office n'a pas de base. Les entités métier sont celles du contrat (`packages/contracts/openapi.yaml`), lues
par les types générés ; ce document décrit seulement ce que le back-office construit par-dessus.

## Entités propres au back-office

### StaffSession (serveur seulement)

Voir `contracts/session.md`. Jamais sérialisée vers le navigateur.

### StaffContext (navigateur, issu de `getStaffProfile`)

| Champ | Source | Règle |
|---|---|---|
| `userId`, `displayName`, `operatorId` | `StaffProfile` | lu à chaque chargement de la coquille |
| `roles` | ensemble des `assignments[].role` | vide → écran « aucun accès » (FR-003) |
| `assignments` | `StaffProfile.assignments` | affichés, jamais utilisés pour filtrer des données |

### MenuEntry

| Champ | Règle |
|---|---|
| `key`, `href`, `labelKey` | statiques |
| `operationId` | opération principale de l'écran |
| visible si | `roles ∩ operationRoles[operationId] ≠ ∅` (R-07) |

Menus du premier lot : Tableau de bord, Événements, Ventes, Anomalies, Recherche, Terminaux, Modèles de téléphone,
Demandes, Finances (sous l'événement : Relevé, Soldes restants, Caisses, Versements, Rapprochement, Export comptable).

### ApiFailure (navigateur)

| Champ | Source |
|---|---|
| `status` | statut HTTP |
| `code` | `ProblemCode` du corps `problem+json` (ou `SESSION_EXPIRED` du relais) |
| `reason` | propriété de premier niveau quand présente (ex. `ANOMALY_KIND_NOT_CLASSIFIABLE`) |
| `fieldErrors` | erreurs de champ du corps, affichées sous le champ |
| `retryAfterSeconds` | en-tête `Retry-After` (429) |

Message : `i18n.errors[code]` sinon message générique + code affiché (FR-011).

## Entités du contrat lues (sans copie de type)

`Event` (dont `timezone`, `currency`, `ledger_id`, `status`), `ResolvedEventConfig`, `Sale`/page de ventes, `Anomaly`
(`classifiable`, `classification`), résultat de `searchMedia`, `WalletOverview`, résultat de `searchCustomerByPhone`
(numéro masqué), `DevicePage`/`DeviceAdminDetail` (`device_model`, `nfc_level`), page de modèles de téléphone,
`ApprovalRequest`, `PartyStatement` (`party_kind` ∈ MERCHANT, ORGANIZER, OPERATOR, PLATFORM ; `closing_balance`,
lignes paginées), soldes restants, `CashSession`, droits à versement, versements, rapprochement.

## Règles d'affichage

- **Pagination** : `next_cursor` rendu tel quel ; « charger la suite » tant que `has_more` ; filtres identiques d'une
  page à l'autre.
- **Montants** : unités mineures ; XOF sans décimale ; « UV » pour soldes et paiements, « FCFA » pour l'argent réel.
- **Dates** : UTC → fuseau de l'événement ; hors événement, fuseau du navigateur avec mention.
- **Anomalie** : bouton « classer » seulement si `classifiable` et pas de `classification`.
- **Terminal** : `nfc_level` `TOLERATED` ou `UNTESTED` → badge d'avertissement, jamais d'action bloquante.

## Transitions

Seule transition déclenchée par le back-office : anomalie ouverte → traitée (`classifyAnomaly`). `409 CONFLICT_STATE`
→ message « déjà traitée » et rechargement de l'anomalie ; `422` avec `reason` → message dédié.
