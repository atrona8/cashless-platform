> **Mission RS (21/12/2026)** : fichier repris de la mission C, numéros de lot, de sous-tâche, d'exigence, de
> migration et de code d'erreur renumérotés. **Changement de répartition** : `apps/api/src/errors/sqlstate-map.ts`,
> `apps/api/src/http/language.ts` et `apps/back-office/src/server/bff/operations.ts` appartiennent désormais au lot du
> contrat **WP06**, qui y inscrit les codes et opérations de toute la mission (C, D, F, G) ; WP08 et WP11 ne les touchent
> plus. Les numéros de ligne cités datent du 11/12/2026 : à revérifier.

# Interfaces entre lots : mission C (`rattrapage-spec20-01MACG2E`)

**Fait foi** sur les noms, signatures, codes, messages, chemins et la répartition des fichiers communs. Un écart se
signale dans la note du lot ; il ne se tranche jamais en silence. `M/` = `packages/ledger-sql/migrations/`.

## 0. Écarts au plan décidés aux tâches (orchestrateur, 11/12/2026)

- **E1** : trois migrations au lieu d'une (`0136` achat, `0137` fermeture et dette, `0138` photo, écarts, perte), une
  par lot de base, pour que les lots n'aient aucun fichier commun. Les droits des trois sont dans `post-roles.sql`,
  tenu par WP05 seul.
- **E2** : codes d'erreur de la base CL093 à CL082 (§1.5) ; aucun autre.
- **E3** : `OTHER_PAYMENT_NOT_ALLOWED` couvre aussi la source non `ONLINE` (hors ligne, passerelle).

