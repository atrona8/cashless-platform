# Decision Moment `01M8NZWV3QGV2N28VS3QMH92EM`

- **Mission:** `autorite-terminaux-kms-01M8NZVS`
- **Origin flow:** `specify`
- **Slot key:** `specify.ca.approach`
- **Input key:** `ca_approach`
- **Status:** `resolved`
- **Created:** `2026-11-30T10:27:03.927096+00:00`
- **Resolved:** `2026-11-30T10:27:41.142549+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Autorité des terminaux : autorité auto-signée dont la clé vit dans AWS KMS, ou service AWS Private CA ?

## Options

- Autorité auto-signée, clé dans KMS
- AWS Private CA
- Other

## Final answer

Autorité auto-signée, clé P-256 dans AWS KMS (jamais exportée) ; révocation inchangée (statut du terminal et empreinte du certificat en base)

## Rationale

_(none)_

## Change log

- `2026-11-30T10:27:03.927096+00:00` — opened
- `2026-11-30T10:27:41.142549+00:00` — resolved (final_answer="Autorité auto-signée, clé P-256 dans AWS KMS (jamais exportée) ; révocation inchangée (statut du terminal et empreinte du certificat en base)")
