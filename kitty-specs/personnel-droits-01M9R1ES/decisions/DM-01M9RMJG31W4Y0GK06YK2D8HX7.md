# Decision Moment `01M9RMJG31W4Y0GK06YK2D8HX7`

- **Mission:** `personnel-droits-01M9R1ES`
- **Origin flow:** `plan`
- **Slot key:** `plan.identity.terminal-admin-credentials-read`
- **Input key:** `terminal_admin_credentials_read`
- **Status:** `resolved`
- **Created:** `2026-12-13T21:22:35.746080+00:00`
- **Resolved:** `2026-12-13T21:22:43.203778+00:00`
- **Resolved by:** `porteur`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Liste fermee du compte cashless-terminal-admin : accepter GET users/{id}/credentials pour retirer le PIN ?

## Options

- Accepter la lecture
- Remplacer par un PIN aleatoire
- Supprimer l utilisateur miroir

## Final answer

Accepter la lecture

## Rationale

Decision du porteur du 13/12/2026 (WP06) : lecture des metadonnees des authentifiants, cible unique, bornee par terminal-admin-bounds.spec.ts ; ADR-359 et OP-N332 completes

## Change log

- `2026-12-13T21:22:35.746080+00:00` — opened
- `2026-12-13T21:22:43.203778+00:00` — resolved (final_answer="Accepter la lecture")
