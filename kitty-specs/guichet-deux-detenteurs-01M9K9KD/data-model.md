# Data model : mission C

Tout dans `packages/ledger-sql/migrations/0123_desk_other_payment.sql` (premier numéro libre), sans reprise de données.

## Types et comptes

- `journal_transaction.type` : + `TOPUP_OTHER` (`journal_transaction_type_check` refait `NOT VALID`, depuis 0107).
- `account.purpose` : + `OTHER_PAYMENT` (texte libre ; `account_purpose_guard` l'ajoute aux purposes interdits à
  `cashless_app`).
- Comptes `A-AUTRE-WAVE | OM | TPE | VIREMENT | DIVERS` : `ASSET`, normal D, `allow_negative = false`, `hot = false`,
  `owner_party_id = ledger_desk_holder(ledger)`, créés par `ensure_other_payment_account(p_ledger, p_method)`
  (`SECURITY DEFINER`, refus CL078 si `funds_model <> 'PLATFORM'`).

## Tables nouvelles

### `other_payment`
| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `operator_id`, `ledger_id` | uuid | RLS du prestataire, comme `cash_session` |
| `tx_id` | uuid UNIQUE → `journal_transaction` | type `TOPUP_OTHER` |
| `cash_session_id` | uuid → `cash_session` | session OPEN de l'auteur à l'écriture |
| `other_method` | text CHECK (`WAVE`,`ORANGE_MONEY`,`CARD_TPE`,`BANK_TRANSFER`,`OTHER`) | |
| `amount` | bigint > 0 | |
| `proof_kind` | text NULL CHECK (`PHOTO`,`REFERENCE_SUFFIX`) | obligatoire si `amount > other_payment_proof_threshold` (CL079) |
| `reference_suffix` | text NULL CHECK (4 caractères `[A-Za-z0-9]`) | si `REFERENCE_SUFFIX` |
| `approved_by` | uuid NULL → personne | obligatoire si `amount > other_payment_supervisor_threshold` (CL080) ; ≠ `created_by` |
| `approval_jti` | text NULL | lien vers `approval_token_use` |
| `created_by` | uuid | caissier |
| `loss_tx_id` | uuid NULL → `journal_transaction` | `ADJUSTMENT` de perte confirmée, une seule |
| `created_at` | timestamptz | |
Immuable sauf `loss_tx_id` (posé une fois) : déclencheur.

### `receipt_photo`
| Colonne | Type | Règle |
|---|---|---|
| `other_payment_id` | uuid PK → `other_payment` | une photo au plus par achat |
| `ciphertext` | bytea NULL | NULL après effacement |
| `kid`, `media_type` (`image/jpeg`,`image/png`), `size_bytes` (≤ 2 097 152), `sha256` | | |
| `purge_after` | timestamptz NULL | rapprochement ou perte + 90 jours ; NULL tant que l'écart est ouvert (OP-N325) |
| `purged_at` | timestamptz NULL | |
`SELECT` de `ciphertext` réservé à une fonction de lecture appelée par la route auditée ; `purge_receipt_photos(now)`
efface et date.

### `cash_session_other_count`
| Colonne | Type | Règle |
|---|---|---|
| `count_id` | uuid → `cash_session_count` | rattaché au comptage du caissier |
| `other_method` | text | même liste |
| `declared_amount` | bigint ≥ 0 | |
PK (`count_id`, `other_method`).

## Vues et conditions

- `desk_debt.outstanding` = soldes `A-CAISSE-%` + `A-AUTRE-%` + `A-TRANSIT` (0108 refaite).
- `DESK_DEBT_OPEN` (`closing_new_conditions`, `p_to = 'SETTLING'`) : même somme.
- `issuance_coverage` : + `TOPUP_OTHER`.
- `other_payment_gap` (lecture de `listOtherPaymentGaps`) : achats sans contre-passation, sans ligne rapprochée sur
  leur compte, sans perte confirmée.

## Écritures

| Type | Débit | Crédit |
|---|---|---|
| `TOPUP_OTHER` | `A-AUTRE-<moyen>` ; `C-CONVERSION` | `C-CONVERSION` ; `L-WAL-P` |
| `CASH_CLOSE` (étendu) | `A-TRANSIT` (compté + Σ déclarés) ; payeur des écarts (manque) | `A-CAISSE` (théorique) ; `A-AUTRE-<moyen>` (total de la session) ; payeur (surplus) |
| `ADJUSTMENT` (perte « Autre ») | `L-OPE-PERTES` ou `L-ORG-PERTES` (`cash_diff_bearer`) | `A-TRANSIT` |

## Gardes de `post_transaction` (redéfini depuis 0107)

1. `TOPUP_OTHER` admis sur `C-CONVERSION` (garde 3) et soumis à la garde 2 (UV = conversion ≤ débits `ASSET`).
2. `TOPUP_OTHER` refusé si `funds_model <> 'PLATFORM'` ou `source <> 'ONLINE'` (CL078).
3. `TOPUP_OTHER` refusé en CLOSING comme `TOPUP_CASH`.

## États

Achat « Autre » : écrit → (rapproché | perte confirmée | contre-passé, session ouverte seulement) ; photo : présente →
effacée (90 jours après rapproché ou perte) ; session : OPEN → comptée (espèces + moyens) → CLOSED (refus sans
déclaration d'un moyen utilisé).
