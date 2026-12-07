# Decision Moment `01M9857TG0AJNH630H5JSAZ1RC`

- **Mission:** `back-office-mise-en-place-argent-01M984P6`
- **Origin flow:** `plan`
- **Slot key:** `plan.secrets.smtp_secret_store`
- **Input key:** `smtp_secret_store`
- **Status:** `resolved`
- **Created:** `2026-12-07T11:46:46.400518+00:00`
- **Resolved:** `2026-12-07T11:48:19.574184+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

OPE-11 : où garder le mot de passe SMTP du prestataire ?

## Options

_(none)_

## Final answer

Chiffré en base par clé de données KMS (DataKeyPort/DecryptPort, mécanisme des clés des bracelets) ; texte chiffré AES-256-GCM et clé enrobée en base ; faux KMS refusé en production

## Rationale

_(none)_

## Change log

- `2026-12-07T11:46:46.400518+00:00` — opened
- `2026-12-07T11:48:19.574184+00:00` — resolved (final_answer="Chiffré en base par clé de données KMS (DataKeyPort/DecryptPort, mécanisme des clés des bracelets) ; texte chiffré AES-256-GCM et clé enrobée en base ; faux KMS refusé en production")
