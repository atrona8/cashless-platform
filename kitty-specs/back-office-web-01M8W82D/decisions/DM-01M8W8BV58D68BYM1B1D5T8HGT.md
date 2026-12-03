# Decision Moment `01M8W8BV58D68BYM1B1D5T8HGT`

- **Mission:** `back-office-web-01M8W82D`
- **Origin flow:** `plan`
- **Slot key:** `plan.auth.token-custody`
- **Input key:** `auth_token_custody`
- **Status:** `resolved`
- **Created:** `2026-12-02T20:50:30.696236+00:00`
- **Resolved:** `2026-12-02T20:57:19.301921+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Comment le back-office garde-t-il le jeton du personnel hors du navigateur ?

## Options

- Relais côté serveur Next.js, OIDC écrit avec jose (déjà au dépôt)
- Relais côté serveur Next.js avec openid-client (dépendance nouvelle)
- Other

## Final answer

Relais côté serveur Next.js, session en cookie HttpOnly, connexion par openid-client (dépendance nouvelle acceptée)

## Rationale

_(none)_

## Change log

- `2026-12-02T20:50:30.696236+00:00` — opened
- `2026-12-02T20:57:19.301921+00:00` — resolved (final_answer="Relais côté serveur Next.js, session en cookie HttpOnly, connexion par openid-client (dépendance nouvelle acceptée)")
