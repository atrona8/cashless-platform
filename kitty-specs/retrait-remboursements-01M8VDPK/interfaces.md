# Interfaces entre lots — Retrait des remboursements de solde (mission B)

Ce fichier fait foi sur les noms, signatures, codes, messages et chemins partagés entre lots. Un lot qui a besoin
d'un nom absent d'ici le signale dans son compte rendu ; il ne l'invente pas. Lignes citées : état du 02/12/2026,
à revérifier par `grep` avant d'écrire.

## 1. Base de données

### 1.1 Migrations (deux fichiers, deux lots)

| Fichier | Lot | Contenu |
|---|---|---|
| `packages/ledger-sql/migrations/0104_refund_guards.sql` | WP01 | gardes sur l'historique, grand livre `LOCKED`, contestation tardive, listes fermées, cycle de l'événement |
| `packages/ledger-sql/migrations/0105_refund_drops.sql` | WP02 | rapprochement sans `refund_request`, suppressions, espèces dues, comptes de casse |

- En-tête : mission B, lot, ADR-302, ADR-307, ADR-309, décisions D2 à D4 du plan.
- **Aucun nom de rôle `cashless_*`** dans une migration. Droits : `post-roles.sql` (WP02 seul).
- Le kit `schema_grand_livre_cashless.sql` et les migrations existantes ne sont **jamais** modifiés (`0001` inclut le
  kit, `migrate.ts` contrôle les empreintes). Tout passe par `CREATE OR REPLACE` ou `DROP` dans 0104/0105.
