# Data Model: Back-office web, second lot

Le back-office ne stocke que des sessions. Les objets écrits (demandes, terminaux, bracelets, identifications,
configurations, relevés) restent ceux de l'API, tels que le contrat les décrit.

## Base `cashless_bo` (propre au back-office)

### `staff_session`

| Colonne | Type | Règle |
|---|---|---|
| `id_hash` | `bytea` PK | SHA-256 de l'identifiant du cookie (256 bits aléatoires) ; l'identifiant n'est jamais stocké |
| `subject` | `text` NOT NULL | `sub` du serveur d'identité |
| `created_at` | `timestamptz` NOT NULL | connexion ; durée absolue 12 h depuis cette date |
| `last_seen_at` | `timestamptz` NOT NULL | inactivité 30 min |
| `auth_time` | `timestamptz` NOT NULL | dernière authentification au serveur d'identité (`auth_time` du jeton) |
| `tokens` | `bytea` NOT NULL | jetons (accès, rafraîchissement, identité) et expiration du jeton d'accès, chiffrés AES-256-GCM |
| `key_id` | `text` NOT NULL | identifiant de la clé de chiffrement (`k1`…) |

Index : `(created_at)` pour la purge. Une session est **valide** si `now − created_at < 12 h` et
`now − last_seen_at < 30 min` ; sinon elle est supprimée à la lecture.

### `pending_login`

| Colonne | Type | Règle |
|---|---|---|
| `state_hash` | `bytea` PK | SHA-256 du `state` OIDC |
| `client_ip` | `inet` NOT NULL | adresse retenue (R-05) |
| `purpose` | `text` NOT NULL CHECK (`login`, `reauth`) | une réauthentification porte aussi `session_hash` |
| `session_hash` | `bytea` NULL | session à mettre à jour (réauthentification seulement) |
| `payload` | `bytea` NOT NULL | vérificateur PKCE, `nonce`, retour, chiffrés (même clé) |
| `created_at` | `timestamptz` NOT NULL | durée de vie 10 min, usage unique (supprimée à la lecture) |

Index : `(client_ip, created_at)`. Invariant : au plus 20 lignes vivantes par `client_ip`.

### Droits

- Propriétaire (migrations) : rôle d'administration local, jamais utilisé par l'application.
- `cashless_bo_app` : `CONNECT` sur `cashless_bo` ; SELECT, INSERT, UPDATE, DELETE sur les deux tables ; rien
  d'autre ; aucun droit sur les bases du grand livre (et le rôle de l'API n'en a aucun sur `cashless_bo`).

## États pilotés depuis le back-office (lus du contrat)

- **Demande à deux personnes** : `PENDING` → `APPROVED` (transitoire) → `EXECUTED` | `FAILED` (approbation) ; `PENDING` → `REJECTED` (refus,
  note) ; `PENDING` → `EXPIRED` (24 h). Décision interdite à son auteur (API).
- **Terminal** : `ACTIVE` ↔ `SUSPENDED` (motif) ; `ACTIVE` | `SUSPENDED` → `REVOKED` (motif, définitif).
- **Bracelet** : liste noire (motif) ; perte → `BLOCKED` ; récupération selon `lost_media_policy` ; réintégration
  par demande `REINSTATE_MEDIA`.
- **Identification** : `VERIFIED` → `REVOKED` par une demande à deux personnes `KYC_REVOCATION` (`202`, motif d'au moins 10 caractères) ; aucune autre modification. Aucune route ne liste les identifications : la révocation part de l'identification créée dans la session ou d'un identifiant saisi.
- **Version de configuration** : contenu complet, version suivante posée par le serveur ; jamais modifiée.
- **Configuration PSP** : `DRAFT` → demande `ACTIVE` | `SUSPENDED` (à deux).
- **Ligne de relevé** : non rattachée → rattachée à une transaction ou à une anomalie ouverte (exactement l'une).
