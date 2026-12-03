# Decision Moment `01M8VFEGX9W6R2Q5YEBW4XHGJV`

- **Mission:** `retrait-remboursements-01M8VDPK`
- **Origin flow:** `plan`
- **Slot key:** `plan.db.removal-strategy`
- **Input key:** `db_removal_strategy`
- **Status:** `resolved`
- **Created:** `2026-12-02T13:35:04.105291+00:00`
- **Resolved:** `2026-12-02T13:39:15.870497+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Retrait en base : suppression reelle (DROP, valeurs retirees des listes, bases de dev a remettre a zero) ou garde (objets gardes pour l historique, toute nouvelle ecriture refusee) ?

## Options

- A: suppression reelle, bases de dev remises a zero
- B: garde sur les objets historiques, suppression des fonctions et des routes
- Other

## Final answer

B: garde sur les objets historiques, suppression des fonctions, des routes, de refund_request et du compte des especes dues

## Rationale

_(none)_

## Change log

- `2026-12-02T13:35:04.105291+00:00` — opened
- `2026-12-02T13:39:15.870497+00:00` — resolved (final_answer="B: garde sur les objets historiques, suppression des fonctions, des routes, de refund_request et du compte des especes dues")