- **E4 (corrections après rédaction des prompts, 11/12/2026, priment sur §1 à §3)** :
  1. Dernières définitions : `post_transaction` et `issuance_coverage` = `M/0110` (garde 5 de la caution comprise),
     pas `M/0107` ; `begin_cash_close` = `M/0059:347` ; `check_wallet_limits` (dernière définition à retrouver) compte
     `TOPUP_OTHER` avec `TOPUP` et `TOPUP_CASH` (sinon l'achat « Autre » échappe aux plafonds, FR-106) : WP03.
  2. `finish_cash_close` est aussi redéfinie par WP04 (transit = compté + déclarés ; « rien à écrire » seulement si
     tout est nul).
  3. `cash_session_count` a pour clé `(cash_session_id, count_no)` : `cash_session_other_count` porte
     `(cash_session_id, count_no, other_method)`.
  4. Écritures par fonctions `SECURITY DEFINER` (aucun `INSERT` direct à `cashless_app`) : `record_other_payment(...)`
     (WP03) et `record_other_counts(...)` (WP04) ; WP05 les accorde.
  5. `TOPUP_OTHER` n'est pas rattaché par `attach_cash_tx` (qui exige une ligne `A-CAISSE`) : le rattachement à la
     session est `other_payment.cash_session_id`.
  6. `receipt_photo` porte `operator_id` (RLS) ; `purge_receipt_photos` est accordée à `cashless_maint` seul ; WP05
     prouve qu'elle traverse la RLS forcée, sinon s'arrête et le signale.
  7. Messages fr/en des `ProblemCode` nouveaux (`apps/api/src/http/messages.fr.json`, `messages.en.json`) : **WP06**,
     dans le même commit que le contrat (le `satisfies` de `language.ts` ne rougit jamais) ; WP08 garde
     `sqlstate-map.ts`.
  8. Contrôle de stabilité : l'ensemble épinglé des opérations `x-edge-available` remplace `createCashTopup` par
     `createDeskTopup` (16 opérations, aucune ajoutée ni retirée ; `check.mjs` et `check.test.mjs`) : WP06. La
     passerelle ne sert jamais le moyen `OTHER` (WP19).
  9. **Décision du porteur du 11/12/2026** : `TOPUP_OTHER` entre dans l'assiette `TOPUP_AMOUNT` des frais du
     prestataire (`apps/api/src/closing/calculators/operator-fee.ts:28`) ; WP08 aussi : totaux de la console
     (`operator-console/operator-console.sql.ts:27`, « Autre » à part des espèces) et correspondances de l'export
     (`statements/account-mappings.service.ts:22`).
  10. Idempotence : WP08 prouve qu'un rejeu de la même clé avec un autre `other_method`, un autre montant ou une autre
      preuve est refusé (empreinte de la requête entière) ; le contenu chaîné de `sync_protocol.md` §3.3 n'est pas
      changé (l'achat « Autre » n'est jamais hors ligne).
  11. `getDeskDebt` n'expose pas `in_other_accounts` (absent du contrat) ; `outstanding` le comprend.
  12. Fichiers sans lot, rattachés : `tools/demo-data/seed-backoffice-demo.ts`, `tools/demo-data/seed-platform-demo.ts`, `apps/gateway/test/**`,
      `apps/api/test/unit/idempotency/device-key-offline.spec.ts` → WP19 ; `docs/02-use-case-diagram.md`,
      `docs/spec-index.json` → WP20 ; `.github/CI.md` → WP19 ; `apps/back-office/src/generated/audit-codes.ts` (régénéré
      après WP07, `RECEIPT_VIEWED`) → WP11, qui dépend donc aussi de WP07.
  13. Arbitrages des rédacteurs retenus : superviseur revérifié en base (`cash_actor_allowed`, renforcement) ; photo
      obligatoire quand `proof_kind = PHOTO` (contrôle différé) ; un jeton de superviseur présenté sous le seuil est
      vérifié et consommé ; un moyen entièrement contre-passé exige une déclaration à 0 ; un total déclaré pour un
      moyen non utilisé est un surplus (comme les espèces).

## 1. Base

### 1.1 `0136_desk_other_payment.sql` (WP03)

- `journal_transaction_type_check` refaite `NOT VALID` depuis `M/0107:22-29`, + `TOPUP_OTHER`.
- `post_transaction` : **dernière définition `M/0107` reprise mot à mot**, seules changent :
  - garde 3 : `p_type NOT IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER','REVERSAL')` ;
  - garde 2 et garde 4 : `p_type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER')` ;
  - blocage CLOSING (§3) : `TOPUP_OTHER` ajouté à la liste ;
  - nouveau refus, avant les écritures : `TOPUP_OTHER` si `ledger.funds_model <> 'PLATFORM'` ou
    `p_source <> 'ONLINE'` → `CL093`.
  `diff` de l'ancien et du nouveau corps dans la note de lane.
- `issuance_coverage` (dernière définition `M/0110` ou `M/0108`, la plus récente) : `TOPUP_OTHER` compté avec
  `TOPUP` et `TOPUP_CASH`.
- `account_purpose_guard` (`M/0036:537-548`, dernière définition) : `OTHER_PAYMENT` ajouté aux purposes interdits en
  création directe à `cashless_app`.
- `ensure_other_payment_account(p_ledger uuid, p_method text) RETURNS uuid` : `SECURITY DEFINER`, `VOLATILE`,
  `SET search_path = public, pg_temp`, `assert_tenant` en tête ; refuse `CL093` hors `PLATFORM` ; crée au besoin
  (`ON CONFLICT DO NOTHING`, puis relecture) le compte `A-AUTRE-<suffixe>` : `family ASSET`, `purpose OTHER_PAYMENT`,
  `normal_side D`, `allow_negative false`, `hot false`, `owner_party_id = ledger_desk_holder(p_ledger)`.
  Suffixes : `WAVE`→`WAVE`, `ORANGE_MONEY`→`OM`, `CARD_TPE`→`TPE`, `BANK_TRANSFER`→`VIREMENT`, `OTHER`→`DIVERS`.
- Colonnes `event.other_payment_proof_threshold bigint NOT NULL DEFAULT 10000 CHECK (>= 0)` et
  `event.other_payment_supervisor_threshold bigint NOT NULL DEFAULT 50000 CHECK (>= 0)`.
- Table `other_payment` (`data-model.md`), RLS du prestataire comme `cash_session`, déclencheur d'immuabilité (seul
  `loss_tx_id` passe de NULL à une valeur, une fois).
- Déclencheur `other_payment_guard` (`BEFORE INSERT`) : lit les seuils de l'événement du grand livre **à l'écriture** ;
  `amount > proof_threshold` sans `proof_kind` → `CL094` ; `amount > supervisor_threshold` sans `approved_by` → `CL095` ;
  `approved_by = created_by` → `CL095` ; la transaction `tx_id` doit être un `TOPUP_OTHER` de même montant.

### 1.2 `0137_cash_close_by_method.sql` (WP04)

- Table `cash_session_other_count (count_id uuid → cash_session_count, other_method text, declared_amount bigint ≥ 0,
  PK (count_id, other_method))`, RLS et immuabilité comme `cash_session_count`.
