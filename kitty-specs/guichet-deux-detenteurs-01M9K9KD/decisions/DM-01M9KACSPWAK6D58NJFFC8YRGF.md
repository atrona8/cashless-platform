# Decision Moment `01M9KACSPWAK6D58NJFFC8YRGF`

- **Mission:** `guichet-deux-detenteurs-01M9K9KD`
- **Origin flow:** `plan`
- **Slot key:** `plan.security.photo-storage`
- **Input key:** `photo_storage`
- **Status:** `resolved`
- **Created:** `2026-12-11T19:48:31.068468+00:00`
- **Resolved:** `2026-12-11T19:51:36.314504+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Où et comment stocker la photo du reçu ?

## Options

_(none)_

## Final answer

En base, chiffrée par l'API (AES-256-GCM, anneau RECEIPT_KEYRING comme les IBAN), table à part, effacement par travail de maintenance ; écart consigné (clé dans la configuration du processus, KMS avec la mission d'hébergement)

## Rationale

_(none)_

## Change log

- `2026-12-11T19:48:31.068468+00:00` — opened
- `2026-12-11T19:51:36.314504+00:00` — resolved (final_answer="En base, chiffrée par l'API (AES-256-GCM, anneau RECEIPT_KEYRING comme les IBAN), table à part, effacement par travail de maintenance ; écart consigné (clé dans la configuration du processus, KMS avec la mission d'hébergement)")
