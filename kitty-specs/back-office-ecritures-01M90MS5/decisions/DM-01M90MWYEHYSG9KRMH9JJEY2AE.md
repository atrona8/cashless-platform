# Decision Moment `01M90MWYEHYSG9KRMH9JJEY2AE`

- **Mission:** `back-office-ecritures-01M90MS5`
- **Origin flow:** `specify`
- **Slot key:** `specify.security.confirmation-action`
- **Input key:** `confirmation_action`
- **Status:** `resolved`
- **Created:** `2026-12-04T13:46:31.761784+00:00`
- **Resolved:** `2026-12-04T14:19:27.713513+00:00`
- **Opened by:** `cli`
- **Other answer:** `true`

## Question

Que doit faire la personne avant une écriture (décision, révocation, configuration) ?

## Options

- Reconnexion récente exigée (moins de 5 min) avant toute écriture
- Confirmation à l écran seulement
- Reconnexion récente seulement pour les décisions d approbation
- Other

## Final answer

Reconnexion récente exigée (authentification de moins de 5 minutes auprès du serveur d'identité) avant toute écriture ; sinon nouvelle authentification puis reprise de l'action

## Rationale

_(none)_

## Change log

- `2026-12-04T13:46:31.761784+00:00` — opened
- `2026-12-04T14:19:27.713513+00:00` — resolved (final_answer="Reconnexion récente exigée (authentification de moins de 5 minutes auprès du serveur d'identité) avant toute écriture ; sinon nouvelle authentification puis reprise de l'action")