- `cash_session_other_totals(p_session uuid) RETURNS TABLE (other_method text, account_id uuid, expected bigint)` :
  `SECURITY INVOKER`, `STABLE` : par moyen utilisé dans la session, somme des `TOPUP_OTHER` attachés moins leurs
  contre-passations.
- `begin_cash_close` (dernière définition `M/0040:19`) : en plus, refus `CL096` si un moyen de
  `cash_session_other_totals` n'a pas de ligne dans `cash_session_other_count` pour le **dernier** comptage.
- `desk_debt` (`M/0108:46`) : `outstanding` = soldes `A-CAISSE-%` + `A-AUTRE-%` + `A-TRANSIT` ; colonne ajoutée
  `in_other_accounts`.
- Condition `DESK_DEBT_OPEN` (`closing_new_conditions`, `M/0107`, bloc `p_to = 'SETTLING'`) : même somme.

### 1.3 `0138_receipts_gaps_loss.sql` (WP05)

- Table `receipt_photo` (`data-model.md`) ; `SELECT` de `ciphertext` refusé à `cashless_app` (droits par colonne) ;
  écriture par `store_receipt_photo(p_other_payment uuid, p_ciphertext bytea, p_kid text, p_media_type text, p_size int,
  p_sha256 text)` (DEFINER) ; lecture par `read_receipt_photo(p_other_payment uuid) RETURNS TABLE (ciphertext bytea,
  kid text, media_type text, purged_at timestamptz)` (DEFINER, `assert_tenant`).
- `purge_after` posé par déclencheur : au rapprochement d'une ligne sur le `tx_id` de l'achat
  (`external_statement_line.matched_tx_id`) ou à la pose de `loss_tx_id` : `now() + interval '90 days'`.
- `purge_receipt_photos(p_now timestamptz) RETURNS integer` (DEFINER, sans locataire, comme
  `purge_psp_event_bodies`) : `ciphertext = NULL`, `purged_at = p_now` pour `purge_after <= p_now`.
- Vue `other_payment_gap` (`security_barrier`, RLS du prestataire) : `other_payment_id, ledger_id, tx_id,
  other_method, amount, created_at, cash_session_id` des achats sans contre-passation, sans ligne rapprochée, sans
  `loss_tx_id`.
- Action d'approbation `OTHER_PAYMENT_LOSS` : `approval_request_action_check` refaite depuis `M/0107:41-48`.
- `record_other_payment_loss(p_other_payment uuid, p_tx uuid)` (DEFINER) : pose `loss_tx_id` ; refus `CL082` si
  l'achat est rapproché, contre-passé ou déjà en perte.
- `post-roles.sql` : `GRANT EXECUTE` à `cashless_app` sur `ensure_other_payment_account`, `cash_session_other_totals`,
  `store_receipt_photo`, `read_receipt_photo`, `record_other_payment_loss` ; `purge_receipt_photos` au rôle du
  processus de maintenance (comme `purge_psp_event_bodies`) ; `SELECT` sur `other_payment_gap`,
  `cash_session_other_count`, `other_payment` (sans `UPDATE`/`DELETE`).

### 1.4 Écritures

| Type | Lignes (montant signé : débit +, crédit −) |
|---|---|
| `TOPUP_OTHER` | `A-AUTRE-<m>` +a ; `C-CONVERSION` −a ; `C-CONVERSION` +a ; `L-WAL-<w>-P` −a |
| `CASH_CLOSE` | `A-TRANSIT` +(compté + Σ déclarés) ; `A-CAISSE-<s>` −théorique ; `A-AUTRE-<m>` −attendu(m) ; écart total au payeur (`L-OPE-PERTES` si `cash_diff_bearer = OPERATOR`, sinon `L-ORG-PERTES`) : +(théoriques − déclarés) |
| `ADJUSTMENT` (perte) | payeur des écarts +a ; `A-TRANSIT` −a ; source `BACKOFFICE`, deux personnes, motif |

### 1.5 Codes d'erreur

| SQLSTATE | `ProblemCode` | HTTP | Message fr / en |
|---|---|---|---|
| CL093 | `OTHER_PAYMENT_NOT_ALLOWED` (nouveau) | 409 | « Paiement « Autre » non admis ici. » / "Other payment not allowed here." |
| CL094 | `OTHER_PAYMENT_PROOF_REQUIRED` (nouveau) | 422 | « Une preuve du paiement est exigée. » / "Proof of payment is required." |
| CL095 | `APPROVAL_REQUIRED` (existant) | 403 | message existant |
| CL096 | `OTHER_COUNT_MISSING` (nouveau) | 409 | « Total déclaré manquant pour un moyen. » / "Declared total missing for a method." |
| CL082 | `CONFLICT_STATE` (existant) | 409 | message existant |
| — (API) | `RECEIPT_INVALID` (nouveau) | 422 | « Photo du reçu refusée (format ou taille). » / "Receipt photo rejected (format or size)." |

