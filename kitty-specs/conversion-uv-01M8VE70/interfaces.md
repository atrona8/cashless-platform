# Interfaces entre lots — Conversion en UV sur un compte de la plateforme (mission J)

Ce fichier fait foi sur les noms, signatures, codes, messages, chemins et la répartition des fichiers communs entre
lots. Un lot qui a besoin d'un nom absent d'ici le signale ; il ne l'invente pas. Lignes citées : état du 03/12/2026
(`feat/conversion-uv`), à revérifier par `grep` avant d'écrire. `M` = `packages/ledger-sql/migrations`, `KIT` =
`packages/ledger-sql/schema_grand_livre_cashless.sql`, `API` = `apps/api/src`.

## 0. Écarts au plan fixés ici (aucun n'affaiblit la sécurité)

| # | Plan / data-model | Fait foi ici | Raison |
|---|---|---|---|
| E1 | `funds_model` défaut `PLATFORM` | colonne `DEFAULT 'LEGACY'` ; `open_event_ledger` recopie `event.funds_model` (E7) | 43 jeux de test insèrent un grand livre à la main : ils restent `LEGACY`, sans `C-CONVERSION`. |
| E2 | une migration `0106` | trois : `0106` (WP01), `0107` (WP02), `0108` (WP03) | une migration par lot de base |
| E3 | réglage `desk_debt_writeoff_delay_days` « plateforme » | clé de `edge_platform_setting` (seule table de réglages globaux, écriture par `set_edge_setting`) | aucune table nouvelle, droits existants |
| E4 | NFR-001 « scénario de référence » | scénario de référence inchangé (`LEGACY`) ; couverture prouvée sur un scénario `PLATFORM` pgTAP (WP03) et sur les parcours Jest (WP05) | les `.sql` générés ne bougent pas |
| E5 | — | **Renforcement** : en `PLATFORM`, une configuration PSP a pour titulaire la plateforme ; seul un `PLATFORM_ADMIN` peut créer une configuration au titulaire plateforme (WP08) | sinon un administrateur d'organisateur pourrait viser le coffre `psp/<plateforme>/…` |
| E7 | « tout grand livre ouvert après la migration » | colonne `event.funds_model` (`DEFAULT 'LEGACY'`), recopiée dans `ledger.funds_model` par `open_event_ledger` ; **l'API de création d'événement pose toujours `PLATFORM`** et n'accepte pas ce champ | 60 fichiers de test ouvrent un grand livre par `open_event_ledger` sur un événement inséré en SQL : ils restent `LEGACY`. En production, tout événement naît par l'API, donc en `PLATFORM` ; aucune route ne permet `LEGACY` (test de WP08). |
| E6 | — | `edge_counter_op` (passerelle V2, désactivée par la mission A) n'est pas adaptée : en `PLATFORM`, sa recharge est refusée par la garde de conversion | refus fermé, chemin déjà hors service (OP-N223) |

## 1. Base de données

### 1.1 Migrations

