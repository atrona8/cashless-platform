# Data Model — Profil de l'utilisateur (mission K)

Migrations `0126_user_profile.sql` (tables) et `0127_user_profile_functions.sql` (fonctions) ; `interfaces.md` fait foi. Toute table porte `operator_id`, RLS ENABLE +
FORCE, politique `tenant_isolation` (modèle 0080). Codes d'erreur nouveaux : premiers numéros libres après CL082
(mission C), soit CL083 à CL085 (OP-N219).

## customer_profile

| Colonne | Type | Règle |
|---|---|---|
| customer_id | uuid PK → `customer_identity(customer_id)` | un profil par compte |
| operator_id | uuid NOT NULL | égal à celui de `customer_identity` (garde) |
| birth_date | date | NULL tant que non saisi ; `> 1900-01-01` et `<= current_date` (CL083) |
| sex | text | `FEMALE`, `MALE`, `UNDISCLOSED` ou NULL (CHECK) |
| city | text | ≤ 80 caractères, NULL permis |
| district | text | ≤ 80 caractères, NULL permis |
| updated_at | timestamptz NOT NULL | |
| anonymized_at | timestamptz | posé par la purge ; ensuite tous les champs sont NULL (CHECK) |

`complete` (calculé, jamais stocké) = `birth_date IS NOT NULL AND sex IS NOT NULL` et numéro vérifié (toujours vrai pour
un festivalier, `customer_identity.verified_at`).

## staff_profile

Mêmes colonnes, clé `user_id` → `app_user(id)`, `operator_id` NULL permis (personne de la plateforme). `complete` exige
aussi `app_user.phone_verified_at IS NOT NULL`.

## app_user (ajout)

- `phone_verified_at timestamptz` : posé seulement par la confirmation d'un code ; remis à NULL si `phone` change par
  un autre chemin (déclencheur).

## profile_photo

| Colonne | Type | Règle |
|---|---|---|
| owner_type | text | `CUSTOMER` ou `APP_USER` |
| owner_id | uuid | PK (owner_type, owner_id) |
| operator_id | uuid | NULL seulement pour `APP_USER` de la plateforme |
| media_type | text | `image/jpeg` ou `image/png` |
| ciphertext | bytea | enveloppe du coffre ; ≤ 2 Mio + en-tête (CHECK de longueur) |
| key_id | text | `kid` de l'anneau |
| created_at | timestamptz | |

Suppression = `DELETE` (pas d'Object Lock ici). Aucune colonne de média ni de bracelet (FR-014).

## staff_phone_challenge

`id`, `operator_id` (NULL permis), `user_id`, `phone` (E.164), `code_hash` (HMAC 32 octets), `channel`,
`created_at`, `expires_at` (≤ 10 min), `attempts` (0..5), `consumed_at`, `invalidated_at` ; index (`user_id`,
`created_at`) pour la limite de 5 par heure.

## Changement de numéro du festivalier

Réutilise `otp_challenge` (0080) avec une colonne `purpose` (`LOGIN` par défaut, `PHONE_CHANGE`) et `customer_id`
(NULL pour `LOGIN`). Confirmation : `customer_identity.phone` change dans la même transaction ; conflit
`UNIQUE (operator_id, phone)` → refus neutre (CL083), sans révéler le titulaire.

## Fonctions

| Fonction | Rôle | Remarque |
|---|---|---|
| `platform_staff_profile_get(user_id)` / `_put(...)` | `SECURITY DEFINER` | personne de la plateforme, elle seule |
| `event_audience_stats(event_id)` | `SECURITY INVOKER` sous RLS | grille âge × sexe, cases < 5 → NULL, aucun total |
| `purge_expired_profiles(batch int)` | rôle de maintenance | efface champs, photo, défis ; rend le nombre traité |

## États

```mermaid
stateDiagram-v2
  [*] --> Incomplet: compte créé
  Incomplet --> Complet: date de naissance + sexe (+ numéro vérifié pour le personnel)
  Complet --> Complet: modification
  Complet --> Anonymisé: échéance de conservation
  Incomplet --> Anonymisé: échéance de conservation
  Anonymisé --> Incomplet: nouvelle activité puis nouvelle saisie
```

## Droits (`post-roles.sql`, section K)

- `cashless_app` : SELECT, INSERT, UPDATE sur `customer_profile`, `staff_profile`, `staff_phone_challenge` ; SELECT,
  INSERT, DELETE sur `profile_photo` ; EXECUTE sur les fonctions DEFINER et `event_audience_stats`. Aucun DELETE sur
  les profils (l'anonymisation est une mise à jour).
- Rôle de maintenance : EXECUTE `purge_expired_profiles` seulement.
- Fichier à faire relire par une personne.
