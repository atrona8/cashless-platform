# Implementation Plan: Retrait des remboursements de solde (mission B de la refonte SPEC 2.0)

**Branch**: `feat/retrait-remboursements` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/retrait-remboursements-01M8VDPK/spec.md`

## Summary

Retirer tout chemin par lequel de l'argent sort du solde d'un portefeuille vers un festivalier (SPEC 2.0 §2, §6.5
règle 3, §7.9, §12.1, §14.4 ; ADR-302, ADR-307 point 5) : demandes de remboursement (9a), réclamations tardives et
annulation de casse (9b), contestation carte tardive, espèces à rendre, rendu partiel en espèces (9c), remboursement du
solde à la restitution. La casse devient définitive : écrite en tête du règlement, jamais annulée, sans négatif ; au
guichet de retour, le solde restant passe en casse avant la restitution. L'événement va de `SETTLING` à `CLOSED` sans
`REFUND_WINDOW`. En base, les objets qui portent de l'historique (valeurs de listes, colonnes, statut d'enum) restent,
toute nouvelle écriture étant refusée ; fonctions, routes, `refund_request` et la création du compte des espèces dues
sont supprimées. Contrat, outil de stabilité, scénario de référence et `SPECIFICATION.md` sont alignés dans la même PR.

### Décisions du porteur (02/12/2026)

| # | Décision | Decision Moment |
|---|---|---|
| D1 | Résumé d'intention confirmé ; passage `RETIRED` des bracelets à la mission D ; mode accéléré. | `01M8VDS3PPY7EZD4NA2CZS5ZPP` (specify) |
| D2 | **Stratégie en base B** : objets historiques gardés avec une garde qui refuse toute nouvelle écriture ; suppression des fonctions, des routes, de `refund_request` et du compte des espèces dues. Une valeur d'enum PostgreSQL (`REFUND_WINDOW`) ne peut de toute façon pas être retirée. | `01M8VFEGX9W6R2Q5YEBW4XHGJV` |
| D3 | **Contestation carte tardive (`LATE_CHARGEBACK`) et régularisation tardive (`postLateAdjustment`) retirées maintenant** (option A). Écart de sécurité soumis et accepté (règle du 13/10/2026) : jusqu'à la mission H, une contestation reçue après le verrouillage d'un grand livre d'événement ne s'écrit nulle part. Point ouvert OP-N222, ADR-309, test de borne. | `01M8VFPQQV72ZKVJX010VZH3QY` |
| D4 | **Restitution selon la SPEC 2.0 §7.9** : au guichet de retour, caution rendue, crédits offerts expirés, solde payé passé en casse après confirmation, puis restitution à solde nul (`CL020` gardé). FR-003 et US2 amendés. Motif du porteur : « le montant d'un bracelet non utilisé à la fin reste chez nous » (directeur). | `01M8VGHAPJ29KN0ND5YT6RFCWA` |

### Amendements de la spec (faits au plan)

- **FR-002, FR-011** : « disparaissent » se lit, en base, « refusés à toute nouvelle écriture » (D2) ; ils
  disparaissent du contrat et du serveur. Le test d'inventaire (NFR-002) le prouve.
- **FR-003, US2** : la restitution rend la caution et passe le solde payé en casse ; le portefeuille est à zéro (D4).
- **FR-012** : la demande disparaît ; une contestation sur grand livre verrouillé est refusée (`CL003`) et reste dans
  le webhook brut (D3).

## Technical Context

**Language/Version**: TypeScript 5.x sur Node.js 22 (API NestJS) ; PostgreSQL 17 (migrations SQL, pgTAP) ; Python 3 (générateurs `gen_tests.py`, `gen_golden.py`)
**Primary Dependencies**: existantes seulement (NestJS, `pg`, pgTAP, openapi-typescript, swagger_parser) ; aucune dépendance ajoutée ni retirée
**Storage**: PostgreSQL 17 : une migration `0104_refund_removal.sql` (premier numéro libre ; le kit `schema_grand_livre_cashless.sql` n'est pas modifié, car `0001` l'inclut et son empreinte est contrôlée par `migrate.ts`)
**Testing**: pgTAP (`packages/ledger-sql/tests`), fichiers générés (`npm run` des générateurs puis `scripts/check-generated.sh`), Jest de l'API (`apps/api/test`), garde de stabilité du contrat (`npm run check:stability`), génération des types (`npm run check -w @cashless/contracts`)
**Target Platform**: serveurs Linux (processus de l'API et de maintenance)
**Project Type**: monorepo (API, contrat, base, outils)
**Performance Goals**: sans objet (retraits) ; la suite de tests raccourcit
**Constraints**: sans reprise de données (C-001) ; `.sql` générés intouchés (C-002) ; aucun SQLSTATE nouveau (les refus réutilisent `CL001`, `CL003`, `CL008`, `CL018`, `CL020`) donc C-003 sans objet ; caution, `RETIRED`, moyen « Autre », `CASH_DEPOSIT`, `deposit_cash_return_single_max` hors périmètre (C-004) ; retraits du contrat seulement, sauf l'outil de stabilité (C-005)
**Scale/Scope**: 1 migration ; ~13 opérations, 11 schémas et ~25 champs ou valeurs retirés du contrat ; 2 modules Nest et ~10 fichiers supprimés côté serveur ; ~40 fichiers de tests supprimés ou adaptés ; 3 générateurs ou données de référence ; 5 documents normatifs

### Supply chain (DIRECTIVE_051)

Aucune dépendance ajoutée, retirée ni mise à jour : contrôle sans objet. Aucune passe adversariale requise.

## Charter Check

Charter absent (`.kittify/charter/charter.yaml`) : section sautée. Règles de `CLAUDE.md` appliquées :
- règle 1 : écart D3 soumis avant d'être codé et accepté ; aucun autre écart n'affaiblit la sécurité (les gardes D2
  la renforcent : refus en base en plus du retrait des routes) ;
- règle 2 : aucun faux introduit ;
- règle 3 : D3 consigné par OP-N222, ADR-309, test de borne (`LOCKED` refuse tout type, toute source), report dans
  `PROMPTS-A-ENVOYER.md` (mission H) et `PRD.md` ;
- règle 4 : fichiers à faire relire listés en fin de plan ;
- sources normatives : contradiction spec B / SPEC 2.0 §7.9 signalée et tranchée par le porteur (D4).

## Project Structure

### Documentation (this mission)

```
kitty-specs/retrait-remboursements-01M8VDPK/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database-changes.md
│   └── api-changes.md
└── tasks.md            (par /spec-kitty.tasks)
```

### Source Code (repository root)

```
packages/ledger-sql/
├── migrations/0104_refund_removal.sql          (nouvelle : gardes, DROP, CREATE OR REPLACE)
├── post-roles.sql                              (GRANT/REVOKE des objets supprimés retirés)
├── scenario_reference.json, gen_golden.py      (tx 41-42 retirées, SETTLING → CLOSED)
├── gen_tests.py                                (blocs WALLET_REFUND, REFUND_WINDOW, LOCKED, refund_cash_due)
├── tests_grand_livre_cashless.sql, scenario_reference_test.sql   (régénérés, jamais à la main)
└── tests/                                      (tests des domaines retirés supprimés ; tests_refund_removal.sql nouveau)
apps/api/src/
├── refunds/, late-claims/                      (supprimés)
├── media/lifecycle/                            (cash-due, partial-refund supprimés ; release : casse au guichet)
├── chargebacks/                                (action tardive supprimée ; LOCKED refusé)
├── closing/                                    (casse en tête du règlement ; plus de REFUND_WINDOW ni de régularisation)
├── ledger/                                     (types, status-matrix, builders, moteur : plus de découpage)
├── customer-app/, customer-auth/, statements/, configuration/, events/, errors/, http/, audit/, debit-authority/
└── processes/maintenance-refund-promotion.ts   (supprimé)
apps/api/test/                                  (suppressions, helpers déplacés vers test/support, matrices)
packages/contracts/openapi.yaml, generated/, dart/       (retraits, régénération)
tools/contract-stability/check.mjs, check.test.mjs       (retrait admis, épinglé)
tools/contract-stability/contract-baseline.json, x-roles/roles.json
tools/export/files/REPONSE-ENDPOINTS-FESTIVALIER.md      (section P4 retirée)
docs/SPECIFICATION.md, docs/POINTS_OUVERTS.md, docs/DECISIONS_ADR.md, docs/passation-B/note-equipes.md (nouveau)
PROMPTS-A-ENVOYER.md, PRD.md
```

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| Garde plutôt que suppression des valeurs historiques (D2) | Une valeur d'enum ne se retire pas ; les lignes déjà écrites référencent les types et le compte | Suppression réelle avec remise à zéro des bases (option A de D2, refusée) |
| Nouvelle forme « retrait admis » dans l'outil de stabilité | `check.mjs` refuse tout retrait (code 2) ; ADR-307 autorise les retraits de §5.1 | Désactiver la garde le temps de la mission (rejeté : perd la protection des autres chemins) |

## Implementation Concern Map

### IC-01 — Base : gardes sur l'historique et suppressions (`0104`)

- `post_transaction` (CREATE OR REPLACE depuis `M0060:319-455`) : refuse `WALLET_REFUND` et `BREAKAGE_REVERSAL` en
  toute source et tout statut (`CL001`) ; un grand livre `LOCKED` refuse tout (`CL003`), sans exception tardive ni
  lecture de `late_claims_until` ; plus d'appel à `check_late_claim`, qui est supprimée.
- Listes fermées remplacées par des contraintes `NOT VALID` (historique gardé, nouvelles lignes contrôlées) :
  `approval_request.action` sans `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` (et `LATE_ADJUSTMENT` si présente) ;
  `anomaly.kind` sans `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` ; `otp_challenge.purpose` sans `REFUND_HOLDER` ;
  `jurisdiction_profile.breakage_destination` sans `NONE` (ADR-302 point 2).
- `record_chargeback` : `p_late = true` refusé (`CL003`), plus d'anomalie `LATE_CHARGEBACK` (D3).
- Suppressions : table `refund_request` (triggers, index, RLS) et ses fonctions (`refund_request_operator`,
  `promote_due_refund_requests`, trois gardes) ; `refund_cash_due`, `refund_cash_due_for_session`,
  `open_cash_due_anomaly`, `anomaly_cash_due_guard` (trigger compris) ; index `journal_transaction_partial_refund_idx`.
  `import_statement_lines` et `match_statement_line` réécrites sans `refund_request` **avant** le DROP (références
  plpgsql non suivies par `pg_depend`).
- `open_event_ledger` ne crée plus `L-ESP-A-RENDRE` ; les comptes déjà créés restent (FK de `posting`).
  `replace_media` sans le report d'anomalie d'espèces dues ; `merchant_account_hot` ne force plus `allow_negative` sur
  les comptes de casse (FR-008 ; comptes existants inchangés, C-001).
- Cycle : lignes `event_status_transition` `SETTLING → REFUND_WINDOW` et `REFUND_WINDOW → CLOSED` retirées,
  `SETTLING → CLOSED` ajoutée ; `event_transition_conditions` et `set_event_status` sans `REFUND_DEADLINE_REACHED`, sans
  tolérance `CUSTOMER_CASH_DUE`, étapes de clôture redéfinies (IC-03) ; `record_closing_step` accepte toutes les
  étapes en `SETTLING`, `BREAKAGE` d'abord ; `lock_settled_ledger` ne pose plus `late_claims_until`.
- `post-roles.sql` : lignes des objets supprimés retirées (sinon le rejeu échoue). Tests pgTAP des domaines retirés
  supprimés ou réduits ; `tests_refund_removal.sql` prouve chaque refus et l'inventaire (NFR-002).
- FR-001, FR-002, FR-006, FR-007, FR-008, FR-010, FR-011, FR-012, NFR-002, NFR-003, C-001.

### IC-02 — Serveur : modules et routes retirés

- Suppression de `src/refunds/`, `src/late-claims/`, `chargebacks/late-chargeback-action.ts`,
  `media/lifecycle/cash-due.*`, `partial-refund*`, `processes/maintenance-refund-promotion.ts` et de leurs
  enregistrements (`app.module.ts`, `chargebacks.module.ts`, `return.module.ts`, `maintenance.module.ts`).
- `chargeback.service.ts` : branche `late` retirée ; contestation sur grand livre `LOCKED` refusée, webhook brut gardé
  et marqué en échec, journal d'erreur (D3).
- Nettoyage : `customer-app/me.service.ts` (bloc `refund`), `customer-auth` (usage `REFUND_HOLDER`, `HolderLink`),
  `statements`, `audit.service.ts`, `debit-paths.ts`, `sqlstate-map.ts` (`CL024`, `CL057`), messages fr/en,
  `anomalies.dto.ts`, réglages (`refund_policy`, `refund_deadline`, `refund_new_number_*`, `cash_partial_refund_*`,
  `min_refund_window_days`, `late_claim_years`), `events` (`refund_deadline`).
- `cash_refund_single_max` **gardé** (seuil de la caution rendue en espèces ; renommage par la mission D).
- FR-001, FR-004, FR-006, FR-010, FR-012, NFR-002.

### IC-03 — Serveur : casse définitive et cycle de clôture

- Étapes : `BREAKAGE`, `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`, `PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE`, toutes en
  `SETTLING`, dans cet ordre ; `OPERATOR_FEE_REGULARIZATION` retirée (n'a d'objet qu'avec des remboursements) ;
  `refund_deadline` n'est plus lu ; `phaseOf` disparaît.
- `status-matrix.ts` : plus de `REFUND_WINDOW`, `WALLET_REFUND`, `BREAKAGE_REVERSAL` ; `BREAKAGE` admis en `SETTLING`
  (règlement) et en `LIVE`, `CLOSING`, `RECONCILING` pour la seule clé `breakage:<portefeuille>:<n°>` du guichet ;
  `CLOSED_LOCKED` vide.
- Casse sur un portefeuille à zéro : aucune écriture ; une seule écriture par portefeuille (clé idempotente).
- La destination `NONE` n'existe plus ; `remaining-balances` garde le compte légal et perd `cash_due`.
- FR-005, FR-007, FR-008, SC-003.

### IC-04 — Serveur : guichet de retour et recharge au plafond

- `releaseMedia` : `settle_balance` retiré ; ordre en une transaction : caution rendue (`refund_deposit_by`), crédits
  offerts expirés (`PROMO_EXPIRY`), solde payé en casse (`BREAKAGE`, clé `breakage:<portefeuille>:<n°>`),
  restitution (`release_media`, solde nul exigé, `CL020`). La confirmation du festivalier est un geste du terminal,
  qui affiche les UV perdues avant l'appel : l'appel vaut confirmation. Réponse : `balance_refund_transaction_id`
  retiré ; **aucun champ ajouté au contrat** (C-005) : la casse se lit dans les mouvements du portefeuille.
- Recharge au guichet : plus de découpage ; le moteur supprime `OFFLINE_SPLIT_SOURCES`, la marge et l'ouverture
  d'anomalie ; `buildTopupCash` crédite tout le montant et la base refuse au-delà du plafond (`CL008` →
  `422 WALLET_LIMIT_EXCEEDED`, déjà au contrat). Pile au plafond : accepté.
- Passerelle (V2, inerte depuis la mission A) : `edge_counter_op` garde son découpage, qui échoue faute de compte des
  espèces dues ; consigné pour la V2 (OP-N223).
- FR-003, FR-009, FR-010, SC-002, SC-004.

### IC-05 — Contrat et outil de stabilité

- `check.mjs` : nouvelle forme d'entrée `{pointer, kind: "removal", sha256, decision: "ADR-307"}` ; un retrait n'est
  admis que si le pointeur, l'empreinte du sous-arbre d'avant et la décision correspondent ; retraits au milieu d'une
  liste (`enum`) comparés par valeur, pas par indice. Tests dans `check.test.mjs`.
- `openapi.yaml` : opérations, schémas, paramètre, tag, champs, valeurs et textes listés dans
  `contracts/api-changes.md` ; `roles.json` et `contract-baseline.json` (entrées devenues sans objet retirées, retraits
  épinglés) ; `generate.mjs` sans le cas `LATE_CLAIM_INVALID` ; types TS et Dart régénérés.
- Message de commit de la référence : « Décision du porteur : 01/12/2026 (ADR-307) ».
- FR-013, SC-001.

### IC-06 — Scénario de référence et fichiers générés

- `scenario_reference.json` : tx 41 et 42 (`WALLET_REFUND`) et le paramètre « Frais de remboursement du solde »
  retirés ; soldes attendus recalculés ; `gen_golden.py` : `SETTLING → CLOSED`, casse en tête, plus de
  `refund_deadline` ; `gen_tests.py` : blocs remboursement, fenêtre, tardif et espèces dues remplacés par les refus ;
  décompte `pg_proc` (5 → 4). Régénération, puis contrôle `check-generated.sh`.
- Test de la passerelle `reference-scenarios.spec.ts` : branche `WALLET_REFUND` retirée.
- NFR-003, C-002.

### IC-07 — Tests transverses et batterie finale

- Helpers des dossiers supprimés déplacés vers `apps/api/test/support/` avant suppression (`RecordingSender`,
  `wrongCode`, `call`, `fundedCustomer`, `LateWorld` réduit) ; matrices à jour : `x-roles-cases`,
  `mission-9b-operations.ts`, `contract-additions-9b.spec.ts`, `isolation-9b.spec.ts`, `action-registry.spec.ts`,
  `sqlstate-map.spec.ts`, `debit-paths-refused.spec.ts`, `status-matrix.spec.ts`, `device-auth-matrix`,
  `media-isolation`, `topup-isolation`, `media-port-swap`, tests d'approbation sur place (`refundCashDue` → `releaseMedia`).
- Test d'inventaire NFR-002 : aucune route du contrat servi et aucune fonction exécutable par un rôle `cashless_*`
  n'écrit `WALLET_REFUND` ou ne débite un portefeuille vers une caisse ou un PSP hors caution.
- Mode accéléré : une batterie complète en fin de mission (pgTAP, générés, Jest, stabilité, génération).
- NFR-001, NFR-002, C-006, SC-005.

### IC-08 — Documents normatifs, note aux équipes, consignation

- `SPECIFICATION.md` : report des passages 2.0 (§2 « pas de remboursement », §6.5 règle 3, §7.9 guichet de retour,
  §12.1 cycle et casse définitive, §12.2 listes, §14.4 lignes de B) ; retrait des passages 9a, 9b tardif, 9c.
- `docs/passation-B/note-equipes.md` : chaque opération retirée, son remplacement ou « aucun » (US6) ;
  `REPONSE-ENDPOINTS-FESTIVALIER.md` sans la section P4.
- `POINTS_OUVERTS.md` : OP-N222 (D3), OP-N223 (découpage de la passerelle V2), OP-N155 levé, OP de la 9c (OP-N173 à
  OP-N184) et de la 9a/9b sur les remboursements reclassés « sans objet » ; `DECISIONS_ADR.md` : ADR-309 ;
  `PROMPTS-A-ENVOYER.md` (mission H hérite de D3) et `PRD.md`.
- FR-014, US6.

## Lifecycle et invariants

```mermaid
stateDiagram-v2
  DRAFT --> LIVE
  LIVE --> CLOSING
  CLOSING --> RECONCILING
  RECONCILING --> SETTLING
  SETTLING --> CLOSED: casse en tête, cautions, crédits offerts, frais, versements, positions soldées
  CLOSED --> [*]
  note right of SETTLING: REFUND_WINDOW reste dans l'enum, sans transition
```

- Aucune écriture ne sort de l'argent du solde d'un portefeuille vers un festivalier ; seule `DEPOSIT_REFUNDED`
  (caution) sort de l'argent vers lui.
- Casse : une écriture par portefeuille non vide, jamais annulée ; comptes de casse créés sans négatif.
- Grand livre `LOCKED` : aucune écriture, quelle que soit la source.
- Restitution : solde nul et caution non détenue (inchangé, `CL020`).

## Fichiers à faire relire par une personne

`packages/ledger-sql/migrations/0104_refund_removal.sql` (gardes de `post_transaction`, contraintes `NOT VALID`,
DROP, réécriture de `import_statement_lines` et `match_statement_line`), les retraits de `post-roles.sql`,
`tools/contract-stability/check.mjs` (forme « retrait admis »), `apps/api/src/media/lifecycle/release.service.ts`
(ordre du guichet de retour).
