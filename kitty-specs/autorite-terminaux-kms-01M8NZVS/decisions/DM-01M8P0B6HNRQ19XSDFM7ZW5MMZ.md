# Decision Moment `01M8P0B6HNRQ19XSDFM7ZW5MMZ`

- **Mission:** `autorite-terminaux-kms-01M8NZVS`
- **Origin flow:** `plan`
- **Slot key:** `plan.startup.kms-check`
- **Input key:** `startup_kms_check`
- **Status:** `resolved`
- **Created:** `2026-11-30T10:34:54.389445+00:00`
- **Resolved:** `2026-11-30T10:53:43.862546+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Au démarrage du processus public, que faire si KMS est injoignable pour vérifier les clés actives ?

## Options

- Démarrer, enrôlement et renouvellement indisponibles (503) jusqu à la vérification réussie
- Refuser de démarrer
- Other

## Final answer

Mode dégradé : démarrage permis si KMS injoignable, enrôlement et renouvellement en 503 jusqu'à une vérification de fond réussie, alarme entre-temps ; clé absente, désactivée, d'un autre type ou discordante = refus de démarrer

## Rationale

_(none)_

## Change log

- `2026-11-30T10:34:54.389445+00:00` — opened
- `2026-11-30T10:53:43.862546+00:00` — resolved (final_answer="Mode dégradé : démarrage permis si KMS injoignable, enrôlement et renouvellement en 503 jusqu'à une vérification de fond réussie, alarme entre-temps ; clé absente, désactivée, d'un autre type ou discordante = refus de démarrer")
