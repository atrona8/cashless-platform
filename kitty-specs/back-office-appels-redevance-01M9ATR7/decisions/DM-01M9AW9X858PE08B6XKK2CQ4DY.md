# Decision Moment `01M9AW9X858PE08B6XKK2CQ4DY`

- **Mission:** `back-office-appels-redevance-01M9ATR7`
- **Origin flow:** `plan`
- **Slot key:** `plan.royalty.payout-coexistence`
- **Input key:** `royalty_payout_coexistence`
- **Status:** `resolved`
- **Created:** `2026-12-08T13:08:20.869836+00:00`
- **Resolved:** `2026-12-08T13:18:31.413070+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Redevance : la table payout (bénéficiaire PLATFORM) permet déjà de payer la redevance avec écritures ; comment la ligne de redevance 14i (sans écriture) coexiste-t-elle avec ce chemin ?

## Options

- Objet séparé sans écriture ; créance du grand livre laissée ouverte ; rapprochement en mission F ; consigné (ADR, OP)
- Payée 14i déclenche le payout existant
- Fermer le chemin payout PLATFORM
- Other

## Final answer

Objet séparé sans écriture ; créance L-PLT-REDEV laissée ouverte au grand livre ; rapprochement avec le payout PLATFORM en mission F ; ADR et point ouvert ; bandeau de rappel sur PLT-07 et sur l'écran des versements du prestataire

## Rationale

_(none)_

## Change log

- `2026-12-08T13:08:20.869836+00:00` — opened
- `2026-12-08T13:18:31.413070+00:00` — resolved (final_answer="Objet séparé sans écriture ; créance L-PLT-REDEV laissée ouverte au grand livre ; rapprochement avec le payout PLATFORM en mission F ; ADR et point ouvert ; bandeau de rappel sur PLT-07 et sur l'écran des versements du prestataire")
