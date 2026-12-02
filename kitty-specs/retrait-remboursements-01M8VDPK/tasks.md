# Work Packages: Retrait des remboursements de solde (mission B de la refonte SPEC 2.0)

**Inputs**: `kitty-specs/retrait-remboursements-01M8VDPK/` — spec.md, plan.md, research.md, data-model.md,
contracts/database-changes.md, contracts/api-changes.md, quickstart.md, **interfaces.md (fait foi entre lots)**.
**Branche** : planification et fusion sur `feat/retrait-remboursements`.
**Fiche commune** : `docs/passation-B/fiche-implementation.md` (règles, base de test, commandes, relecture).

**Tests** : mode accéléré (décision du porteur du 02/12/2026) : chaque lot lance seulement ses tests ciblés ; une
batterie complète unique, par l'orchestrateur, avant la PR. Les tests des domaines retirés partent avec leur code
(C-006) ; chaque refus nouveau entre par un test qui échoue avant le code.

**Ordre** : base (WP01 → WP02 → WP03) en parallèle de l'outil de stabilité (WP08) ; serveur en chaîne
(WP04 → WP05 → WP06 → WP07), après WP02 ; contrat (WP09) après le serveur et WP08 ; documents (WP10) en dernier.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | `0104` : en-tête, garde des types retirés dans `post_transaction` | WP01 | |
| T002 | `0104` : grand livre `LOCKED` refuse tout ; `check_late_claim` supprimée ; `lock_settled_ledger` sans `late_claims_until` | WP01 | |
| T003 | `0104` : `record_chargeback` refuse `p_late` | WP01 | |
| T004 | `0104` : listes fermées en `NOT VALID` | WP01 | |
| T005 | `0104` : cycle `SETTLING → CLOSED`, étapes de clôture, conditions | WP01 | |
| T006 | pgTAP : `tests_refund_removal.sql` et suites existantes alignées | WP01 | |
| T007 | `0105` : rapprochement des relevés sans `refund_request` | WP02 | |
| T008 | `0105` : suppression de `refund_request` et de ses fonctions | WP02 | |
| T009 | `0105` : suppression des espèces dues (fonctions, déclencheur, index) | WP02 | |
| T010 | `0105` : `open_event_ledger`, `replace_media`, `merchant_account_hot`, message de restitution | WP02 | |
| T011 | `post-roles.sql` : droits des objets supprimés retirés | WP02 | |
| T012 | pgTAP : suites des domaines retirés supprimées ou réduites, suites de droits alignées | WP02 | |
| T013 | pgTAP : `tests_refund_drops.sql` et inventaire NFR-002 | WP02 | |
| T014 | `scenario_reference.json` sans remboursements, soldes recalculés | WP03 | |
| T015 | `gen_golden.py` : cycle et étapes | WP03 | |
| T016 | `gen_tests.py` : blocs retirés remplacés par les refus | WP03 | |
| T017 | Régénération, contrôle des générés, test de la passerelle | WP03 | |
| T018 | Aides de test déplacées vers `test/support/` | WP04 | |
| T019 | Modules `refunds`, `late-claims`, promotion de maintenance supprimés | WP04 | |
| T020 | Contestations : action tardive supprimée, grand livre verrouillé refusé | WP04 | |
| T021 | App festivalier et OTP sans remboursement | WP04 | |
| T022 | Registres communs : relevés, chemins de débit, SQLSTATE, messages, anomalies | WP04 | |
| T023 | Tests des domaines retirés supprimés, importeurs corrigés | WP04 | |
| T024 | Types du grand livre, matrice des statuts, constructeurs | WP05 | |
| T025 | Moteur : plus de découpage d'une recharge au guichet | WP05 | |
| T026 | Espèces dues et rendu partiel supprimés côté guichet | WP05 | |
| T027 | Guichet de retour : casse avant restitution | WP05 | |
| T028 | Types d'audit retirés | WP05 | |
| T029 | Tests du guichet, de la recharge, du moteur et des constructeurs | WP05 | |
| T030 | Étapes de clôture et calculateurs | WP06 | |
| T031 | Soldes restants sans espèces dues | WP06 | |
| T032 | Statuts d'événement sans `REFUND_WINDOW`, `refund_deadline` | WP06 | |
| T033 | Configuration : réglages de remboursement retirés, destination `NONE` refusée | WP06 | |
| T034 | Tests de clôture, de scénario, d'événements et de configuration | WP06 | |
| T035 | Matrices des rôles et des opérations 9b | WP07 | [P] |
| T036 | Matrices de bout en bout et approbation sur place | WP07 | [P] |
| T037 | Test d'inventaire NFR-002 côté API | WP07 | |
| T038 | Forme « retrait admis » dans `check.mjs` | WP08 | |
| T039 | Retraits d'`enum` comparés par valeur | WP08 | |
| T040 | Tests de l'outil | WP08 | |
| T041 | Contrat : opérations, schémas, paramètre, tag retirés | WP09 | |
| T042 | Contrat : champs, valeurs et textes | WP09 | |
| T043 | `roles.json` et référence de stabilité | WP09 | |
| T044 | Génération TS et Dart | WP09 | |
| T045 | Tests du contrat et document des routes festivalier | WP09 | |
| T046 | `SPECIFICATION.md` : passages 2.0 de la mission | WP10 | [P] |
| T047 | Note aux équipes clientes | WP10 | [P] |
| T048 | Points ouverts : OP-N222, OP-N223 complétés, points 9a, 9b, 9c reclassés | WP10 | |
| T049 | ADR-309 complété, `PROMPTS-A-ENVOYER.md`, `PRD.md` | WP10 | |

