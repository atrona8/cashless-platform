# Decision Moment `01M985VDHS3K4H731M0WV60XRA`

- **Mission:** `back-office-mise-en-place-argent-01M984P6`
- **Origin flow:** `plan`
- **Slot key:** `plan.secrets.smtp_key_custody`
- **Input key:** `smtp_key_custody`
- **Status:** `resolved`
- **Created:** `2026-12-07T11:57:28.505997+00:00`
- **Resolved:** `2026-12-07T12:00:09.735809+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

OPE-11 : le processus public de l'API n'a aucun droit KMS ; comment chiffrer le mot de passe SMTP ?

## Options

_(none)_

## Final answer

Anneau de clés comme iban-vault : AES-256-GCM, SMTP_KEYRING/SMTP_ACTIVE_KID, AAD par prestataire, démarrage refusé en production sans anneau ; aucun droit KMS ajouté au processus public ; remplace DM 01M9857TG0AJNH630H5JSAZ1RC ; dette consignée (OP + ADR), levée par la mission d'hébergement (KMS)

## Rationale

_(none)_

## Change log

- `2026-12-07T11:57:28.505997+00:00` — opened
- `2026-12-07T12:00:09.735809+00:00` — resolved (final_answer="Anneau de clés comme iban-vault : AES-256-GCM, SMTP_KEYRING/SMTP_ACTIVE_KID, AAD par prestataire, démarrage refusé en production sans anneau ; aucun droit KMS ajouté au processus public ; remplace DM 01M9857TG0AJNH630H5JSAZ1RC ; dette consignée (OP + ADR), levée par la mission d'hébergement (KMS)")