`sqlstate-map.ts` et `apps/api/src/http/language.ts` : WP08 seul.

## 2. Contrat (WP06, `contracts/contract-delta.md` fait foi)

Énumération `OtherMethod` : `WAVE | ORANGE_MONEY | CARD_TPE | BANK_TRANSFER | OTHER`. Schémas : `DeskTopupRequest`,
`DeskTopupResult`, `OtherPaymentProof` (`oneOf` par `kind`), `OtherCountLine`, `OtherPaymentGap`,
`OtherPaymentLossRequest`. Opérations : `createDeskTopup` (`POST /topups/desk`), `listOtherPaymentGaps`
(`GET /ledgers/{ledger_id}/other-payments/gaps`), `getOtherPaymentReceipt`
(`GET /other-payments/{other_payment_id}/receipt`), `requestOtherPaymentLoss`
(`POST /ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests`). WP06 seul touche
`openapi.yaml`, le code généré (TS, Dart, `apps/back-office/src/generated/`), `contract-baseline.json`,
`tools/contract-stability/x-roles/roles.json`, `check.test.mjs`.

## 3. Serveur

### 3.1 Coffre des photos (WP07) : `apps/api/src/receipts/`

- `receipt-vault.ts` : `sealReceipt(clear: Buffer, aad: { operatorId, otherPaymentId }): { ciphertext: Buffer, kid }`,
  `openReceipt(...)`, format et AAD (`CASHLESS/RECEIPT/v1|<operator_id>|<other_payment_id>`) d'`iban-vault.ts`.
- `receipt-format.ts` : `checkReceipt(base64): { bytes, mediaType }` (JPEG `FF D8 FF`, PNG `89 50 4E 47`, ≤ 2 097 152
  octets décodés) ; sinon `RECEIPT_INVALID`.
- `ReceiptsService.store(tx, otherPaymentId, operatorId, base64)` : appelé par WP08 dans la transaction de l'achat.
- Configuration (`apps/api/src/config/config.ts`) : `RECEIPT_KEYRING`, `RECEIPT_ACTIVE_KID` ; production sans eux →
  démarrage refusé.
- Route `getOtherPaymentReceipt`, audit `RECEIPT_VIEWED` ; travail `receipt-purge.worker.ts` (processus de
  maintenance, `RECEIPT_PURGE_INTERVAL_SECONDS`, défaut 86 400).

### 3.2 Répartition des fichiers communs du serveur

| Fichier | Lot |
|---|---|
| `apps/api/src/errors/sqlstate-map.ts`, `apps/api/src/http/language.ts` | WP08 |
| `apps/api/src/ledger/builders/registry.ts`, `ledger/types.ts`, `ledger/status-matrix.ts`, `builders/festival/topup.ts` | WP08 |
| `apps/api/src/ledger/builders/closing/cash.ts` | WP09 |
| `apps/api/src/ledger/builders/closing/backoffice.ts` | WP10 |
| `apps/api/src/configuration/settings-catalog.ts`, `configuration/messages.ts`, `provisional-defaults.ts` | WP08 |
| `apps/api/src/config/config.ts`, `processes/maintenance.module.ts` | WP07 |
| `apps/api/src/app.module.ts` (import des modules nouveaux) | WP08 (module desk) ; WP07 et WP10 : retouche hors carte d'une ligne, signalée |
| `apps/api/test/integration/end-to-end/x-roles-cases/*`, `device-auth-cases/*` | WP19 |

## 4. Changement en masse

`occurrence_map.yaml` fait foi. Le dossier `apps/api/src/topups/cash/` devient `apps/api/src/topups/desk/`
(`desk-topup.controller.ts`, `desk-topup.service.ts`, `desk-topup.dto.ts`, `desk-topup.module.ts`) ; les suites
`apps/api/test/integration/topups/cash-topup*.spec.ts` et `cash-desk-guard.spec.ts` deviennent
`desk-topup*.spec.ts`, `desk-guard.spec.ts` (WP08). Passerelle : WP19.
