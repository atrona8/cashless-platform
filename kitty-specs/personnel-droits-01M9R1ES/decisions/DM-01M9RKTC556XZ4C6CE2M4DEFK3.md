# Decision Moment `01M9RKTC556XZ4C6CE2M4DEFK3`

- **Mission:** `personnel-droits-01M9R1ES`
- **Origin flow:** `plan`
- **Slot key:** `plan.data.merchant-parent-check`
- **Input key:** `merchant_parent_check`
- **Status:** `resolved`
- **Created:** `2026-12-13T21:09:25.286052+00:00`
- **Resolved:** `2026-12-13T21:09:39.062646+00:00`
- **Resolved by:** `porteur`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

CHECK MERCHANT => party.parent_id : quand le poser (15 suites pgTAP sur 17 et ~28 fixtures Jest cassees) ?

## Options

- Le poser en WP14 apres correction des generateurs et fixtures
- Lot dedie avant les autres
- Declencheur limite a l API
- Ne pas le poser

## Final answer

Le poser en WP14 apres correction des generateurs et fixtures

## Rationale

Decision du porteur du 13/12/2026 (implementation WP02) ; rien n arrive en production sans la contrainte, tout est fusionne ensemble

## Change log

- `2026-12-13T21:09:25.286052+00:00` — opened
- `2026-12-13T21:09:39.062646+00:00` — resolved (final_answer="Le poser en WP14 apres correction des generateurs et fixtures")
