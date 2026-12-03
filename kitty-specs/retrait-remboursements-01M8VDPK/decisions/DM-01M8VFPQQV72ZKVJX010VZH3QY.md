# Decision Moment `01M8VFPQQV72ZKVJX010VZH3QY`

- **Mission:** `retrait-remboursements-01M8VDPK`
- **Origin flow:** `plan`
- **Slot key:** `plan.security.late-chargeback-adjustment`
- **Input key:** `late_chargeback_adjustment_removal`
- **Status:** `resolved`
- **Created:** `2026-12-02T13:39:33.243198+00:00`
- **Resolved:** `2026-12-02T13:45:49.430629+00:00`
- **Resolved by:** `porteur`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Ecarts de securite : retirer la contestation carte tardive (LATE_CHARGEBACK) et la regularisation tardive (postLateAdjustment) apres verrouillage du grand livre ?

## Options

- A: retirer les deux maintenant (SPEC 2.0), OP + ADR + test
- B: garder LATE_CHARGEBACK jusqu a H, retirer la regularisation tardive
- C: garder les deux jusqu a H
- Other

## Final answer

A: retirer les deux maintenant (SPEC 2.0), OP + ADR + test

## Rationale

Choix du porteur (02/12/2026). Ecart de securite transitoire jusqu a la mission H (grand livre de l app jamais verrouille, ADR-302) : une contestation carte apres verrouillage d un grand livre d evenement ne peut plus etre ecrite. Aucun evenement reel. Consigne par un point ouvert, un ADR leve par H et un test (grand livre LOCKED refuse toute ecriture).

## Change log

- `2026-12-02T13:39:33.243198+00:00` — opened
- `2026-12-02T13:45:49.430629+00:00` — resolved (final_answer="A: retirer les deux maintenant (SPEC 2.0), OP + ADR + test")
