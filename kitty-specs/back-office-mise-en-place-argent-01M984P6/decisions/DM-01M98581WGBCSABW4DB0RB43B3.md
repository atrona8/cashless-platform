# Decision Moment `01M98581WGBCSABW4DB0RB43B3`

- **Mission:** `back-office-mise-en-place-argent-01M984P6`
- **Origin flow:** `plan`
- **Slot key:** `plan.secrets.smtp_client`
- **Input key:** `smtp_client`
- **Status:** `resolved`
- **Created:** `2026-12-07T11:46:53.968754+00:00`
- **Resolved:** `2026-12-07T11:48:27.110640+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

OPE-11 : quel client SMTP pour l'e-mail d'essai ?

## Options

_(none)_

## Final answer

nodemailer, nouvelle dépendance de l'API inscrite dans la pile (ADR) avec contrôles de chaîne d'approvisionnement (DIRECTIVE_051) ; service externe mail.smtp soumis à PRODUCTION_ENABLED_SERVICES

## Rationale

_(none)_

## Change log

- `2026-12-07T11:46:53.968754+00:00` — opened
- `2026-12-07T11:48:27.110640+00:00` — resolved (final_answer="nodemailer, nouvelle dépendance de l'API inscrite dans la pile (ADR) avec contrôles de chaîne d'approvisionnement (DIRECTIVE_051) ; service externe mail.smtp soumis à PRODUCTION_ENABLED_SERVICES")