| Fichier | Lot | Contenu |
|---|---|---|
| `M/0106_platform_ledger.sql` | WP01 | `event.funds_model`, `ledger.funds_model`, `open_event_ledger`, `open_cash_session`, `C-CONVERSION`, titulaires |
| `M/0107_conversion_guard.sql` | WP02 | garde de conversion dans `post_transaction`, type `DESK_DEBT_TO_OPERATOR`, action `DESK_DEBT_WRITEOFF`, condition `DESK_DEBT_OPEN`, réglage du délai, anomalie `ISSUANCE_COVERAGE_GAP`, fonction `desk_debt_writeoff_open_at` |
| `M/0108_platform_views_payout.sql` | WP03 | vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification` ; `create_payout_batch` en `PLATFORM` ; `check_issuance_coverage` |
| `packages/ledger-sql/post-roles.sql` | WP03 seul | droits de toutes les fonctions et vues nouvelles |

- En-tête de chaque migration : mission J, lot, ADR-313, décisions P1 à P6 (`plan.md`), « fichier à faire relire par
  une personne ».
- **Aucun nom de rôle `cashless_*`** dans une migration. Le KIT, les migrations existantes et les `.sql` générés ne
  sont jamais modifiés.
- Toute fonction redéfinie (`CREATE OR REPLACE`) part de sa **dernière** définition (tableau 1.2) et n'en change que
  les lignes annoncées ; signature, retour, `SECURITY`, `search_path` identiques ; le lot colle le `diff` dans sa note.

### 1.2 Dernières définitions

| Fonction | Dernière définition | Lot |
|---|---|---|
| `open_event_ledger(uuid)` | `M/0105_refund_drops.sql:223-299` | WP01 |
| `open_cash_session(uuid, uuid)` | `M/0036_cash_sessions.sql:221-310` | WP01 |
| `post_transaction(…14 paramètres)` | `M/0104_refund_guards.sql:24-141` | WP02 |
| `closing_new_conditions(uuid, event_status)` | `M/0104_refund_guards.sql:301-340` | WP02 |
| `set_edge_setting` et `edge_platform_setting_key_check` | `M/0064_edge_fixes.sql:27-46` | WP02 |
| `create_payout_batch` | `M/0085_payouts.sql:127-299` | WP03 |

### 1.3 Modèle (WP01)

- `ALTER TABLE ledger ADD COLUMN funds_model text NOT NULL DEFAULT 'LEGACY' CHECK (funds_model IN ('LEGACY','PLATFORM'))`.
  Les grands livres existants restent `LEGACY` ; **aucune** ligne existante d'`account` ou de `posting` n'est modifiée.
- `ALTER TABLE event ADD COLUMN funds_model text NOT NULL DEFAULT 'LEGACY' CHECK (funds_model IN ('LEGACY','PLATFORM'))`
  (E7) ; immuable une fois le grand livre de l'événement ouvert (déclencheur de la migration, `CL001`,
  `Modèle des fonds : immuable après l'ouverture du grand livre`).
- `open_event_ledger`, après 0106 : recopie `event.funds_model` dans le grand livre. En `LEGACY`, corps actuel à
  l'identique. En `PLATFORM` : `issuer_id = plt`, `funds_holder_id = plt` (la plateforme). Le **détenteur du guichet** (`desk`) est le `holder` d'aujourd'hui
  (`event.funds_holder` résolu : organisateur, prestataire ou `funds_holder_party_id`).
  - Titulaires : `A-BANQUE` → plateforme ; `A-TRANSIT` → détenteur du guichet ; comptes `O`, `P`, `T` inchangés.
  - Compte nouveau : `('C-CONVERSION','SUSPENSE','CONVERSION', NULL, 'D', false, false)` (titulaire nul, non chaud,
    négatif interdit ; son solde net est nul à la fin de chaque transaction, donc le contrôle `CL007` passe).
  - `event.issuer` n'est plus lu.
- `open_cash_session` : en `PLATFORM`, `A-CAISSE-<série>` a pour titulaire le détenteur du guichet, lu par la fonction
  `ledger_desk_holder(p_ledger uuid) RETURNS uuid` (nouvelle, WP01 : titulaire de `A-TRANSIT` du grand livre) ; en
  `LEGACY`, `lg.funds_holder_id` comme aujourd'hui.
- `A-PSP-*` : `open_psp_accounts` met déjà `funds_holder_id` (= plateforme en `PLATFORM`) : inchangée.

### 1.4 Garde de conversion (WP02, dans `post_transaction`)

Ajoutée **après** l'insertion des lignes et le contrôle `CL007`, seulement si `lg.funds_model = 'PLATFORM'` :

