# Decision Moment `01M9R2FC1KK089E2XFWMMHR2PT`

- **Mission:** `personnel-droits-01M9R1ES`
- **Origin flow:** `plan`
- **Slot key:** `plan.identity.approval-token`
- **Input key:** `approval_token_signer`
- **Status:** `resolved`
- **Created:** `2026-12-13T16:06:18.931843+00:00`
- **Resolved:** `2026-12-13T16:14:16.222617+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Qui signe le jeton d approbation et où est la liaison à l action

## Options

- Keycloak signe, liaison act et act_hash tenue en base par l API
- SPI Java maison dans Keycloak
- Processus signeur séparé
- Other

## Final answer

Keycloak signe, liaison act et act_hash tenue en base par l API

## Rationale

_(none)_

## Change log

- `2026-12-13T16:06:18.931843+00:00` — opened
- `2026-12-13T16:14:16.222617+00:00` — resolved (final_answer="Keycloak signe, liaison act et act_hash tenue en base par l API")
