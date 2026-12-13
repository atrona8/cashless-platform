# Decision Moment `01M9MPZT07QR9XWVFEMEX54T5V`

- **Mission:** `profil-utilisateur-01M9MNK0`
- **Origin flow:** `plan`
- **Slot key:** `plan.access.platform-path`
- **Input key:** `platform_read_path`
- **Status:** `resolved`
- **Created:** `2026-12-12T08:47:51.303284+00:00`
- **Resolved:** `2026-12-12T08:52:04.536357+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Chemin de lecture de PLATFORM_ADMIN

## Options

- Route sous /operators/{operator_id} (modèle ADR-350)
- Attendre la mission P
- Other

## Final answer

Routes sous /operators/{operator_id} (modèle ADR-350) ; identifiants opaques UUID seulement dans l'URL, jamais de donnée personnelle (test) ; lecture journalisée avec le prestataire

## Rationale

_(none)_

## Change log

- `2026-12-12T08:47:51.303284+00:00` — opened
- `2026-12-12T08:52:04.536357+00:00` — resolved (final_answer="Routes sous /operators/{operator_id} (modèle ADR-350) ; identifiants opaques UUID seulement dans l'URL, jamais de donnée personnelle (test) ; lecture journalisée avec le prestataire")
