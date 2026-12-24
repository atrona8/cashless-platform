# Interfaces communes — mission MU

Fait foi sur les noms, codes, signatures et la répartition des fichiers partagés entre lots. Un écart se signale à l'orchestrateur ; il ne se décide pas dans un lot.

## 1. Migrations

| Fichier | Lot | Contenu |
|---|---|---|
| `0146_single_funds_model_guard.sql` | WP02 | arrêt si une ligne `LEGACY` existe ; défaut et contrainte `PLATFORM` ; titulaire vérifié |
| `0147_single_funds_model_functions.sql` | WP07 | 16 fonctions, 4 vues et 1 déclencheur sans double cas |
| `0148_psp_settlement.sql` | WP08 | table, fonction d'écriture, immuabilité, RLS |
| `0149_drop_funds_model.sql` | WP13 | suppression des deux colonnes et du déclencheur `event_funds_model_frozen` |

Aucune migration ne nomme un rôle `cashless_*` : les droits vont dans `post-roles.sql` (section 31, WP08 ; retrait des droits de `funds_model`, WP13).

## 2. Contrôle du titulaire (WP02)

- `ledger_platform_holder_guard()` : déclencheur sur `ledger` (INSERT, UPDATE de `funds_holder_id`), pour `scope_type` `EVENT` et `ORGANIZER` ; la partie doit être de `kind = 'PLATFORM'`.
- `account_platform_holder_guard()` : déclencheur sur `account` (INSERT, UPDATE de `owner_party_id`, `code`, `purpose`), pour `purpose` `BANK` et `PSP` d'un tel grand livre ; même règle.
- `OPERATOR_BILLING` n'est pas concerné. Les titulaires des caisses, d'`A-AUTRE-*` et d'`A-TRANSIT` ne changent pas.
- Refus : `CL001`, message « Modèle unique : seule la plateforme tient la banque et les comptes PSP ». Aucun code nouveau.

## 3. Virement PSP en base (WP08)

Table `psp_settlement` : champs de `data-model.md`. Unicité par index sur `(ledger_id, channel, lower(btrim(bank_reference)))`, `approval_request_id` et `transaction_id`.

```sql
record_psp_settlement(p_ledger uuid, p_channel text, p_amount bigint, p_bank_reference text,
                      p_approval_request uuid, p_transaction uuid) RETURNS uuid   -- SECURITY DEFINER
```

La fonction lit elle-même auteur et valideur dans `approval_request` : ils ne sont pas des paramètres. Elle vérifie que la demande est une `PSP_SETTLEMENT` approuvée de ce prestataire et de ce grand livre, avec la même charge utile, et que l'écriture est une `PSP_SETTLEMENT` de ce grand livre, du même montant, sur `A-PSP-<channel>`.

| Code | Sens | `ProblemCode` |
|---|---|---|
| `CL103` | référence déjà enregistrée pour ce PSP et ce grand livre | `CONFLICT_STATE` (409) |
| `CL104` | demande, écriture ou montant incohérents | `CONFLICT_STATE` (409) |

`sqlstate-map.ts` : WP10. Solde insuffisant : `CL007`, déjà en place.

## 4. Virement PSP dans l'API (WP10)

- Module `apps/api/src/psp-settlements/` : `psp-settlement-action.ts`, `psp-settlement.controller.ts`, `psp-settlement-list.service.ts`, `psp-settlement-target.ts`, `psp-settlements.module.ts`.
- Charge utile de la demande : `{ledger_id, channel, amount, bank_reference, scope_type: 'EVENT', scope_id}` ; `scope_id` lu en base.
- Clé d'écriture : `psp-settlement:<approval_request_id>`, source `BACKOFFICE`, `metadata {approval_request_id, bank_reference}`, `payload {channel, net}`.
- Même personne : `403 FORBIDDEN`, la demande reste `PENDING`. Audit : `PSP_SETTLEMENT_REQUESTED` ; la décision et l'exécution sont déjà auditées par le registre d'approbation.
- Accès de la plateforme à la demande d'un prestataire (plan, P10) : action `PSP_SETTLEMENT` seule, connexion récente (`REAUTH_REQUIRED` sinon). Toute autre action garde sa réponse actuelle.

## 5. Aide commune des tests de l'API (WP04)

`apps/api/test/support/conforming-ledger.ts` :

```ts
ensurePlatformParty(db): Promise<string>                 // partie PLATFORM existante, sinon créée
openConformingLedger(db, eventId): Promise<{ ledgerId; platformId; deskHolderId }>  // passe par open_event_ledger
addPspAccount(db, ledgerId, channel): Promise<string>    // A-PSP-<channel>, tenu par la plateforme
fundWallet(db, ledgerId, paidAccountId, amount, options?): Promise<string>          // achat d'UV équilibré par C-CONVERSION
```

Un test qui monte un grand livre l'appelle. Aucun test nouveau ne cite `funds_model`, sauf la suite de refus de WP02, réécrite par WP13.

## 6. Écran du virement PSP (WP11)

Écran `PLT-13` de `screen-map.json` (dernier pris : `PLT-12`) ; route `/[locale]/platform/psp-settlements`, menu « argent », profil `PLT`. Composants dans `apps/back-office/src/features/psp-settlements/`. Textes en fr, en, es, it et pt.

## 7. Fichiers partagés

| Fichier | Propriétaire | Autres lots |
|---|---|---|
| `packages/ledger-sql/post-roles.sql` | WP08 | WP13 y retire les droits de `funds_model` (retouche hors carte) |
| `packages/contracts/**`, `contract-baseline.json` | WP01 | personne ; un manque se signale |
| `apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts`, `media-isolation.spec.ts` | WP04 | WP10 y ajoute sa liste d'opérations |
| `packages/ledger-sql/tests/tests_execute_grants.sql` | WP03 | WP08 y ajoute sa fonction |
| `apps/api/src/app.module.ts`, `audit/audit.service.ts`, `errors/sqlstate-map.ts` | WP10 | personne |