1. le solde net de `C-CONVERSION` dans la transaction vaut 0 ;
2. pour `p_type IN ('TOPUP','TOPUP_CASH')` : la somme des crédits de comptes `WALLET_PAID` de la transaction est égale
   à la somme des débits de `C-CONVERSION` (aucune UV d'achat sans conversion) ;
3. un type autre que `TOPUP`, `TOPUP_CASH` ou `REVERSAL` ne peut pas toucher `C-CONVERSION`.
4. *(ajouté par WP02, renforcement ; relevé par WP10 le 04/12/2026)* pour `TOPUP` et `TOPUP_CASH`,
   l'argent converti entre par un débit d'un compte `ASSET` de la même transaction (`CL001`, `UV
   sans argent reçu`).

| Cas | SQLSTATE | Message exact |
|---|---|---|
| garde 2, 3 ou 4 | `CL001` | `Conversion en UV : écriture incomplète (%)` (`%` = `UV sans conversion`, `type % interdit sur C-CONVERSION`, `UV sans argent reçu`) |
| garde 1 : `C-CONVERSION` non soldé | `CL007` | existant (contrôle de solde par compte, antérieur à la garde) ; *relevé par WP10 : le plan annonçait `CL001`* |
| dépôt supérieur à la dette | `CL007` | existant (`A-TRANSIT` non négatif) |
| passage vers `SETTLING` avec dette | `CL019` | `Dette du guichet non soldée : % XOF` (montant, devise du grand livre) |
| passage en créance avant le délai | `CL019` | `Passage en créance ouvert le %` (date) |

Aucun SQLSTATE nouveau (OP-N219 sans objet).

### 1.5 Type, action, condition, réglage, anomalie (WP02)

- `journal_transaction_type_check` (KIT:433-439, nom implicite, jamais modifié) : `DROP` puis `ADD … NOT VALID` avec
  les mêmes valeurs **plus** `DESK_DEBT_TO_OPERATOR`. Ajouter ce type à la liste « `source = 'BACKOFFICE'` exigée »
  (contrainte KIT:456) : relever son nom réel par `\d journal_transaction`.
- `DESK_DEBT_TO_OPERATOR` : lignes `L-OPE-PERTES` débit `x`, `A-TRANSIT` crédit `x` ; source `BACKOFFICE` ;
  `created_by` ≠ `approved_by` ; refusé si `funds_model <> 'PLATFORM'` (`CL001`, `Passage en créance : grand livre hors modèle plateforme`) ;
  refusé avant `desk_debt_writeoff_open_at` (`CL019`).
- `approval_request_action_check` (dernière : `M/0104:234-241`) : `DROP` + `ADD … NOT VALID`, mêmes valeurs plus
  `DESK_DEBT_WRITEOFF`. `approval_request_platform_scope` inchangée (la demande vit chez le prestataire).
- `closing_new_conditions` : nouveau bloc `IF p_to = 'SETTLING'` → code `DESK_DEBT_OPEN`, `met` = solde de
  `A-TRANSIT` et de toute `A-CAISSE-*` nul, pour les grands livres `PLATFORM` de l'événement ; `detail` = message 1.4.
  En `LEGACY` : `met = true`.
- Réglage : clé `desk_debt_writeoff_delay_days` admise par `edge_platform_setting_key_check` **et** la regex de
  `set_edge_setting` ; ligne insérée par la migration, valeur 15 (§17.2 : provisoire, jamais présentée comme validée).
- `desk_debt_writeoff_open_at(p_ledger uuid) RETURNS timestamptz` = `event.ends_at` + délai en jours.
- `anomaly_kind_check` (dernière : `M/0104:243-250`) : plus `ISSUANCE_COVERAGE_GAP`.

### 1.6 Vues et versement unique (WP03)

Toutes `WITH (security_invoker = true)`, modèle `M/0102_backoffice_read_views.sql`, grands livres `PLATFORM` seuls.

| Vue | Colonnes |
|---|---|
| `platform_cash_position` | `currency`, `ledger_id`, `event_id`, `operator_id`, `account_code`, `balance` (comptes `ASSET` de titulaire plateforme) |
| `desk_debt` | `ledger_id`, `event_id`, `desk_holder_id`, `in_cash_desks` (somme `A-CAISSE-*`), `in_transit` (`A-TRANSIT`), `deposited` (somme `CASH_DEPOSIT`), `written_off` (somme `DESK_DEBT_TO_OPERATOR`), `outstanding` |
| `issuance_coverage` | `ledger_id`, `currency`, `converted` (débits nets de `C-CONVERSION`, contre-passations comprises), `issued` (crédits nets des `WALLET_PAID` par `TOPUP`, `TOPUP_CASH` et leurs `REVERSAL`), `wallets_paid` (solde actuel des `WALLET_PAID`), `gap` (= `converted − issued`, doit valoir 0) ; `wallets_paid ≤ issued` est vérifié par le test, pas par la vue |
| `operator_payout_justification` | `ledger_id`, `payout_id`, `party_id`, `party_kind`, `account_code`, `amount` (une ligne par droit soldé par le versement du prestataire) |

- `check_issuance_coverage(p_ledger uuid) RETURNS bigint` : lit `issuance_coverage` ; si `gap <> 0`, ouvre une anomalie
  `ISSUANCE_COVERAGE_GAP` (clé idempotente par grand livre et jour) ; retourne `gap`.
- `create_payout_batch` en `PLATFORM` : bénéficiaires admis `OPERATOR`, `PLATFORM` et `LEGAL` (casse
  due au compte légal, `L-LEGAL-CASSE` ; non exprimable côté serveur, `PAYEE_KINDS`) ; `CL001` sinon
  ( `Versement : en modèle plateforme, seul le prestataire ou la plateforme est payé`). Pour
  `OPERATOR`, le montant égale la **somme signée** des droits nets des commerçants, de
  l'organisateur et du prestataire, créance restante comprise (retenue, décision de l'orchestrateur
  du 03/12/2026, P3), et doit être strictement positif (sinon `CL055`) ; `PAYOUT_INITIATED` porte
  **une ligne par compte de droit** (`L-ORG-*`, comptes commerçants, `L-OPE-*`), en débit si le
  droit est positif et en crédit s'il est négatif, et le crédit net sur `L-VERS-ENCOURS`. En
  `LEGACY` : inchangé.

