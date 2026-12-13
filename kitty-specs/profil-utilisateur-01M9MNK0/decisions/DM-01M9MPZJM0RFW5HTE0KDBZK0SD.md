# Decision Moment `01M9MPZJM0RFW5HTE0KDBZK0SD`

- **Mission:** `profil-utilisateur-01M9MNK0`
- **Origin flow:** `plan`
- **Slot key:** `plan.security.photo-storage`
- **Input key:** `photo_storage`
- **Status:** `resolved`
- **Created:** `2026-12-12T08:47:43.744934+00:00`
- **Resolved:** `2026-12-12T08:51:56.945538+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Stockage de la photo du profil

## Options

- Chiffrée en base, anneau PROFILE_KEYRING (modèle ADR-352)
- Chiffrée par KMS
- Other

## Final answer

Chiffrée en base (AES-256-GCM, anneau PROFILE_KEYRING, modèle ADR-352), 2 Mio, JPEG/PNG ; écart de sécurité accepté (clé dans la configuration du processus public) : OP + ADR, levée par KMS à la mission d'hébergement

## Rationale

_(none)_

## Change log

- `2026-12-12T08:47:43.744934+00:00` — opened
- `2026-12-12T08:51:56.945538+00:00` — resolved (final_answer="Chiffrée en base (AES-256-GCM, anneau PROFILE_KEYRING, modèle ADR-352), 2 Mio, JPEG/PNG ; écart de sécurité accepté (clé dans la configuration du processus public) : OP + ADR, levée par KMS à la mission d'hébergement")