## Phase 1 — Base de données

### WP01 — Base : gardes sur l'historique et cycle de l'événement (`0104`)

- **Prompt** : `tasks/WP01-base-gardes-cycle.md`
- **Goal** : aucune écriture de remboursement de solde ni d'annulation de casse, grand livre verrouillé fermé, listes
  fermées alignées, événement de `SETTLING` à `CLOSED` avec la casse en tête du règlement.
- **Priority** : P1. **Dependencies** : aucune.
- **Independent test** : `tests_refund_removal.sql` vert ; suites de clôture et de grand livre alignées vertes.
- **Subtasks** :
  T001 `0104` : en-tête, garde des types retirés dans `post_transaction` (WP01)
  T002 `0104` : `LOCKED` refuse tout ; `check_late_claim` supprimée ; `lock_settled_ledger` (WP01)
  T003 `0104` : `record_chargeback` refuse `p_late` (WP01)
  T004 `0104` : listes fermées en `NOT VALID` (WP01)
  T005 `0104` : cycle, étapes de clôture, conditions (WP01)
  T006 pgTAP : `tests_refund_removal.sql` et suites alignées (WP01)
- **Risks** : corps de fonction repris avec une différence involontaire (le relecteur fait un `diff`) ; écart de
  sécurité D3 (OP-N222) : un grand livre `LOCKED` ne doit garder **aucune** exception.

### WP02 — Base : suppressions, droits et inventaire (`0105`)

- **Prompt** : `tasks/WP02-base-suppressions.md`
- **Goal** : `refund_request`, ses fonctions, les espèces dues et leurs droits n'existent plus ; rapprochement des
  relevés intact ; comptes de casse sans négatif ; inventaire NFR-002 figé.
- **Priority** : P1. **Dependencies** : WP01.
- **Independent test** : `tests_refund_drops.sql` vert ; rejeu de `post-roles.sql` sans erreur ; suites de droits
  vertes.
- **Subtasks** :
  T007 rapprochement sans `refund_request` (WP02)
  T008 suppression de `refund_request` et de ses fonctions (WP02)
  T009 suppression des espèces dues (WP02)
  T010 `open_event_ledger`, `replace_media`, `merchant_account_hot`, restitution (WP02)
  T011 `post-roles.sql` (WP02)
  T012 suites des domaines retirés et suites de droits (WP02)
  T013 `tests_refund_drops.sql` et inventaire NFR-002 (WP02)
- **Risks** : DROP qui laisse une fonction plpgsql cassée à l'exécution ; GRANT restant sur un objet absent (rejeu
  en échec) ; suites de la passerelle (`tests_edge_*`) qui comptaient sur le découpage (OP-N223).

### WP03 — Scénario de référence et fichiers générés

- **Prompt** : `tasks/WP03-scenario-generes.md`
- **Goal** : la référence et les suites générées décrivent un événement sans remboursement, casse en tête du
  règlement, cycle `SETTLING → CLOSED`.
- **Priority** : P1. **Dependencies** : WP02.
- **Independent test** : générés régénérés, `check-generated.sh` propre, suites générées vertes (NFR-003).
- **Subtasks** :
  T014 `scenario_reference.json` (WP03)
  T015 `gen_golden.py` (WP03)
  T016 `gen_tests.py` (WP03)
  T017 régénération, contrôle, test de la passerelle (WP03)
- **Risks** : soldes attendus faux après retrait des tx 41-42 ; `.sql` générés édités à la main (interdit, C-002).

## Phase 2 — Serveur (chaîne)

### WP04 — Serveur : demandes de remboursement, réclamations et contestations tardives retirées

- **Prompt** : `tasks/WP04-api-retraits-remboursements.md`
- **Goal** : plus aucun module, route ni action d'approbation de remboursement, de réclamation tardive ou de
  contestation tardive ; contestation sur grand livre verrouillé refusée sans écriture.
- **Priority** : P1. **Dependencies** : WP02.
- **Independent test** : `tsc` vert ; suites conservées des contestations, de l'OTP, de l'app et des relevés vertes.
- **Subtasks** :
  T018 aides de test déplacées (WP04)
  T019 modules supprimés (WP04)
  T020 contestations (WP04)
  T021 app festivalier et OTP (WP04)
  T022 registres communs (WP04)
  T023 tests supprimés, importeurs corrigés (WP04)
- **Risks** : aide de test supprimée encore importée ; branche OTP de connexion cassée en retirant `REFUND_HOLDER`.

### WP05 — Serveur : guichet de retour, recharge au plafond, types du grand livre

