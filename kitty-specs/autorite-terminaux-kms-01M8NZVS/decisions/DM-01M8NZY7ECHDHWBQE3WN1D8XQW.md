# Decision Moment `01M8NZY7ECHDHWBQE3WN1D8XQW`

- **Mission:** `autorite-terminaux-kms-01M8NZVS`
- **Origin flow:** `specify`
- **Slot key:** `specify.rotation.overlap`
- **Input key:** `rotation_overlap`
- **Status:** `resolved`
- **Created:** `2026-11-30T10:27:49.324154+00:00`
- **Resolved:** `2026-11-30T10:28:32.767026+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Rotation des clés : comment changer la clé de l'autorité et celle des jetons sans couper les terminaux enrôlés ?

## Options

- Recouvrement : ancienne et nouvelle acceptées ensemble
- Sans rotation dans cette mission (consignée)
- Other

## Final answer

Recouvrement : nouvelle clé de jetons signe, ancienne acceptée jusqu'à l'expiration de ses derniers jetons ; nouvelle autorité pour les nouveaux enrôlements, ancienne gardée dans la liste de confiance jusqu'à l'échéance de ses certificats (730 jours max) ; ancienne clé KMS ne signe plus

## Rationale

_(none)_

## Change log

- `2026-11-30T10:27:49.324154+00:00` — opened
- `2026-11-30T10:28:32.767026+00:00` — resolved (final_answer="Recouvrement : nouvelle clé de jetons signe, ancienne acceptée jusqu'à l'expiration de ses derniers jetons ; nouvelle autorité pour les nouveaux enrôlements, ancienne gardée dans la liste de confiance jusqu'à l'échéance de ses certificats (730 jours max) ; ancienne clé KMS ne signe plus")
