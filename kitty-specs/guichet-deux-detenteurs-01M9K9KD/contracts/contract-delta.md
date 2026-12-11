# Delta du contrat (`packages/contracts/openapi.yaml`) : mission C

Accepté par le porteur le 11/12/2026 (`DM-01M9KADGB237T40QX8SC0RA4WK`), sauf la déclaration par moyen, déplacée de
`closeCashSession` à `countCashSession` (plus strict, voir `plan.md`). Retrait déclaré dans
`tools/contract-stability/contract-baseline.json` en citant ADR-307 ; note à l'équipe de l'app terminal avant la fusion.

## Retirée
- `createCashTopup` (`POST /topups/cash`).

## Ajoutée : `createDeskTopup` (`POST /topups/desk`)
- Sécurité et rôles : ceux de `createCashTopup` (`deviceMtls`, `deviceToken`, `deviceSignature`, `staffBearer` ;
  `x-roles: [SUPERVISOR, CASHIER, DEVICE]`) ; en-tête facultatif `X-Approval-Token` (superviseur de l'événement).
- Idempotence : celle de `createCashTopup` (clé `<série>:<seq>`, contenu chaîné ; type `TOPUP_CASH` ou `TOPUP_OTHER`).
- Corps `DeskTopupRequest` : champs actuels de `CashTopupRequest` + `method` (`CASH` | `OTHER`, obligatoire) +
  `other_method` (`WAVE` | `ORANGE_MONEY` | `CARD_TPE` | `BANK_TRANSFER` | `OTHER`, obligatoire si `OTHER`, interdit
  sinon) + `proof` (facultatif, `OTHER` seulement) : `{ kind: REFERENCE_SUFFIX, reference_suffix: "[A-Za-z0-9]{4}" }`
  ou `{ kind: PHOTO, media_type: image/jpeg | image/png, content_base64 }` (≤ 2 Mio décodés). Corps ≤ 3 Mio.
- Réponse : celle de `createCashTopup` + `method`, `other_method`, `other_payment_id` (si `OTHER`).
- Refus nouveaux : `422 OTHER_PAYMENT_PROOF_REQUIRED`, `403 APPROVAL_REQUIRED` (sans jeton au-delà du seuil),
  `409 OTHER_PAYMENT_NOT_ALLOWED` (grand livre `LEGACY`), `413` (corps trop gros), `422 RECEIPT_INVALID` (format ou taille).
  Refus existants gardés : `WALLET_LIMIT_EXCEEDED`, `MONTHLY_TOPUP_LIMIT_EXCEEDED`, session absente (`409`), mode du
  terminal, hors ligne.

## Modifiée
- `countCashSession` : corps + `other_totals` (`[{ other_method, amount ≥ 0 }]`, facultatif, un par moyen) ; vue
  `AGENT` toujours aveugle ; vue `MANAGER` après fermeture : théorique, déclaré et écart par moyen.
- `closeCashSession` : refus nouveau `409 OTHER_COUNT_MISSING` ; réponse : lignes par moyen.
- `CashSession` (lecture) : + `other_lines` (après fermeture seulement pour `AGENT`).
- `EdgeStaffTokenAudit.route` : `createCashTopup` → `createDeskTopup` (passerelle V2 fermée).
- Configuration de l'événement : + `other_payment_proof_threshold`, `other_payment_supervisor_threshold`
  (`ORGANIZER_ADMIN`) ; prestataire : + `other_payment_proof_threshold_cap`, `other_payment_supervisor_threshold_cap`
  (`OPERATOR_ADMIN`).
- Demandes d'approbation : action + `OTHER_PAYMENT_LOSS` (`{ other_payment_id, amount, reason }`), deux personnes,
  `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN`.

## Ajoutées (lectures)
- `listOtherPaymentGaps` (`GET /ledgers/{ledger_id}/other-payments/gaps`, `ORGANIZER_ADMIN`, `OPERATOR_ADMIN`,
  pagination par curseur) : achats « Autre » sans ligne au relevé.
- `getOtherPaymentReceipt` (`GET /other-payments/{other_payment_id}/receipt`, mêmes rôles) : photo déchiffrée
  (`image/jpeg` ou `image/png`), `Cache-Control: no-store`, audit `RECEIPT_VIEWED` ; `410` si effacée, `404` si absente.
