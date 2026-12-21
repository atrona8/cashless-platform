# Implementation Plan: Rattrapage de la SPEC 2.0 (mission RS)

**Branch**: `feat/rattrapage-spec20` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/rattrapage-spec20-01MACG2E/spec.md`

**Contrat de branche** : départ `feat/rattrapage-spec20`, base de planification `feat/rattrapage-spec20`, cible de fusion
des lots `feat/rattrapage-spec20` (`branch_matches_target` vrai) ; PR ensuite vers `main` sur accord du porteur.

**Décisions de la spécification (porteur, 21/12/2026)** : `DM-01MACG4J28PMMW5AJ8AWRFZ0B7` (C repris, ancienne mission
close), `DM-01MACG4SHPA53WBBTD5WK3DJ5K` (`createCashTopup` retirée), `DM-01MACG50Y10X9743RKY5PP3VK0` (inventaire de
toute la SPEC soumis avant alignement), `DM-01MACG58AZ30WDQVCZAJ7DVB5J` (casse : montant renvoyé et comparé).

**Décisions du plan (porteur, 21/12/2026)** :
- `DM-01MACGM8N84GRGKGH4F5FFHNKG` : le système prépare le versement unique, **une personne de la plateforme le valide**.
  **Écart de sécurité accepté** (deux personnes avant → une personne et le système) : à consigner avant le code
  (nouvel OP, ADR, test de borne : montant borné au justificatif, préparation impossible pour un autre bénéficiaire que
  `OPERATOR`/`PLATFORM`/`LEGAL`, validation refusée à toute personne qui n'est pas `PLATFORM_ADMIN`, résultat toujours à
  deux personnes). Levée : revue de la mission HE (alertes, second facteur) ou demande du porteur.
- `DM-01MACGMG3KAQS4EVB7ZMAAG4D0` : la plateforme (`PLATFORM_ADMIN`) valide, bloque ou débloque avec motif, saisit et
  valide le résultat ; le prestataire ne garde que la lecture (réduction de ses droits : renforcement) ; justificatif
  ouvert au `PLATFORM_ADMIN` (OP-N237) par une fonction de lecture étroite, jamais par un droit de table.
- `DM-01MACGMQEFC7D4CC0YF2H06Y0Z` : une ligne de redevance ne passe `PAID` qu'avec un versement au bénéficiaire
  `PLATFORM` du même événement et du même montant ; second paiement refusé.

**Décisions des lots (porteur, 21/12/2026)** : `DM-01MACH8TSRFVC8F2SV9SK5J22G` (changements du contrat acceptés,
`contracts/contract-delta.md`), `DM-01MACH926V50BT9M2G62QKSQ82` (enrôlement : 3 à 10 échecs par heure, 6 par défaut).

**Décisions reprises de la mission C (11/12/2026)** : photo chiffrée en base (ADR-352, OP-N324), lecture par
`ORGANIZER_ADMIN` et `OPERATOR_ADMIN` sous audit, seuils de l'organisateur sous plafond du prestataire, dépôt inchangé
en droits (ADR-351), changements du contrat de C acceptés (`contracts/contract-delta-guichet.md`).

**Constats du relevé (21/12/2026)** :
- G est en grande partie livré par la 14m (`0118_closing_reminders.sql`, `0119_notifier.sql`, travailleurs
  `closing-reminders.worker.ts`, `notification-dispatch.worker.ts`) : cadence depuis `ends_at`, escalade au 4e rappel,
  textes fr et en seulement. RS aligne : cadence depuis l'entrée dans l'état (`event_status_history`), escalade après 3,
  cinq langues, alertes de retard au tableau de bord.
- `OFFLINE_LIMITS_CHANGE` existe déjà (`apps/api/src/offline/policy/offline-limits-action.ts`) : RS vérifie que les
  quatre écritures passent par elle et que le back-office la montre ; rien d'autre.
- D : le mode D est déjà en espèces seulement (`deposit.service.ts`) ; le rendu d'une caution de mode C n'est pas refusé
  (`release.service.ts`) ; aucune comparaison de la casse ; aucun gel de la caution lié à la publication.
- F : aucune préparation automatique, aucun délai de versement en base, jours fermés par pays seulement, retrait de jour
  fermé sans règle ; ADR-397 fait pour l'échec, pas pour le payé ; alerte à 48 h déjà là (`payout-overdue.worker.ts`).

## Summary

Cinq parties. (A) Un inventaire de toute la SPEC contre le dépôt, soumis au porteur, puis l'alignement des lignes
validées. (C) Le plan de la mission C, repris tel quel, migrations `0136` à `0138`. (D) La casse confirmée par le
serveur, le refus de rendre une caution de mode C et la caution figée après la publication. (F) Le versement unique
préparé par le système à sa date, validé, bloqué et réglé par la plateforme, avec calendrier du pays et du prestataire
et lien à la redevance. (G) Les rappels de clôture alignés sur la SPEC, l'escalade, les alertes au tableau de bord et les
réglages d'enrôlement.

## Technical Context

**Language/Version**: TypeScript 5 sur Node.js 22 (API NestJS, back-office Next.js) ; SQL PostgreSQL 17 (migrations
`packages/ledger-sql/migrations`), selon `docs/08-pile-logicielle.md` (ADR-78)
**Primary Dependencies**: existantes seulement (NestJS, `pg`, `node:crypto`, Next.js, openapi-typescript) ; **aucune
dépendance ajoutée** : contrôles de chaîne d'approvisionnement sans objet
**Storage**: PostgreSQL 17 : migrations `0136` à `0138` (C), `0139` (D), `0140` (F), `0141` (G), puis celles de
l'alignement (A) au premier numéro libre ; codes d'erreur à partir de `CL093`
**Testing**: pgTAP (gardes), Jest d'intégration de l'API sur base recréée, Jest du back-office (cinq langues, inventaire
des champs), stabilité du contrat (`contract-baseline.json`, `x-roles`), scénario de référence par `gen_tests.py` /
`gen_golden.py` ; chaque règle entre par un test qui échoue d'abord
**Target Platform**: serveur Linux (API, processus `maintenance` et `notifier`), navigateurs du back-office
**Project Type**: web (monorepo : `apps/api`, `apps/back-office`, `apps/gateway`, `packages/*`)
**Performance Goals**: achat au guichet < 500 ms au 95e centile (NFR-002) ; versement préparé ≤ 1 h après sa date
(NFR-005) ; rappel ≤ 15 min après son échéance (NFR-006)
**Constraints**: grand livre immuable ; `PLATFORM` seul ; `.sql` générés intouchés ; tout écart affaiblissant soumis ;
`cashless_maint` n'agit que par fonctions DEFINER étroites
**Scale/Scope**: 38 FR ; 6 migrations au moins ; contrat : 1 opération retirée, environ 10 ajoutées ou modifiées
(liste à soumettre, `contracts/contract-delta.md`)

## Charter Check

Sauté : aucune charte (`.kittify/charter/charter.yaml` absent). Les règles de `CLAUDE.md` en tiennent lieu.

| Règle | État |
|---|---|
| Écart de sécurité soumis avant le code | Fait pour la préparation des versements (DM ci-dessus) ; à consigner (OP, ADR, test de borne) avant le code. Tout autre écart trouvé par l'inventaire (A) est soumis ligne par ligne |
| Aucun faux en production | Aucun faux nouveau ; `RECEIPT_KEYRING` obligatoire en production (repris de C) |
| Dette nommée | OP-N324, OP-N325 (C, déjà consignés) ; nouvel OP pour la validation à une personne ; OP-N225 et OP-N237 levés |
| Contrat | Ajouts et retraits listés dans `contracts/contract-delta.md`, soumis au porteur avant le lot du contrat |
| Priorité des sources | ADR-411 : la SPEC d'abord ; chaque règle de RS écrite dans la SPEC avant le code (FR-501) |

## Project Structure

### Documentation (this mission)

```
kitty-specs/rattrapage-spec20-01MACG2E/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── data-model-guichet.md, interfaces-guichet.md, research/guichet.md   (repris de C, renumérotés)
├── contracts/contract-delta.md, contracts/contract-delta-guichet.md
├── occurrence_map.yaml                                                   (renommage createCashTopup, repris de C)
└── alignment-inventory.md                                                (livré par le premier lot)
```

### Source Code (repository root)

```
packages/ledger-sql/migrations/   0136..0141 (+ alignement)       packages/ledger-sql/post-roles.sql
packages/contracts/openapi.yaml   (+ generated/, dart/)          tools/contract-stability/
apps/api/src/topups/desk/, receipts/, cash-sessions/, reconciliation/       (C)
apps/api/src/media/lifecycle/, media/batches/                               (D)
apps/api/src/payouts/, platform/closed-days/, royalty/, processes/          (F)
apps/api/src/notifications/, notifier/, operator-console/, devices/enrollment/ (G)
apps/back-office/src/features/finance/, payouts/, closed-days/, royalty/, operator-dashboard/, offline-policy/
docs/SPECIFICATION.md, DECISIONS_ADR.md, POINTS_OUVERTS.md, 07-api-reference.md ; PRD.md, PROMPTS-A-ENVOYER.md
```

**Structure Decision**: monorepo existant, aucun paquet nouveau.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Une seule mission pour cinq parties | Décision du porteur (ADR-412) | Missions séparées : refusées par le porteur ; les lanes de Spec Kitty gardent les parties indépendantes |

## Implementation Concern Map

### IC-A1 — Inventaire de l'alignement (premier lot)

- **Purpose**: passer chaque section normative de la SPEC contre les tests, le schéma réel et le contrat ; classer
  chaque règle (conforme, contradiction, écart connu « à coder ») ; proposer la correction et marquer la sécurité.
- **Relevant requirements**: FR-001, FR-002, FR-004, NFR-008, C-003
- **Affected surfaces**: `kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md` (aucun code)
- **Sequencing/depends-on**: none ; **arrêt** : la liste est soumise au porteur, l'alignement attend sa décision
- **Risks**: taille ; le relever par domaine (§0 à §17), sous-agents en lecture.

### IC-A2 — Alignements validés

- **Purpose**: aligner les tests, le schéma et le code sur les lignes validées, chacune par un test qui échoue d'abord.
- **Relevant requirements**: FR-003, SC-001
- **Affected surfaces**: selon l'inventaire ; migrations au premier numéro libre
- **Sequencing/depends-on**: IC-A1 et décision du porteur ; découpé en lots au retour de la décision (`/spec-kitty.tasks`
  relancé sur ce point si besoin)
- **Risks**: une ligne qui touche l'argent ou les droits suit la même règle que le reste de RS.

### IC-C1 — Grand livre : `TOPUP_OTHER`, comptes « Autre », gardes

- **Purpose**: écrire l'achat « Autre » et le rendre impossible hors des règles, dans la base elle-même.
- **Relevant requirements**: FR-102, FR-103, FR-104, FR-105, FR-106, FR-107, FR-108 (garde de base), NFR-001, C-001,
  C-002, C-005, C-006
- **Affected surfaces**: `0136_desk_other_payment.sql` (type, `post_transaction` redéfini depuis 0107, garde de
  conversion, blocage CLOSING, `issuance_coverage`, `account_purpose_guard`, `ensure_other_payment_account`, table
  `other_payment` et sa garde de preuve), builders TS, `status-matrix.ts`, `sqlstate-map.ts` (CL093 à CL096)
- **Sequencing/depends-on**: none
- **Risks**: `post_transaction` est la fonction la plus sensible du dépôt : repartir mot à mot de la définition de 0107 ;
  fichier à faire relire par une personne.

### IC-C2 — Opération unique du guichet

- **Purpose**: `createDeskTopup` remplace `createCashTopup` (espèces inchangées, « Autre » ajouté), seuils et jeton.
- **Relevant requirements**: FR-101, FR-102, FR-105, FR-106, FR-107, FR-108, FR-116, FR-117, NFR-002, NFR-005
- **Affected surfaces**: `apps/api/src/topups/desk/*`, `openapi.yaml`, code généré, `debit-paths.ts`, cas x-roles et
  d'authentification des terminaux, suites `topups/*`, passerelle (renommage), `contract-baseline.json`
- **Sequencing/depends-on**: IC-01, IC-04 (photo)
- **Risks**: contenu chaîné de l'idempotence (`topupContent`, type figé) ; limite de taille du corps propre à la route.

### IC-C3 — Comptage et fermeture par moyen, dette du guichet

- **Purpose**: déclarer chaque moyen au comptage, arrêter espèces et « Autre » sur `A-TRANSIT` à la fermeture.
- **Relevant requirements**: FR-110, FR-111, FR-112
- **Affected surfaces**: `cash_session_other_count`, `begin_cash_close` / `finish_cash_close`, `CASH_CLOSE`
  (`ledger/builders/closing/cash.ts`), `desk_debt`, `DESK_DEBT_OPEN`, `cash-sessions.*`, vue `AGENT` aveugle
- **Sequencing/depends-on**: IC-01
- **Risks**: écart par moyen imputé au payeur des écarts ; aucune écriture si tout est nul (comportement actuel gardé).

### IC-C4 — Photo du reçu : coffre, lecture, effacement

- **Purpose**: chiffrer, limiter, lire sous audit et effacer la photo à l'échéance.
- **Relevant requirements**: FR-109, NFR-003, NFR-004, C-005
- **Affected surfaces**: `apps/api/src/receipts/` (coffre sur le modèle d'`iban-vault.ts`), `config.ts`
  (`RECEIPT_KEYRING`, `RECEIPT_ACTIVE_KID`, refus de démarrage en production sans eux), `receipt_photo`,
  `purge_receipt_photos()`, travail du processus de maintenance
- **Sequencing/depends-on**: IC-01
- **Risks**: écart accepté (OP-N324) ; test de borne : aucune lecture de la photo hors des deux rôles ; aucun octet de
  la photo dans les journaux.

### IC-C5 — Rapprochement des comptes « Autre » et perte confirmée

- **Purpose**: retrouver les achats sans ligne au relevé et écrire une perte confirmée à deux.
- **Relevant requirements**: FR-113, FR-114, FR-115
- **Affected surfaces**: `reconciliation/*` (import et rapprochement existants : comptes `ASSET` hors `CASH_DESK`
  déjà admis), lecture `listOtherPaymentGaps`, action d'approbation `OTHER_PAYMENT_LOSS` (`ADJUSTMENT` : débit du payeur
  des écarts, crédit `A-TRANSIT`), `approval_request_action_check`
- **Sequencing/depends-on**: IC-01, IC-03
- **Risks**: une perte qui dépasse la dette restante est refusée (R-09).

### IC-C6 — Back-office

- **Purpose**: montrer les déclarations par moyen, les achats sans ligne, la photo (lecture auditée), la demande de
  perte et les deux seuils de la configuration.
- **Relevant requirements**: FR-109, FR-113, FR-114, FR-115, NFR-005
- **Affected surfaces**: `features/finance/*` (`cash-session-page.tsx`, `reconciliation-tab.tsx`), configuration de
  l'événement, `generated/operation-roles.ts`, messages fr/en/es/it/pt, inventaire des champs
- **Sequencing/depends-on**: IC-02, IC-03, IC-05
- **Risks**: tests du back-office après tout ajout au contrat (régénération des rôles).

### IC-C7 — Documents, ADR et dettes

- **Purpose**: aligner SPEC courante, SPEC 2.0 cible, référence d'API, ADR, points ouverts, PRD et PROMPTS.
- **Relevant requirements**: FR-116, FR-118, C-004, C-008
- **Affected surfaces**: `docs/SPECIFICATION.md`, `docs/archive/SPECIFICATION-2.0-CIBLE.md` (§4.4, §5.1, §5.2, §5.3, §8.5,
  §11.2, §11.3, §11.5), `docs/DECISIONS_ADR.md` (ADR-351, ADR-352), `docs/POINTS_OUVERTS.md` (OP-N324, OP-N325 ;
  OP-N219 soldé pour C), `docs/07-api-reference.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md`
- **Sequencing/depends-on**: none (peut avancer en parallèle)
- **Risks**: note à l'équipe de l'app terminal avant la fusion (retrait du contrat).


### IC-D1 — Casse confirmée et caution

- **Purpose**: comparer le montant de casse renvoyé par le terminal au solde payé réel, avant toute écriture ; refuser
  le rendu d'une caution de mode C ; figer la caution d'un lot dès que l'événement est publié ; guichet de retour limité
  aux cautions et à la remise en stock `POOL`.
- **Relevant requirements**: FR-201, FR-202, FR-203, FR-204, SC-003
- **Affected surfaces**: `release.controller.ts`, `release.service.ts` (lecture de `paid` vers l.252, refus 409 avant
  `BREAKAGE`), `lifecycle.dto.ts` (messages), `deposit.service.ts`, `batches.service.ts`, migration `0139` (garde du gel
  de `deposit_amount`/`deposit_mode` après `DRAFT`), `releaseMedia` au contrat (champ `confirmed_breakage`), tests
  `release-breakage`, `release-chaining`, `deposit`
- **Sequencing/depends-on**: IC-C2 (même contrat, à grouper au lot du contrat)
- **Risks**: changement du corps de `releaseMedia` : champ obligatoire dès qu'il reste un solde payé.

### IC-F1 — Base des versements

- **Purpose**: délai et type de jours (contrat de l'organisateur, défaut du profil de législation), jours fermés du
  prestataire, préparation par le système, validation, blocage, résultat à deux, lien à la redevance, lecture du
  justificatif par la plateforme.
- **Relevant requirements**: FR-301, FR-302, FR-303, FR-304, FR-305, FR-306, NFR-005
- **Affected surfaces**: migration `0140` (colonnes `payout_delay`, `payout_day_type`, `default_payout_delay`,
  `default_payout_day_type`, `payout_delay_max` ; `closed_day` étendu au prestataire ; statut `PREPARED`/`BLOCKED`
  et motif ; `ops_prepare_due_payouts` DEFINER pour `cashless_maint` ; `settle_payout` à deux pour `CONFIRMED` ;
  garde de retrait de `closed_day` ; lien `royalty_line` ↔ `payout` ; fonction de lecture du justificatif pour
  `cashless_platform`), `post-roles.sql`, tests pgTAP
- **Sequencing/depends-on**: none
- **Risks**: `create_payout_batch` exige un auteur humain : nouvelle fonction de préparation, auteur « système »
  explicite, jamais réutilisable par une personne ; fichier à faire relire par une personne.

### IC-F2 — API, travail planifié et back-office des versements

- **Purpose**: travail `maintenance` qui prépare à la date ; opérations de la plateforme (valider, bloquer, débloquer,
  résultat) ; lecture pour le prestataire ; jours fermés du prestataire ; écrans.
- **Relevant requirements**: FR-301 à FR-307, SC-004, SC-005
- **Affected surfaces**: `apps/api/src/payouts/*`, `processes/maintenance.module.ts`, `platform/closed-days/*`,
  `royalty/*`, contrat, back-office `payouts`, `finance/payouts-tab.tsx`, `closed-days`, `royalty`, cinq langues
- **Sequencing/depends-on**: IC-F1, lot du contrat
- **Risks**: retrait de droits du prestataire sur son versement : prévenir les écrans existants (`payout-roles.ts`).

### IC-G1 — Rappels, escalade, alertes, enrôlement

- **Purpose**: cadence depuis l'entrée dans l'état, escalade après 3, arrêt à `CLOSED`, alertes de retard dans
  `getOperatorDashboard`, textes en cinq langues, réglages `enrollment_max_failures_per_hour` (6, 3 à 20) et
  `enrollment_alert_failures_per_hour` (20, 5 à 200) avec alerte au prestataire ; borne haute 10 du premier (décision `DM-01MACH926V50BT9M2G62QKSQ82`) ; vérifier `OFFLINE_LIMITS_CHANGE`.
- **Relevant requirements**: FR-401, FR-402, FR-403, FR-404, NFR-006, SC-006
- **Affected surfaces**: migration `0141` (`ops_issue_closing_reminders` redéfinie, réglages d'enrôlement,
  `enrollment_attempts_exceeded`), `notifier/messages.ts` (es, it, pt), `operator-console/*`, `devices/enrollment/*`,
  `offline/policy/*`, back-office `operator-dashboard`, `offline-policy`
- **Sequencing/depends-on**: lot du contrat (tableau de bord)
- **Risks**: la cadence de la 14m change (décision du porteur au résumé de RS) ; seuil fixe de 10 échecs remplacé par un
  réglage borné à 10 (décision du porteur) : test de borne qui échoue au-delà de 10.

### IC-X — Contrat, documents et dettes

- **Purpose**: un seul lot de contrat pour C, D, F et G (liste soumise au porteur avant) ; SPEC mise à jour règle par
  règle (FR-501) ; ADR, OP, référence d'API, PRD, PROMPTS ; clôture de la mission C.
- **Relevant requirements**: FR-116, FR-118, FR-501, C-007
- **Affected surfaces**: `packages/contracts/*`, `tools/contract-stability/*`, `docs/*`, `PRD.md`,
  `PROMPTS-A-ENVOYER.md`, `kitty-specs/guichet-deux-detenteurs-01M9K9KD/` (statut « regroupée dans RS »)
- **Sequencing/depends-on**: contrat avant les lots d'API ; documents en continu
- **Risks**: note à l'équipe de l'app terminal avant la fusion (retraits).

**Fichiers à faire relire par une personne** : `0136_desk_other_payment.sql` (`post_transaction`, gardes, droits),
`apps/api/src/receipts/receipt-vault.ts`, `0140` (préparation par le système, `settle_payout`, droits de
`cashless_maint` et `cashless_platform`), `release.service.ts` (casse), action `OTHER_PAYMENT_LOSS`.
