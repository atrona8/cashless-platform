# Decision Moment `01M8P00079QNGAY5R4N9Z0K6EB`

- **Mission:** `autorite-terminaux-kms-01M8NZVS`
- **Origin flow:** `specify`
- **Slot key:** `specify.security.signing-process`
- **Input key:** `signing_process`
- **Status:** `resolved`
- **Created:** `2026-11-30T10:28:47.465822+00:00`
- **Resolved:** `2026-11-30T10:31:21.084465+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Quel processus détient le droit kms:Sign sur les clés de l'autorité et des jetons : le processus public (qui enrôle et renouvelle) ou un processus de signature dédié ?

## Options

- Processus public, droit limité aux deux clés
- Processus de signature dédié
- Other

## Final answer

Processus public : rôle IAM avec kms:Sign sur ces deux clés seulement ; risque (API compromise fait signer tant qu'elle l'est, sans emporter les clés) consigné en OP et ADR

## Rationale

_(none)_

## Change log

- `2026-11-30T10:28:47.465822+00:00` — opened
- `2026-11-30T10:31:21.084465+00:00` — resolved (final_answer="Processus public : rôle IAM avec kms:Sign sur ces deux clés seulement ; risque (API compromise fait signer tant qu'elle l'est, sans emporter les clés) consigné en OP et ADR")