## 2. Serveur (TypeScript)

### 2.1 Moteur et constructeurs (WP05)

- `readLedgerContext` (`API/ledger/db/ledger-queries.ts`) lit aussi `l.funds_model` ; `BuildContext` gagne
  `fundsModel: 'LEGACY' | 'PLATFORM'` (`API/ledger/types.ts`).
- `buildTopup`, `buildTopupCash` : en `PLATFORM`, `argent → C-CONVERSION` puis `C-CONVERSION → wallet P` (référence
  `money('C-CONVERSION')`) ; frais PSP inchangés et **jamais** sur `C-CONVERSION` (qui porte exactement le montant crédité au portefeuille) ; en `LEGACY`, lignes actuelles à l'identique.
- `DESK_DEBT_TO_OPERATOR` : ajouté à `TRANSACTION_TYPES`, `registry.ts`, `closing/index.ts` (constructeur
  `buildDeskDebtToOperator` dans `API/ledger/builders/closing/cash.ts`, payload `{ amount: bigint }`),
  `status-matrix.ts` (`SETTLING` et `RECONCILING`, source `BACKOFFICE`), `statements/account-mappings.service.ts`.

### 2.2 Routes (contrat écrit par WP04, servies par WP06 à WP08)

| operationId | Méthode et chemin | Lot | Rôles |
|---|---|---|---|
| `getDeskDebt` | `GET /ledgers/{ledger_id}/desk-debt` | WP06 | `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` |
| `requestDeskDebtWriteoff` | `POST /ledgers/{ledger_id}/desk-debt-writeoffs/approval-requests` | WP06 | `PLATFORM_ADMIN` |
| `getOperatorPayoutJustification` | `GET /ledgers/{ledger_id}/operator-payout-justification` | WP07 | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` |
| `getPlatformCashPosition` | `GET /platform/cash-position` | WP08 | `PLATFORM_ADMIN` |
| `listIssuanceCoverage` | `GET /platform/issuance-coverage` | WP08 | `PLATFORM_ADMIN` |

- `ApprovalAction` (contrat) gagne `DESK_DEBT_WRITEOFF` ; `Anomaly.kind` gagne `ISSUANCE_COVERAGE_GAP` ; le type de
  transaction du contrat gagne `DESK_DEBT_TO_OPERATOR` ; `Ledger`/`Event` gagnent `funds_model` en lecture.
- **Retrait** : `issuer` de `EventCreate`, `EventUpdate`, `Event` (et de `required`), entrées `admitted_removals` de
  `tools/contract-stability/contract-baseline.json` avec `decision: ADR-313` ; `FundsHolder` : description « détenteur
  du guichet ».
- Action `DESK_DEBT_WRITEOFF` (WP06) : demande chez le prestataire du grand livre (`platform: false`) ; demandeur et
  valideur **tous deux `PLATFORM_ADMIN`** (`guardDecision`), distincts ; `execute` : `DESK_DEBT_TO_OPERATOR` du montant
  `outstanding` de `desk_debt` au moment de l'exécution, source `BACKOFFICE`, clé `desk-debt-writeoff:<demande>`.
- Message de condition `DESK_DEBT_OPEN` en français et en anglais dans `API/events/status/status-messages.ts` (WP06).
- Avant `SETTLING`, `status.service.ts` appelle `check_issuance_coverage` pour chaque grand livre `PLATFORM` de
  l'événement (WP06) : un écart ouvre l'anomalie et refuse le passage (409 `CLOSING_CONDITION_NOT_MET`).
- Export comptable : en `PLATFORM`, les comptes sans titulaire (portefeuilles, `C-CONVERSION`) vont à la plateforme,
  émettrice : comportement actuel de `accounting-export.service.ts:93`, **inchangé**, vérifié par un test de WP08.

### 2.3 Répartition des fichiers communs

| Fichier | Lot unique |
|---|---|
| `API/ledger/types.ts`, `registry.ts`, `status-matrix.ts`, `builders/festival/topup.ts`, `builders/closing/cash.ts`, `builders/closing/index.ts`, `ledger/db/ledger-queries.ts`, `statements/account-mappings.service.ts` | WP05 |
| `API/events/status/status-messages.ts`, `API/events/status/status.service.ts` (appel de `check_issuance_coverage` avant `SETTLING`), `API/cash-sessions/desk-debt*.ts` (nouveaux) | WP06 |
| `API/payouts/**`, `API/ledger/builders/closing/payout.ts` | WP07 |
| `API/events/events.dto.ts`, `API/events/events.service.ts` (pose `funds_model = 'PLATFORM'`), `API/configuration/settings-catalog.ts`, `API/psp-configurations/**`, `API/anomalies/anomalies.dto.ts`, `API/organization/platform/platform-ledger*.ts` (nouveaux) | WP08 |
| `packages/contracts/openapi.yaml`, `packages/contracts/generated/**`, `packages/contracts/dart/**`, `tools/contract-stability/**` | WP04 |
| `tools/demo-data/**` | WP09 |
| `docs/**` hors `docs/passation-J/fiche-implementation.md` (orchestrateur) | WP10 |

## 3. Tests

- pgTAP nouveaux : `tests_platform_ledger.sql` (WP01), `tests_conversion_guard.sql` (WP02),
  `tests_platform_views_payout.sql` (WP03). Bornes exigées (règle 3) : une transaction ne touche qu'un grand livre
  (P4) ; couverture nulle par grand livre (P4) ; passage en créance refusé avant le délai, avec une seule personne, et
  jamais d'UV émise par un dépôt (P3).
- Jest : `apps/api/test/integration/platform-conversion/` (nouveau dossier, WP05 à WP08, un fichier par lot).
