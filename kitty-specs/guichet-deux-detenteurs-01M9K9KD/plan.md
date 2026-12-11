# Implementation Plan: Guichet : moyen « Autre » et fermeture de caisse par moyen (mission C)

**Branch**: `feat/guichet-deux-detenteurs` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/guichet-deux-detenteurs-01M9K9KD/spec.md`

**Contrat de branche** : départ `feat/guichet-deux-detenteurs`, base de planification `feat/guichet-deux-detenteurs`,
cible de fusion `feat/guichet-deux-detenteurs` (`branch_matches_target` vrai) ; PR ensuite vers `main` sur accord du
porteur.

**Décisions du plan (porteur, 11/12/2026)** :
- `DM-01M9KACSPWAK6D58NJFFC8YRGF` : photo du reçu **en base, chiffrée par l'API** (AES-256-GCM, anneau
  `RECEIPT_KEYRING`, comme les IBAN), table à part, effacée par un travail de maintenance ; **écart de sécurité
  accepté** (clé dans la configuration du processus), consigné (OP, ADR, test de borne), levé avec la mission
  d'hébergement (KMS).
- `DM-01M9KAD17R70BH320981TVEEMS` : photo lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` de l'événement seulement,
  chaque lecture auditée.
- `DM-01M9KAD8QBQ6P26BRX0YACFWSB` : seuils réglés par l'organisateur **sous un plafond du prestataire**, comme
  `cash_refund_single_max` / `cash_refund_single_max_cap`.
- `DM-01M9KADGB237T40QX8SC0RA4WK` : changements du contrat acceptés (voir [contracts/contract-delta.md](contracts/contract-delta.md)).

