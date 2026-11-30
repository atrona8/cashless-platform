# Decision Moment `01M8P1PS6BRZRHS3QEE19SKTED`

- **Mission:** `autorite-terminaux-kms-01M8NZVS`
- **Origin flow:** `plan`
- **Slot key:** `plan.contract.kms-unavailable`
- **Input key:** `kms_unavailable_status`
- **Status:** `resolved`
- **Created:** `2026-11-30T10:58:42.507734+00:00`
- **Resolved:** `2026-11-30T11:01:57.135204+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

KMS indisponible pendant enrollDevice ou refreshDeviceToken : ajouter au contrat une réponse 503 SERVICE_UNAVAILABLE (ajout rétrocompatible) ou garder le contrat et répondre 500 ?

## Options

- Ajouter 503 SERVICE_UNAVAILABLE aux deux opérations
- Garder le contrat, 500
- Other

## Final answer

Ajout rétrocompatible de 503 SERVICE_UNAVAILABLE (réessayer) à enrollDevice et refreshDeviceToken ; C-001 ajusté ; app terminal prévenue

## Rationale

_(none)_

## Change log

- `2026-11-30T10:58:42.507734+00:00` — opened
- `2026-11-30T11:01:57.135204+00:00` — resolved (final_answer="Ajout rétrocompatible de 503 SERVICE_UNAVAILABLE (réessayer) à enrollDevice et refreshDeviceToken ; C-001 ajusté ; app terminal prévenue")
