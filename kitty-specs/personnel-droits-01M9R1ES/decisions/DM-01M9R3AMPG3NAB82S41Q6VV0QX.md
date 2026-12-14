# Decision Moment `01M9R3AMPG3NAB82S41Q6VV0QX`

- **Mission:** `personnel-droits-01M9R1ES`
- **Origin flow:** `plan`
- **Slot key:** `plan.identity.staff-token-binding`
- **Input key:** `staff_token_binding`
- **Status:** `resolved`
- **Created:** `2026-12-13T16:21:12.529003+00:00`
- **Resolved:** `2026-12-13T16:22:38.354019+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Liaison du jeton de session du caissier au terminal : RFC 8705 impossible quand l API obtient le jeton pour le terminal

## Options

- Liaison en base : session du personnel liee au terminal, verifiee par l API et la passerelle, ecart consigne
- Le terminal obtient lui-meme le jeton chez Keycloak en mTLS (RFC 8705), l API ne fait que le PIN
- Other

## Final answer

Liaison en base : session du personnel liee au terminal, verifiee par l API et la passerelle, ecart consigne

## Rationale

_(none)_

## Change log

- `2026-12-13T16:21:12.529003+00:00` — opened
- `2026-12-13T16:22:38.354019+00:00` — resolved (final_answer="Liaison en base : session du personnel liee au terminal, verifiee par l API et la passerelle, ecart consigne")