**Écart à une réponse, plus strict** : la décision « contrat » plaçait la déclaration par moyen à `closeCashSession`.
La SPEC fait déclarer le **caissier** et fermer le **superviseur** (ADR-132, ADR-286) : la déclaration par moyen est donc
portée par `countCashSession` (comptage à l'aveugle par le caissier) ; `closeCashSession` refuse une fermeture sans
déclaration pour chaque moyen utilisé. Renforcement : consigné ici et dans ADR-352, sans nouvelle question.

**Renforcements constatés au plan (sans question, règle 1)** : le dépôt `CASH_DEPOSIT` n'est **pas** élargi en droits
(mêmes rôles, deux personnes, plafond = `A-TRANSIT`) : les totaux « Autre » rejoignent `A-TRANSIT` à la fermeture ; la
vue `desk_debt` et la condition `DESK_DEBT_OPEN` comptent en plus les comptes `A-AUTRE-*` (une dette « Autre » non
fermée bloque `SETTLING`). Le jeton du superviseur réutilise `X-Approval-Token` (usage unique, 5 min, lié au corps
donc au montant, valideur distinct de l'appelant : `onsite-approval.ts:163`).

## Summary

Le guichet vend des UV payées hors du système (moyen « Autre ») en modèle `PLATFORM` : une opération unique
`createDeskTopup` (moyens `CASH`, `OTHER`) remplace `createCashTopup` ; l'achat « Autre » écrit `TOPUP_OTHER`
(`A-AUTRE-<moyen>` → `C-CONVERSION` → `L-WAL-P`), en ligne seulement, avec preuve au-delà d'un seuil et jeton de
superviseur au-delà d'un second. Le caissier déclare par moyen au comptage ; `CASH_CLOSE` arrête espèces et moyens
« Autre » sur `A-TRANSIT` (dette du guichet, ADR-313) ; le dépôt existant la solde. Les relevés des comptes de
réception sont importés et rapprochés avec l'existant ; une lecture liste les achats sans ligne ; une perte confirmée
passe par une demande à deux. La photo est chiffrée en base et effacée 90 jours après le rapprochement.

## Technical Context

**Language/Version**: TypeScript 5 sur Node.js 22 (API NestJS, back-office Next.js) ; SQL PostgreSQL 17 (migrations
`packages/ledger-sql/migrations`), selon `docs/08-pile-logicielle.md` (ADR-78)
**Primary Dependencies**: existantes seulement : NestJS, `pg`, `node:crypto` (AES-256-GCM), Next.js, openapi-typescript ;
**aucune dépendance ajoutée** (contrôles de chaîne d'approvisionnement sans objet)
**Storage**: PostgreSQL 17 : migration `0123_desk_other_payment.sql` (types, comptes, tables `other_payment`,
`receipt_photo`, `cash_session_other_count`, vues, gardes) ; photo chiffrée en `bytea`
**Testing**: pgTAP (gardes de la base), Jest d'intégration de l'API sur base recréée (`apps/api/test/support/db.ts`),
Jest du back-office (5 langues, inventaire des champs), contrôle de stabilité du contrat
(`tools/contract-stability/contract-baseline.json`), scénario de référence par `gen_tests.py` / `gen_golden.py`
**Target Platform**: serveur Linux (API, processus de maintenance), navigateurs du back-office
**Project Type**: web (monorepo : `apps/api`, `apps/back-office`, `apps/gateway`, `packages/*`)
**Performance Goals**: achat « Autre » sans photo < 500 ms au 95e centile (NFR-002), comme `TOPUP_CASH`
**Constraints**: grand livre immuable ; modèle `PLATFORM` seul ; en ligne seulement ; photo ≤ 2 Mio (JPEG, PNG)
décodée, corps de la route ≤ 3 Mio ; jamais de photo dans les journaux ; `.sql` générés intouchés
**Scale/Scope**: environ 18 FR, 1 migration, 1 opération remplacée, 4 opérations ou corps modifiés, 3 lectures et une
action d'approbation nouvelles, 3 écrans du back-office touchés, 66 fichiers de l'ancien nom (`occurrence_map.yaml`)

## Charter Check

Sauté : aucune charte (`.kittify/charter/charter.yaml` absent). Les règles du projet tiennent lieu de charte :
`CLAUDE.md` (règle du porteur du 13/10/2026 sur les écarts de sécurité, priorité des sources §0.3, `.sql` générés),
contrat partagé stable (ajouts signalés avant : faits par `DM-01M9KADGB237T40QX8SC0RA4WK`), retraits autorisés pour la
SPEC 2.0 (ADR-307).

| Règle | État |
|---|---|
| Écart de sécurité soumis avant le code | Fait : clé de la photo (DM photo) ; aucun autre écart affaiblissant |
| Aucun faux en production | Aucun faux nouveau ; `RECEIPT_KEYRING` obligatoire en production (démarrage refusé sans lui), test |
| Dette nommée | OP-N324 (clé de la photo dans la configuration), OP-N325 (photo d'un achat jamais rapproché), ADR-351, ADR-352 ; report dans PROMPTS et PRD pour la mission d'hébergement |
| Contrat | Retrait déclaré dans `contract-baseline.json` (ADR-307) ; note à l'équipe de l'app terminal avant la fusion |

## Project Structure

### Documentation (this mission)

```
kitty-specs/guichet-deux-detenteurs-01M9K9KD/
├── spec.md
├── plan.md               # ce fichier
├── research.md           # décisions techniques R-01 à R-12
├── data-model.md         # tables, comptes, écritures, gardes
├── quickstart.md         # parcours de vérification
├── occurrence_map.yaml   # changement en masse createCashTopup -> createDeskTopup
├── contracts/
│   └── contract-delta.md # opérations ajoutées, modifiées, retirées
├── decisions/            # DM du specify et du plan
└── checklists/requirements.md
```

### Source Code (repository root)

```
packages/ledger-sql/migrations/0123_desk_other_payment.sql   # tout le SQL de la mission
packages/ledger-sql/ (générateurs gen_tests.py / gen_golden.py, scenario_reference.json si le scénario change)
packages/contracts/openapi.yaml (+ régénération TS et Dart)
apps/api/src/topups/desk/            # remplace topups/cash : contrôleur, service, preuve, photo
apps/api/src/cash-sessions/          # comptage par moyen, fermeture, CASH_CLOSE multi-moyens
apps/api/src/ledger/builders/        # TOPUP_OTHER, CASH_CLOSE par moyen, ADJUSTMENT de perte
apps/api/src/reconciliation/         # achats « Autre » sans ligne
apps/api/src/approval/               # action OTHER_PAYMENT_LOSS
apps/api/src/receipts/               # coffre RECEIPT_KEYRING, lecture auditée, travail d'effacement
apps/api/src/configuration/settings-catalog.ts   # deux seuils et deux plafonds
apps/api/src/errors/sqlstate-map.ts, apps/api/src/http/language.ts
apps/gateway/src/ (renommage seul ; TOPUP_OTHER jamais servi, passerelle V2 fermée)
apps/back-office/src/features/{finance,cash-deposits,desk-debt,configuration}/
docs/SPECIFICATION.md, docs/SPECIFICATION-2.0-CIBLE.md, docs/DECISIONS_ADR.md, docs/POINTS_OUVERTS.md,
docs/07-api-reference.md, tools/contract-stability/
```

**Structure Decision**: monorepo existant ; un seul fichier de migration ; le dossier `apps/api/src/topups/cash`
devient `topups/desk` (changement en masse, `occurrence_map.yaml`).

## Complexity Tracking

Aucune violation à justifier.

## Implementation Concern Map

### IC-01 — Grand livre : `TOPUP_OTHER`, comptes « Autre », gardes

- **Purpose**: écrire l'achat « Autre » et le rendre impossible hors des règles, dans la base elle-même.
- **Relevant requirements**: FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 (garde de base), NFR-001, C-001,
  C-002, C-006, C-007
- **Affected surfaces**: `0123_desk_other_payment.sql` (type, `post_transaction` redéfini depuis 0107, garde de
  conversion, blocage CLOSING, `issuance_coverage`, `account_purpose_guard`, `ensure_other_payment_account`, table
  `other_payment` et sa garde de preuve), builders TS, `status-matrix.ts`, `sqlstate-map.ts` (CL078 à CL081)
- **Sequencing/depends-on**: none
- **Risks**: `post_transaction` est la fonction la plus sensible du dépôt : repartir mot à mot de la définition de 0107 ;
  fichier à faire relire par une personne.

### IC-02 — Opération unique du guichet

- **Purpose**: `createDeskTopup` remplace `createCashTopup` (espèces inchangées, « Autre » ajouté), seuils et jeton.
- **Relevant requirements**: FR-001, FR-002, FR-005, FR-006, FR-007, FR-008, FR-016, FR-017, NFR-002, NFR-005
- **Affected surfaces**: `apps/api/src/topups/desk/*`, `openapi.yaml`, code généré, `debit-paths.ts`, cas x-roles et
  d'authentification des terminaux, suites `topups/*`, passerelle (renommage), `contract-baseline.json`
- **Sequencing/depends-on**: IC-01, IC-04 (photo)
- **Risks**: contenu chaîné de l'idempotence (`topupContent`, type figé) ; limite de taille du corps propre à la route.

### IC-03 — Comptage et fermeture par moyen, dette du guichet

- **Purpose**: déclarer chaque moyen au comptage, arrêter espèces et « Autre » sur `A-TRANSIT` à la fermeture.
- **Relevant requirements**: FR-010, FR-011, FR-012
- **Affected surfaces**: `cash_session_other_count`, `begin_cash_close` / `finish_cash_close`, `CASH_CLOSE`
  (`ledger/builders/closing/cash.ts`), `desk_debt`, `DESK_DEBT_OPEN`, `cash-sessions.*`, vue `AGENT` aveugle
- **Sequencing/depends-on**: IC-01
- **Risks**: écart par moyen imputé au payeur des écarts ; aucune écriture si tout est nul (comportement actuel gardé).

### IC-04 — Photo du reçu : coffre, lecture, effacement

- **Purpose**: chiffrer, limiter, lire sous audit et effacer la photo à l'échéance.
- **Relevant requirements**: FR-009, NFR-003, NFR-004, C-005
- **Affected surfaces**: `apps/api/src/receipts/` (coffre sur le modèle d'`iban-vault.ts`), `config.ts`
  (`RECEIPT_KEYRING`, `RECEIPT_ACTIVE_KID`, refus de démarrage en production sans eux), `receipt_photo`,
  `purge_receipt_photos()`, travail du processus de maintenance
- **Sequencing/depends-on**: IC-01
- **Risks**: écart accepté (OP-N324) ; test de borne : aucune lecture de la photo hors des deux rôles ; aucun octet de
  la photo dans les journaux.

### IC-05 — Rapprochement des comptes « Autre » et perte confirmée

- **Purpose**: retrouver les achats sans ligne au relevé et écrire une perte confirmée à deux.
- **Relevant requirements**: FR-013, FR-014, FR-015
- **Affected surfaces**: `reconciliation/*` (import et rapprochement existants : comptes `ASSET` hors `CASH_DESK`
  déjà admis), lecture `listOtherPaymentGaps`, action d'approbation `OTHER_PAYMENT_LOSS` (`ADJUSTMENT` : débit du payeur
  des écarts, crédit `A-TRANSIT`), `approval_request_action_check`
- **Sequencing/depends-on**: IC-01, IC-03
- **Risks**: une perte qui dépasse la dette restante est refusée (R-09).

### IC-06 — Back-office

- **Purpose**: montrer les déclarations par moyen, les achats sans ligne, la photo (lecture auditée), la demande de
  perte et les deux seuils de la configuration.
- **Relevant requirements**: FR-009, FR-013, FR-014, FR-015, NFR-005
- **Affected surfaces**: `features/finance/*` (`cash-session-page.tsx`, `reconciliation-tab.tsx`), configuration de
  l'événement, `generated/operation-roles.ts`, messages fr/en/es/it/pt, inventaire des champs
- **Sequencing/depends-on**: IC-02, IC-03, IC-05
- **Risks**: tests du back-office après tout ajout au contrat (régénération des rôles).

### IC-07 — Documents, ADR et dettes

- **Purpose**: aligner SPEC courante, SPEC 2.0 cible, référence d'API, ADR, points ouverts, PRD et PROMPTS.
- **Relevant requirements**: FR-016, FR-018, C-004, C-008
- **Affected surfaces**: `docs/SPECIFICATION.md`, `docs/SPECIFICATION-2.0-CIBLE.md` (§4.4, §5.1, §5.2, §5.3, §8.5,
  §11.2, §11.3, §11.5), `docs/DECISIONS_ADR.md` (ADR-351, ADR-352), `docs/POINTS_OUVERTS.md` (OP-N324, OP-N325 ;
  OP-N219 soldé pour C), `docs/07-api-reference.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md`
- **Sequencing/depends-on**: none (peut avancer en parallèle)
- **Risks**: note à l'équipe de l'app terminal avant la fusion (retrait du contrat).

**Fichiers à faire relire par une personne** : `0123_desk_other_payment.sql` (`post_transaction`, gardes, droits),
`apps/api/src/receipts/receipt-vault.ts` (chiffrement), configuration de `RECEIPT_KEYRING`, action
`OTHER_PAYMENT_LOSS` (écriture d'argent à deux).