- Toute fonction redéfinie garde exactement sa signature, son type de retour, `SECURITY`, `search_path` (ajouter
  `pg_temp` s'il manque est un renforcement admis, à signaler) et son corps d'origine **hors** des lignes retirées :
  le relecteur fait un `diff` avec la dernière définition.

### 1.2 Messages et SQLSTATE (aucun code nouveau)

| Cas | SQLSTATE | Message exact |
|---|---|---|
| écriture `WALLET_REFUND` ou `BREAKAGE_REVERSAL` | `CL001` | `Type d'écriture retiré : % (ADR-302)` |
| toute écriture sur un grand livre `LOCKED` | `CL003` | message existant de `post_transaction` (inchangé) |
| `record_chargeback(…, p_late => true)` | `CL003` | `Contestation après verrouillage : non écrite avant la mission H (OP-N222)` |
| transition vers ou depuis `REFUND_WINDOW` | `CL018` | message existant (transition absente de `event_status_transition`) |
| étape de clôture hors `SETTLING` | `CL019` | `Étape % : hors de sa phase (événement en %)` (existant) |
| étape `OPERATOR_FEE_REGULARIZATION` | `CL047` | message existant « étape … invalide » (l'étape n'est plus dans la liste) |

Côté API : `CL024` (`LATE_CLAIM_INVALID`) et `CL057` disparaissent de `sqlstate-map.ts` (WP04) ; `CL001`, `CL003`,
`CL018`, `CL019`, `CL020`, `CL047`, `CL008` gardent leur correspondance actuelle.

### 1.3 `post_transaction` (WP01)

- Dernière définition : `0060_edge_sync_registry.sql` l. 319-455. Signature inchangée (14 paramètres).
- Ajout, **avant** toute lecture de verrou : `IF p_type IN ('WALLET_REFUND','BREAKAGE_REVERSAL') THEN RAISE … CL001`.
- Bloc `LOCKED` (l. 374-378) réduit à : `IF lg.status = 'LOCKED' THEN RAISE … CL003`. Plus de lecture de
  `late_claims_until`, plus d'appel à `check_late_claim` (l. 399-402), qui est supprimée dans 0104 après le
  `CREATE OR REPLACE`.
- Le reste du corps est repris à l'identique (dont `CL004` en `CLOSING`, `CL005`, `CL006`, contrôles de sens).

### 1.4 Listes fermées (WP01)

DROP puis ADD `NOT VALID` (les lignes existantes restent ; toute insertion ou mise à jour est contrôlée) :

| Contrainte (nom actuel à vérifier par `\d`) | Version actuelle | Valeurs retirées |
|---|---|---|
| `approval_request_action_check` | `0038` l. 1291-1297 | `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` (et `LATE_ADJUSTMENT` si présente) |
| `anomaly_kind_check` | `0038` l. 1280-1286 | `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` |
| contrainte de `otp_challenge.purpose` | `0081` l. 106 | `REFUND_HOLDER` |
| contrainte de `jurisdiction_profile.breakage_destination` | kit l. 28 (inline) | `NONE` |

`journal_transaction.type` (kit l. 436-439) **n'est pas touchée** : la garde est dans `post_transaction` (§1.3).

### 1.5 Contestation tardive (WP01)

- `record_chargeback(p_psp_topup uuid, p_dispute_id text, p_amount bigint, p_late boolean DEFAULT false)`, dernière
  définition `0038` l. 1088. Si `coalesce(p_late,false)` : `RAISE … CL003` (message §1.2) **avant** toute écriture.
  La branche qui insère l'anomalie `LATE_CHARGEBACK` disparaît.

### 1.6 Cycle de l'événement (WP01)

- `event_status_transition` (kit l. 2983) : `DELETE` des lignes `('SETTLING','REFUND_WINDOW')` et
  `('REFUND_WINDOW','CLOSED')`, `INSERT ('SETTLING','CLOSED')`. La valeur `REFUND_WINDOW` reste dans l'enum.
- Étapes de clôture, ordre unique (constante `steps` partout) :
  `ARRAY['BREAKAGE','DEPOSIT_FORFEIT','PROMO_EXPIRY','PITCH_FEES','OPERATOR_FEE','PLATFORM_FEE']`.
  - `record_closing_step` (`0084` l. 74-105) : toutes les étapes exigent `ev.status = 'SETTLING'` ; étape précédente
    faite ou sans objet (règle existante).
  - `closing_new_conditions` (`0084` l. 108-157) : `CLOSING_STEPS_DONE` vers `CLOSED` seulement (six étapes) ;
    `REFUND_DEADLINE_REACHED` retirée ; plus de branche `REFUND_WINDOW`.
  - `event_transition_conditions` (`0084` l. 160-244) et `set_event_status` (`0084` l. 247-325) : plus de
    `REFUND_WINDOW` ; listes `keep` de `POSITIONS_SETTLED` (l. 232 et 298) réduites à `LEGAL_BREAKAGE` (plus de
    `WALLET_PAID`/`CUSTOMER_CASH_DUE` liés à `NONE`) ; le passage des grands livres en `CLOSING` se fait à l'entrée en
    `CLOSING` comme aujourd'hui (vérifier la branche l. 310-312 qui citait `REFUND_WINDOW`).
  - La valeur `OPERATOR_FEE_REGULARIZATION` reste dans la contrainte de `closing_step.step` (historique).
- `lock_settled_ledger(p_ledger uuid)` (kit l. 3037-3060) : ne pose plus `late_claims_until` (colonne gardée, nulle).

### 1.7 Suppressions et réécritures (WP02, `0105`)

Ordre imposé :
1. `CREATE OR REPLACE` de `import_statement_lines(jsonb, jsonb)` (`0083` l. 201) et
   `match_statement_line(bigint, uuid, uuid, uuid)` (`0083` l. 351) sans aucune référence à `refund_request`
   (l. 282, 307, 323, 365, 376) : la décision « 14 » de rapprochement d'une demande de remboursement disparaît ; le
   reste est repris à l'identique.
2. `DROP FUNCTION` : `refund_request_operator(uuid)`, `promote_due_refund_requests()`, puis `DROP TABLE
   refund_request` (emporte déclencheurs, index, RLS), puis `DROP FUNCTION refund_request_scope_guard()`,
   `refund_request_transition_guard()`, `refund_request_insert_guard()`.
3. `DROP FUNCTION refund_cash_due_for_session(uuid, uuid, text, uuid, uuid, uuid)`, `refund_cash_due(uuid, uuid,
   text, uuid, uuid, uuid)`, `open_cash_due_anomaly(uuid, uuid, bigint, uuid)` ; `DROP TRIGGER` puis
   `DROP FUNCTION anomaly_cash_due_guard()` ; `DROP INDEX journal_transaction_partial_refund_idx`.
4. `CREATE OR REPLACE` : `open_event_ledger(uuid)` (`0008` l. 15, sans la ligne `L-ESP-A-RENDRE` l. 68) ;
   `replace_media(uuid, uuid)` (`0082` l. 12-67, sans l'UPDATE d'anomalie l. 47-48) ; `merchant_account_hot()`
   (kit l. 404-411, sans la ligne qui force `allow_negative` des comptes de casse) ; la fonction de restitution du kit
   (l. ~1360-1380) dont le message cite `refund_cash_due` → message sans ce nom, contrôle `CL020` identique.
5. `edge_counter_op` (`0070`) **n'est pas modifiée** (OP-N223).

Colonnes gardées, plus lues ni écrites par le serveur : `ledger.late_claims_until`, `event.refund_deadline`,
`event.refund_new_number_max`, `event.refund_new_number_hold_hours`, `event.cash_partial_refund_enabled`,
`jurisdiction_profile.min_refund_window_days`, `jurisdiction_profile.late_claim_years`, `psp_chargeback.late`.
Le déclencheur `event_jurisdiction_bounds` (`0007` l. 233-251) reste ; il ne doit pas refuser un `refund_deadline`
nul (vérifier ; sinon WP01 le signale).

### 1.8 Tests pgTAP

- Nouveaux : `packages/ledger-sql/tests/tests_refund_removal.sql` (WP01 : refus de §1.3 à §1.6) et
  `packages/ledger-sql/tests/tests_refund_drops.sql` (WP02 : §1.7 et inventaire NFR-002).
- Inventaire NFR-002 (WP02) : aucune fonction exécutable par un rôle `cashless_*` (`has_function_privilege`) ne
  s'appelle `refund_cash_due%`, `refund_request_%`, `promote_due_refund_requests`, `check_late_claim` ; aucune ne
  contient `'WALLET_REFUND'` ni `'BREAKAGE_REVERSAL'` dans `prosrc` hors `post_transaction` (qui les refuse) ; la
  table `refund_request` n'existe pas ; aucune ligne de `event_status_transition` ne cite `REFUND_WINDOW`.

## 2. Serveur : matrice et types (WP05), clôture et casse (WP06)

Ordre des lots serveur : WP04 → WP05 → WP06 → WP07 (chaîne). Le contrat (WP09) vient **après** : le serveur cesse
d'utiliser ce qui est retiré, puis le contrat le retire et les types régénérés compilent.

**WP06** :
- `apps/api/src/closing/closing-steps.dto.ts` : `ClosingStep = 'BREAKAGE' | 'DEPOSIT_FORFEIT' | 'PROMO_EXPIRY' |
  'PITCH_FEES' | 'OPERATOR_FEE' | 'PLATFORM_FEE'` dans cet ordre (= §1.6) ; `ClosingPhase` et `phaseOf` supprimés.
- `closing-steps.service.ts` : `assertAllowed` exige `SETTLING` et l'étape précédente ; plus de lecture de
  `refund_deadline` ni de `operator_fee_basis` ; calculateur `operator-fee-regularization.ts` supprimé.
- `calculators/breakage.ts` gardé (étape `BREAKAGE`) : soldes `WALLET_PAID` seulement ; `walletBalances()` reste
  exportée (utilisée par `promo-expiry.ts`). Destination `NONE` : n'existe plus (refusée en base, §1.4).
**WP05** :
- `ledger/status-matrix.ts` : `EVENT_STATUSES` sans `REFUND_WINDOW` ; types sans `WALLET_REFUND`,
  `BREAKAGE_REVERSAL` ; `BREAKAGE` admis en `SETTLING` (clé `closing:<événement>:breakage…` existante) **et** en
  `LIVE`, `CLOSING`, `RECONCILING` pour la seule clé `breakage:<wallet_id>:<assignment_seq>` du guichet ;
  `CLOSED_LOCKED` vide ; branche `REVERSAL` d'un `WALLET_REFUND` supprimée.
- `ledger/types.ts` : `WALLET_REFUND`, `BREAKAGE_REVERSAL`, `cashDue()`, `refundFee` retirés ; `BREAKAGE`,
  `legalBreakage()` gardés.

## 3. Guichet de retour (WP05)

`POST /media/{media_id}/release` (`releaseMedia`), une transaction, ordre imposé :

| Ordre | Écriture | Clé d'idempotence | Condition |
|---|---|---|---|
| 1 | `DEPOSIT_REFUNDED` | clé existante | caution détenue et remboursable (`refund_deposit_by`) |
| 2 | `PROMO_EXPIRY` | `promo-expiry:<wallet_id>:<assignment_seq>` | crédits offerts > 0 |
| 3 | `BREAKAGE` | `breakage:<wallet_id>:<assignment_seq>` | solde payé > 0 |
| 4 | `release_media` | — | solde nul et caution non détenue, sinon `CL020` |

- `<assignment_seq>` : numéro du rattachement ouvert du bracelet (même source que la clé `promo-expiry` existante ;
  si elle n'existe pas encore, prendre l'identifiant du rattachement et le signaler).
- `settle_balance` disparaît de la requête et du code ; `balance_refund_transaction_id` de la réponse. **Aucun champ
  ajouté** au contrat. Le jeton d'approbation sur place (`cash_refund_single_max`) ne porte plus que sur la caution.
- Casse au guichet : partage par le même calcul que l'étape de clôture (`breakageOrganizerBps`, destination) ;
  réutiliser `buildBreakage` (`ledger/builders/closing/backoffice.ts`) en lui passant la clé du guichet.

## 4. Recharge au guichet (WP05)

- `ledger-engine.service.ts` : suppression de `OFFLINE_SPLIT_SOURCES`, de la marge, du calcul `over`, de l'appel
  `open_cash_due_anomaly`, du cas `refund_cash_due` et de l'`enrich` `BREAKAGE` sur `CUSTOMER_CASH_DUE`.
- `builders/festival/topup.ts` : `buildTopupCash` écrit caisse et `L-WAL-P` pour tout le montant ; la base refuse
  au-delà du plafond (`CL008` → `422 WALLET_LIMIT_EXCEEDED`). Pile au plafond : accepté.
- `readTopupHeadroom` (`ledger/db/ledger-queries.ts`) gardé (recharge PSP) ; `refundCashDue()` supprimé.

## 5. Outil de stabilité (WP08) et contrat (WP09)

- Retraits : liste complète dans `contracts/api-changes.md` (fait foi).
- Forme d'une entrée de retrait dans `tools/contract-stability/contract-baseline.json`, tableau nouveau
  `admitted_removals` :
  ```json
  {"pointer": "/paths/~1refund-requests", "kind": "removal", "sha256": "<sha256 du JSON canonique du sous-arbre de la référence>", "decision": "ADR-307"}
  ```
  Pour une valeur d'`enum` : `{"pointer": "/components/schemas/TransactionType/enum", "kind": "enum-removal",
  "value": "WALLET_REFUND", "decision": "ADR-307"}` (comparaison par valeur, sans indice).
- `check.mjs` admet un retrait seulement si l'entrée existe, que l'empreinte correspond au sous-arbre de la
  référence et que `decision` vaut un ADR présent dans `docs/DECISIONS_ADR.md` ; tout autre retrait reste refusé
  (code 2). Une entrée `admitted_additions` dont le pointeur n'existe plus est retirée par WP09.
- Deux cas dérivés (complément du 02/12/2026) :
  - nom retiré d'un tableau `required` (`Wallet.required` perd `refund`) : admis si la propriété
    `…/properties/<nom>` du même schéma a sa propre entrée `removal` ; sinon refusé ;
  - élément d'un tableau d'objets (tag « Remboursements » de `/tags`) : même forme `enum-removal`,
    `value` étant l'objet JSON, comparé par sa forme canonique.
  Toute autre forme reste refusée.
- Options de `check.mjs` pour WP09 et les tests : `--list-removals` (calcule les empreintes des retraits
  constatés, sans rien admettre) et `--adr-file <chemin>` (fichier d'ADR des essais).
- Commit de WP09 qui touche la référence : ligne « Décision du porteur : 01/12/2026 (ADR-307) ».

## 6. Serveur : retraits (WP04) et aides de test déplacées

Fichiers supprimés par WP04 : `src/refunds/**`, `src/late-claims/**`, `src/chargebacks/late-chargeback-action.ts`,
`src/processes/maintenance-refund-promotion.ts`, et les tests de ces domaines (liste dans le prompt de WP04). Les
fichiers `src/media/lifecycle/{cash-due.*,partial-refund*}` sont supprimés par WP05 (guichet).

Aides de test déplacées **avant** suppression, sous `apps/api/test/support/` (noms exportés inchangés) :

| Aide | Nouveau fichier |
|---|---|
| `RecordingSender`, `wrongCode` | `test/support/otp-fixtures.ts` |
| `call` | `test/support/http-call.ts` |
| `fundedCustomer` | `test/support/customer-fixtures.ts` |
| `LateWorld` (réduit au monde verrouillé) | `test/support/locked-ledger-fixtures.ts` |

`createRefundWorld`, `expectRefundInvariants` : supprimés ; les tests qui les importent (`limits-9b.spec.ts`,
`concurrency.spec.ts` d'`invariants-cloture`) sont réduits ou supprimés par WP04.

Codes de problème retirés (WP09 au contrat, WP04 dans `messages.{fr,en}.json`) : `REFUND_NOT_ALLOWED`,
`REFUND_WINDOW_CLOSED`, `REFUND_ALREADY_OPEN`, `LATE_CLAIM_INVALID`.

## 7. Scénario de référence (WP03)

- `scenario_reference.json` : tx 41 (`refund:RF-0001`) et 42 (`refund:RF-0002`) et le paramètre « Frais de
  remboursement du solde » retirés ; soldes attendus `expected.after_closing.balances` recalculés (les soldes de
  W02/W03 passent en casse à la tx 43) ; renumérotation continue des transactions.
- `gen_golden.py` : statuts `… SETTLING → CLOSED` ; étapes dans l'ordre §1.6 ; plus d'`UPDATE event SET
  refund_deadline`. `gen_tests.py` : blocs `WALLET_REFUND`, `REFUND_WINDOW`, `BREAKAGE_REVERSAL`, tardifs,
  `refund_cash_due`, `L-ESP-A-RENDRE` remplacés par les refus de §1.2 ; décompte `pg_proc` 5 → 4.
- Régénération par les générateurs, puis `bash packages/ledger-sql/scripts/check-generated.sh`. Jamais d'édition des
  `.sql` générés.

## 8. Répartition des fichiers communs

| Fichier | Lot | Remarque |
|---|---|---|
| `apps/api/src/audit/audit.service.ts` | WP05 | retire **tous** les types d'audit des domaines retirés (une valeur d'union inutilisée ne casse pas la compilation de WP04) |
| `apps/api/src/errors/sqlstate-map.ts`, `http/messages.{fr,en}.json`, `debit-authority/debit-paths.ts`, `anomalies/anomalies.dto.ts` | WP04 | |
| `apps/api/src/customer-app/me.service.ts`, `statements/*` | WP04 | libellés en `Partial<Record>` : retrait sans attendre WP05 |
| `packages/ledger-sql/post-roles.sql` | WP02 | WP01 ne change aucun droit |
