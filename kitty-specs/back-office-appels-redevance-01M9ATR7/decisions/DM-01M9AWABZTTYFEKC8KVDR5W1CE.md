# Decision Moment `01M9AWABZTTYFEKC8KVDR5W1CE`

- **Mission:** `back-office-appels-redevance-01M9ATR7`
- **Origin flow:** `plan`
- **Slot key:** `plan.royalty.contest-delay`
- **Input key:** `royalty_contest_delay`
- **Status:** `resolved`
- **Created:** `2026-12-08T13:08:35.962927+00:00`
- **Resolved:** `2026-12-08T13:18:46.469268+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Contestation : sens du délai réglable et où la plateforme le règle par prestataire (droit nouveau, une seule personne) ?

## Options

- Durée maximale d une contestation (défaut 15 j) ; contester possible tant que non payée ; table dédiée écrite par la plateforme seule, réauth et audit
- Other

## Final answer

Délai = durée maximale d'une contestation (défaut 15 j, provisoire, ADR-297) ; contestation possible tant que la ligne n'est pas payée ; à échéance retour à valider ; table dédiée par prestataire écrite par PLATFORM_ADMIN seul, réauthentification, audit

## Rationale

_(none)_

## Change log

- `2026-12-08T13:08:35.962927+00:00` — opened
- `2026-12-08T13:18:46.469268+00:00` — resolved (final_answer="Délai = durée maximale d'une contestation (défaut 15 j, provisoire, ADR-297) ; contestation possible tant que la ligne n'est pas payée ; à échéance retour à valider ; table dédiée par prestataire écrite par PLATFORM_ADMIN seul, réauthentification, audit")
