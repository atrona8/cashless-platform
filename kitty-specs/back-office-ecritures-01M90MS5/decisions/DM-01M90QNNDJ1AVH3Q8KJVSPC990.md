# Decision Moment `01M90QNNDJ1AVH3Q8KJVSPC990`

- **Mission:** `back-office-ecritures-01M90MS5`
- **Origin flow:** `plan`
- **Slot key:** `plan.architecture.stockage-sessions`
- **Input key:** `stockage_sessions`
- **Status:** `resolved`
- **Created:** `2026-12-04T14:34:58.866555+00:00`
- **Resolved:** `2026-12-04T14:40:43.790933+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Stockage partagé et durable des sessions du personnel (ADR-310)

## Options

- PostgreSQL, base dédiée au back-office, jetons chiffrés au repos (pg 8.23.1)
- Redis (ioredis), nouvelle infrastructure
- Garder la mémoire, ADR-310 reporté
- Other

## Final answer

PostgreSQL : base dédiée au back-office sur le serveur existant, rôle dédié, jetons chiffrés au repos (AES-256-GCM, clé en variable d'environnement) ; dépendance pg 8.23.1 (déjà dans l'API) accordée

## Rationale

_(none)_

## Change log

- `2026-12-04T14:34:58.866555+00:00` — opened
- `2026-12-04T14:40:43.790933+00:00` — resolved (final_answer="PostgreSQL : base dédiée au back-office sur le serveur existant, rôle dédié, jetons chiffrés au repos (AES-256-GCM, clé en variable d'environnement) ; dépendance pg 8.23.1 (déjà dans l'API) accordée")
