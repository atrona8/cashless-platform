# Tasks: Back-office, écrans restants (14m)

Mission `back-office-ecrans-restants-01M9EW0F` · branche `feat/back-office-ecrans-restants` · interfaces communes :
`contracts/interfaces-lots.md` · fiche commune : `docs/passation-bo14m/fiche-implementation.md`.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | 19 opérations, schémas et modification de `requestWalletUnblock` dans `openapi.yaml` | WP01 | |
| T002 | Base de stabilité (décision du porteur, ADR-332), `roles.json`, contrôles du contrat | WP01 | |
| T003 | Types générés (TS, Dart), `gen:roles` et codes d'audit du back-office | WP01 | |
| T004 | Relais BFF : 17 opérations, en-tête `X-Audit-Reason`, réponse non mise en cache | WP01 | |
| T005 | `mission-14m-strip.ts`, `mission-14m-operations.ts`, exclusions des balayages anciens, gardes d'effectif | WP01 | |
| T006 | Codes de problème (fr, en), actions d'audit, garde OP-N277 en sur-ensemble | WP01 | |
| T007 | ADR-332 à ADR-339, OP-N303 à OP-N312 | WP01 | [P] |
| T008 | Migration 0116 : demandes d'annulation, fonctions, déclencheur de clôture | WP02 | |
| T009 | `assert_reversible` à 7 paramètres (mode `SUPERVISOR_REQUEST`), attribution de l'annulation | WP02 | |
| T010 | Migration 0117 : `unblock_wallet` à deux `OPERATOR_ADMIN` | WP02 | [P] |
| T011 | Migration 0118 : rappels, notifications, livraisons, `ops_issue_closing_reminders` | WP02 | |
| T012 | Migration 0119 : rôle `cashless_notifier`, `ops_claim_deliveries`, `ops_finish_delivery` | WP02 | |
| T013 | Migration 0120 : compte SMS du prestataire, code d'activation du caissier | WP02 | [P] |
| T014 | `post-roles.sql` § 22, `roles.sql` | WP02 | |
| T015 | pgTAP `tests_14m_*.sql`, mise à jour des inventaires de rôles et des suites touchées | WP02 | |
| T016 | Opérations du terminal (`create`, `list` du terminal) | WP03 | |
| T017 | File de l'événement, refus | WP03 | |
| T018 | Validation réauthentifiée : moteur, attribution, refus automatique, vente déjà annulée | WP03 | |
| T019 | Tests d'intégration et de concurrence | WP03 | |
| T020 | Cas d'isolement, `x-roles`, terminal | WP03 | |
| T021 | Rôle de l'action `WALLET_UNBLOCK`, réauthentification de la demande | WP04 | |
| T022 | `listBlockedAppWallets` | WP04 | [P] |
| T023 | Tests d'approbation et de déblocage mis à jour (deux `OPERATOR_ADMIN`, organisateur refusé) | WP04 | |
| T024 | Cas d'isolement et `x-roles` | WP04 | |
| T025 | Travailleur `closing-reminders` (maintenance), horloge des rappels | WP05 | |
| T026 | Lecture des notifications, nombre non lu, marquage lu | WP05 | |
| T027 | Tests de cadence, d'escalade, de concurrence | WP05 | |
| T028 | Cas d'isolement et `x-roles` | WP05 | |
| T029 | Coffre SMS (AAD distincte), port `SmsSender`, faux | WP06 | |
| T030 | Lecture et écriture du compte SMS | WP06 | |
| T031 | Activation et essai (limite en base, destinataire = appelant) | WP06 | |
| T032 | Tests (secret jamais rendu, droits, réauthentification) et cas | WP06 | |
| T033 | `MailSender.sendMessage` (SMTP et faux) | WP07 | |
| T034 | Processus `notifier`, travailleur d'envoi, textes des messages | WP07 | |
| T035 | Gardes de production (SMS, horloge), service `sms.operator` | WP07 | |
| T036 | Tests (canaux indépendants, reprise, refus en production, architecture) | WP07 | |
| T037 | `listMerchantPayouts`, `listMerchantAdmins` | WP08 | |
| T038 | `getEventSuspenseBalance` | WP08 | [P] |
| T039 | `getPlatformOverview` (boucle par prestataire) | WP08 | |
| T040 | Tests, cas d'isolement et `x-roles` | WP08 | |
| T041 | `listOperatorAuditEvents` (motif, réauthentification, trace) | WP09 | |
| T042 | `resendCashierAccess` (code, empreinte, clé, garde de démarrage) | WP09 | |
| T043 | Tests (trace, code jamais retrouvé), cas | WP09 | |
| T044 | SUP-08 : file des demandes, validation réauthentifiée, refus | WP10 | |
| T045 | OPE-14 : liste, demande de déblocage | WP10 | |
| T046 | Tests UI, inventaire WP10, cinq langues | WP10 | |
| T047 | Cloche de la coque, nombre non lu | WP11 | |
| T048 | Page des notifications (lues, non lues, marquer lu) | WP11 | |
| T049 | PLT-09 : compte SMS d'un prestataire (lecture, réglage, essai, activation) | WP11 | |
| T050 | Tests UI, inventaire WP11, cinq langues | WP11 | |
| T051 | MCH-06 catalogue (délégué ou lecture seule) | WP12 | |
| T052 | MCH-07 versements, MCH-08 administrateurs | WP12 | |
| T053 | Tests UI, inventaire WP12, cinq langues | WP12 | |
| T054 | PLT-01 tuiles, ORG-15 tuile | WP13 | |
| T055 | COM-06 audit d'un prestataire (motif, trace) | WP13 | |
| T056 | ORG-12 code d'activation (affichage unique) | WP13 | |
| T057 | Tests UI, inventaire WP13, cinq langues | WP13 | |
| T058 | Test de dérive des règles recopiées (OP-N302) | WP14 | |
| T059 | Pagination complète (droits à versement, configurations PSP) | WP14 | |
| T060 | Inventaire des champs étendu (tout le back-office, tout composant) | WP14 | |
| T061 | Garde du piège de focus et migration des dialogues faits main | WP14 | |
| T062 | Menu, carte des écrans, écrans servis | WP16 | |
| T063 | Accessibilité (axe) et mesures NFR-005 | WP16 | |
| T064 | Semis de démonstration gardé | WP16 | |
| T065 | `consignation-14m.spec.ts` (ADR, OP, tests cités, reports) | WP15 | |
| T066 | Reports `PRD.md` et `PROMPTS-A-ENVOYER.md` (règle 3) | WP15 | |
| T067 | Balayage final : liste OP-N277, fichiers à relire, suivi | WP15 | |

