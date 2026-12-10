# Data Model: Back-office, finition (14k)

Aucune table nouvelle. Les quatre opérations ajoutées lisent des données existantes ; le front ajoute des données de
présentation générées ou copiées.

## Lectures nouvelles (API)

### PlatformAdmin (lecture de `role_assignment` + `app_user`)

| Champ | Source | Note |
|---|---|---|
| `assignment_id` | `role_assignment.id` | sert au retrait |
| `user_id`, `display_name`, `email` | `app_user` | |
| `granted_at`, `granted_by` | `role_assignment` | `granted_by` résolu en nom par l'écran |

Invariants : seules les attributions `role = 'PLATFORM_ADMIN'`, `scope_type = 'PLATFORM'`, `revoked_at IS NULL`.

**Retrait** (`revokePlatformAdmin`) : `revoked_at`, `revoked_by` posés ; refus si `assignment` = celle de l'appelant
(403) ou s'il ne reste qu'une attribution active (403) ; vérification et écriture dans une même transaction avec
verrou (deux retraits simultanés ne peuvent pas laisser zéro administrateur) ; ligne d'audit ; réauthentification.

### KycVerification (schéma existant, liste paginée)

Champs exactement ceux de `KycVerification` du contrat. Portée : prestataire de l'appelant (`OPERATOR_ADMIN`) ;
pour `ORGANIZER_ADMIN`, vérifications dont le portefeuille appartient à l'événement demandé (`event_id` obligatoire)
d'un événement de son organisateur. Filtres : `status`, `event_id`, curseur, `limit` ≤ 50. Tri : `verified_at` décroissant.

### CashDeposit (demandes d'approbation `CASH_DEPOSIT` d'un grand livre)

| Champ | Source |
|---|---|
| `approval_request_id`, `status` (PENDING, APPROVED, REJECTED, EXECUTED, FAILED…) | demande d'approbation |
| `amount`, `currency`, `bank_reference` | charge de la demande |
| `requested_by`, `requested_at`, `decided_by`, `decided_at` | demande d'approbation |
| `transaction_id` | écriture produite à l'exécution, si exécutée |

Portée : grand livre du prestataire (`OPERATOR_ADMIN`) ou d'un événement de l'organisateur (`ORGANIZER_ADMIN`) ;
404 sinon.

## Données de présentation (back-office)

### SettingDefinition (copie du catalogue)

`key`, `levels[]`, `kind` (enum, enumSet, int, amount, boolean, datetime, uuid, text), `values[]`, `min`, `max`,
`default`, `cappedBy`, `productionOnly` (valeurs admises en production), `labelKey`, `helpKey`. Invariant : égale au
catalogue de l'API pour chaque clé de la cascade (test).

### AuditCodes (généré)

`actions: string[]`, `objectTypes: string[]`, source (`api-union`, `api-literal`, `sql`) ; libellés traduits par clé
`audit.action.<CODE>` / `audit.objectType.<code>`. Invariant : tout code écrit par l'API ou la base est présent (test
`--check`).

### FieldInventoryEntry (inventaire)

`screen` (identifiant de la carte), `file`, `field`, `nature` (énumération, référentiel, identifiant, texte libre,
nombre, date), `control` (liste, recherche, date, libre), `justification` (si libre). Invariant : tout paramètre ou champ
`enum` du contrat saisi par un écran a `control ≠ libre`.

### PspSelection (lecture existante)

Par moyen (`WAVE`, `ORANGE_MONEY`, `CARD`) : configuration choisie ou « défaut » ; liste proposée = configurations
`ACTIVE` du même organisateur, même moyen, titulaire = détenteur des fonds de l'événement.

## Transitions affichées

- Écritures à deux personnes : `202` → « demande créée, en attente d'une autre personne » avec lien vers « Demandes à
  approuver » ; rien n'est présenté comme fait.
- `setEventPspSelection` : `200` hors LIVE, `202` pendant LIVE.
- `createFeeRule` / `replaceFeeRule` : `201`, ou `202` pendant LIVE ; une règle n'est jamais modifiée, elle est remplacée.