- **Prompt** : `tasks/WP05-api-guichet-grand-livre.md`
- **Goal** : restitution = caution, crédits offerts expirés, casse, restitution à solde nul ; recharge au-delà du
  plafond refusée sans découpage ; types et matrice sans remboursement.
- **Priority** : P1. **Dependencies** : WP04.
- **Independent test** : restitution d'un bracelet à 3 000 UV avec caution de 1 000 (SC-002) ; recharge au-delà du
  plafond refusée, pile au plafond acceptée (SC-004).
- **Subtasks** :
  T024 types, matrice, constructeurs (WP05)
  T025 moteur sans découpage (WP05)
  T026 espèces dues et rendu partiel supprimés (WP05)
  T027 guichet de retour (WP05)
  T028 types d'audit (WP05)
  T029 tests (WP05)
- **Risks** : casse écrite sans clé idempotente ; ordre du guichet inversé (restitution avant la casse) ; caution
  touchée (hors périmètre).

### WP06 — Serveur : casse définitive, cycle de clôture, configuration

- **Prompt** : `tasks/WP06-api-cloture-configuration.md`
- **Goal** : étapes de clôture toutes en `SETTLING`, casse d'abord ; plus de `REFUND_WINDOW` ni de
  `refund_deadline` ; réglages de remboursement retirés ; destination `NONE` refusée.
- **Priority** : P1. **Dependencies** : WP05.
- **Independent test** : parcours de clôture jusqu'à `CLOSED` (SC-003) ; rejeu du scénario de référence.
- **Subtasks** :
  T030 étapes et calculateurs (WP06)
  T031 soldes restants (WP06)
  T032 statuts d'événement (WP06)
  T033 configuration (WP06)
  T034 tests (WP06)
- **Risks** : régularisation des frais retirée alors qu'un test d'une autre mission en dépend ; fixtures avec
  `breakage_destination = 'NONE'`.

### WP07 — Serveur : matrices transverses et inventaire NFR-002

- **Prompt** : `tasks/WP07-api-matrices-inventaire.md`
- **Goal** : les matrices de rôles, d'isolation, d'authentification d'appareil et d'approbation sur place ne citent
  plus d'opération retirée ; un test prouve qu'aucune route servie ne sort d'argent du solde vers un festivalier.
- **Priority** : P2. **Dependencies** : WP06.
- **Independent test** : matrices vertes ; inventaire NFR-002 vert, et rouge si une route de remboursement revient.
- **Subtasks** :
  T035 matrices des rôles et des opérations 9b (WP07)
  T036 matrices de bout en bout et approbation sur place (WP07)
  T037 inventaire NFR-002 (WP07)
- **Risks** : décompte figé d'opérations (`mission-9b-operations.ts`) incohérent avec le contrat.

## Phase 3 — Contrat

### WP08 — Outil de stabilité : retrait admis

- **Prompt** : `tasks/WP08-stabilite-retrait-admis.md`
- **Goal** : `check.mjs` admet un retrait épinglé par empreinte et décision, et lui seul.
- **Priority** : P1. **Dependencies** : aucune.
- **Independent test** : `node --test tools/contract-stability/check.test.mjs` vert, dont les refus.
- **Subtasks** :
  T038 forme « retrait admis » (WP08)
  T039 `enum` par valeur (WP08)
  T040 tests (WP08)
- **Risks** : garde affaiblie (un retrait non déclaré admis) : la relecture tente de le faire passer.

### WP09 — Contrat aligné

- **Prompt** : `tasks/WP09-contrat-retraits.md`
- **Goal** : contrat sans aucune opération, schéma, champ ni valeur retirés ; référence, rôles et types générés à
  jour ; document des routes festivalier aligné.
- **Priority** : P1. **Dependencies** : WP07, WP08.
- **Independent test** : `npm run check:stability`, `npm run check -w @cashless/contracts`, `tsc` de l'API verts.
- **Subtasks** :
  T041 opérations, schémas, paramètre, tag (WP09)
  T042 champs, valeurs, textes (WP09)
  T043 `roles.json` et référence (WP09)
  T044 génération TS et Dart (WP09)
  T045 tests du contrat et document festivalier (WP09)
- **Risks** : ajout involontaire au contrat (C-005) ; valeur retirée encore utilisée par le serveur.

## Phase 4 — Documents

### WP10 — Documents normatifs, note aux équipes, consignation

- **Prompt** : `tasks/WP10-documents-consignation.md`
- **Goal** : `SPECIFICATION.md`, points ouverts, ADR, PROMPTS et PRD décrivent ce qui a été livré ; note aux équipes
  clientes complète (US6).
- **Priority** : P2. **Dependencies** : WP03, WP09.
- **Independent test** : chaque opération retirée du contrat figure dans la note avec son remplacement (SC-001).
- **Subtasks** :
  T046 `SPECIFICATION.md` (WP10)
  T047 note aux équipes (WP10)
  T048 points ouverts (WP10)
  T049 ADR-309, PROMPTS, PRD (WP10)
- **Risks** : écart de sécurité non consigné (constat bloquant à la revue post-fusion, règle 4).