## Phase 1 — Fondations

### WP01 — Contrat, relais et registres partagés (`tasks/WP01-contrat-relais.md`)

Priorité P0. Tous les autres lots en dépendent. Sous-tâches : T001, T002, T003, T004, T005, T006, T007.
Test indépendant : contrôles du contrat verts, tests figés verts (strip), balayages anciens inchangés, jest du
back-office vert après l'ajout. Risques : balayages qui attrapent les nouveaux chemins ; première modification d'un
`x-roles` existant. Dépendances : aucune.

### WP02 — Base de données de la mission (`tasks/WP02-base-de-donnees.md`)

Priorité P0. Sous-tâches : T008 à T015. Test indépendant : migrations sur cluster vierge, pgTAP vert, inventaires de
rôles à jour. Risques : `assert_reversible` (fonction critique), nouveau rôle. Dépendances : aucune.

## Phase 2 — API

### WP03 — Annulation hors délai (SUP-08) (`tasks/WP03-api-annulations.md`)
Sous-tâches : T016 à T020. Dépend de WP01, WP02.

### WP04 — Portefeuilles bloqués (OPE-14) (`tasks/WP04-api-portefeuilles.md`)
Sous-tâches : T021 à T024. Dépend de WP01, WP02.

### WP05 — Rappels et notifications (COM-08) (`tasks/WP05-api-rappels.md`)
Sous-tâches : T025 à T028. Dépend de WP01, WP02.

### WP06 — Compte SMS (PLT-09) (`tasks/WP06-api-compte-sms.md`)
Sous-tâches : T029 à T032. Dépend de WP01, WP02.

### WP07 — Processus d'envoi (`tasks/WP07-processus-envoi.md`)
Sous-tâches : T033 à T036. Dépend de WP05, WP06.

### WP08 — Lectures du commerçant, de l'organisateur et de la plateforme (`tasks/WP08-api-lectures.md`)
Sous-tâches : T037 à T040. Dépend de WP01.

### WP09 — Audit d'un prestataire et code du caissier (`tasks/WP09-api-audit-code.md`)
Sous-tâches : T041 à T043. Dépend de WP01, WP02.

## Phase 3 — Écrans

### WP10 — Écrans SUP-08 et OPE-14 (`tasks/WP10-ecrans-annulations-portefeuilles.md`)
Sous-tâches : T044 à T046. Dépend de WP01.

### WP11 — Notifications et compte SMS (`tasks/WP11-ecrans-notifications-sms.md`)
Sous-tâches : T047 à T050. Dépend de WP01.

### WP12 — Écrans du commerçant (`tasks/WP12-ecrans-commercant.md`)
Sous-tâches : T051 à T053. Dépend de WP01.

### WP13 — Vues de la plateforme et de l'organisateur (`tasks/WP13-ecrans-plateforme-organisateur.md`)
Sous-tâches : T054 à T057. Dépend de WP01.

### WP14 — Restes de la revue de la 14k (`tasks/WP14-restes-14k.md`)
Sous-tâches : T058 à T061. Dépend de WP01.

## Phase 4 — Clôture

### WP15 — Consignation (`tasks/WP15-consignation.md`)
Sous-tâches : T065 à T067. Dépend de WP03 à WP09.

### WP16 — Menu, carte, accessibilité, démonstration (`tasks/WP16-menu-carte-demo.md`)
Sous-tâches : T062 à T064. Dépend de WP10 à WP14.

### WP17 — Recette de bout en bout (`tasks/WP17-recette.md`)
Sous-tâche : T068 (parcours de démonstration SUP-08, OPE-14, rappels, lectures), T069 (Jest complet API et
back-office sur base neuve, pgTAP), T070 (rapport et liste des écarts ouverts pour la revue). Dépend de WP15, WP16.

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T068 | Parcours de démonstration des écrans de la mission | WP17 | |
| T069 | Batterie complète sur base neuve | WP17 | |
| T070 | Rapport de recette, écarts ouverts | WP17 | |

## Parallélisme

Après WP01 et WP02 : WP03, WP04, WP05, WP06, WP08, WP09 en parallèle ; écrans WP10 à WP14 en parallèle dès WP01 (le
relais et les types suffisent ; tests UI sur réponses simulées). WP07 après WP05 et WP06.
