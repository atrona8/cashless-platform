# Implementation Plan: Back-office, écrans restants (14m)

**Branch**: `feat/back-office-ecrans-restants` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-ecrans-restants-01M9EW0F/spec.md`

## Summary

Finir le back-office, ce qui exige une partie serveur pour la première fois depuis la 14i :
- annulation hors délai demandée par le terminal et décidée par le superviseur réauthentifié (SUP-08) ;
- liste des portefeuilles bloqués et déblocage par deux `OPERATOR_ADMIN` (OPE-14) ;
- rappels de clôture et escalades par la cloche, l'e-mail et le SMS, avec un nouveau processus d'envoi (COM-08) ;
- compte SMS par prestataire (PLT-09) ;
- lectures du commerçant (MCH-07, MCH-08), écran du catalogue (MCH-06) ;
- agrégats de la plateforme (PLT-01) et solde du compte d'attente (ORG-15) ;
- audit d'un prestataire lu par la plateforme avec motif et trace (COM-06) ;
- émission du code d'activation du caissier (ORG-12, l'activation reste à la mission E) ;
- restes de la revue de la 14k.

Le contrat gagne 19 opérations, en ajouts rétrocompatibles (décision du porteur du 10/12/2026). Un seul droit
change : `requestWalletUnblock` passe de `ORGANIZER_ADMIN` à `OPERATOR_ADMIN`.

## Décisions du plan (porteur, 10/12/2026)

| DM | Sujet | Décision |
|---|---|---|
| `01M9EX9WSGANQ39G838PMAC0CB` | ORG-12 | Émission du code seule ; activation, PIN et session du personnel à la mission E (spec amendée : FR-017 reportée, SC-005 et SC-001 ajustés) |
| `01M9EXA445NS1437Q9VD38E7YN` | SUP-08 | Validation par le superviseur de l'événement seul, après **réauthentification récente**, sans plafond ; écart consigné |
| `01M9EXABEQ3YXAM8KMXB6S9DAR` | COM-08 | **Nouveau processus d'envoi** (`notifier`), rôle de base limité à des fonctions ; l'anneau de clés SMTP/SMS y est copié : écart consigné |
| `01M9EXAJR2G0AJ43R5EP0WTKC4` | SMS | Fournisseur factice refusé en production ; adaptateur réel quand le porteur aura choisi un fournisseur (point ouvert) |
| `01M9EXAT1K2B0NP4XG9ETFQ31Z` | COM-06 | Lecture et trace dans la transaction cloisonnée du prestataire, aucun droit de base nouveau ; le prestataire voit le libellé « Plateforme », pas le nom |
| `01M9EXB194X3HKFZEBQSK6RPWV` | PLT-01 | Une lecture cloisonnée par prestataire, agrégée par l'API (plafond 200, drapeau `truncated`), aucun droit de base nouveau |
| (question du plan) | Contrat | 19 opérations ajoutées, retrait de `ORGANIZER_ADMIN` sur `requestWalletUnblock` avec réauthentification (renforcement) : acceptés |

Les décisions du specify (8 DM) restent valables : voir spec, « Intention confirmée ».

### Écarts de sécurité à consigner (règle 3 de CLAUDE.md), ADR-332 et suivants, OP-N303 et suivants

| Écart | Nature | Test de borne |
|---|---|---|
| SUP-08 décision d'une seule personne du personnel (sur demande du vendeur), hors présence | affaiblit (accepté) | seul un `SUPERVISOR` de portée EVENT, réauthentifié, valide ; refus hors LIVE/CLOSING |
| OPE-14 déblocage par `OPERATOR_ADMIN` | retrait d'un droit (renforce) ; contredit le contrat existant, aligne SPEC 2.0 §3.4 | `ORGANIZER_ADMIN` refusé (API et base) ; deux personnes distinctes |
| COM-08 anneau de clés copié dans `notifier` | secret plus exposé (accepté) | `notifier` n'importe ni `kms/` ni `PlatformTx` ; son rôle de base n'a que ses fonctions |
| PLT-09 secret SMS scellé par l'anneau SMTP (pas de KMS) | même dette qu'ADR-322 | enveloppe SMS refusée par le coffre SMTP et inversement ; aucun import `kms/` |
| PLT-09 compte réglé par la plateforme (la SPEC 2.0 le donne au prestataire) | écart à la SPEC, ADR modifiant ADR-288 | seul `PLATFORM_ADMIN` écrit |
| COM-08 SMS comme canal (absent de la SPEC 2.0) | écart à la SPEC, ADR modifiant ADR-306 | contenu minimal sans donnée de festivalier |
| COM-06 lecture de l'audit d'un prestataire par la plateforme | élargit un droit (accepté) ; trace imposée par le code, pas par la base | sans motif 422, sans réauthentification 401, jamais sans trace |
| MCH-07, MCH-08 lectures du commerçant | élargit une lecture (accepté) | autre commerçant 404 ; aucun IBAN, aucun contact |
| ORG-15, file SUP-08 lue par l'organisateur et le prestataire | élargit une lecture | cas d'isolement par opération |
| ORG-12 code d'activation | secret d'authentification nouveau | code absent des journaux, de l'audit, des réponses rejouées |
| Livraison « au moins une fois » des e-mails et SMS | limite (pas de sécurité) | point ouvert |

## Technical Context

**Language/Version**: TypeScript 5 (Node 22) ; SQL PostgreSQL 17 (migrations `packages/ledger-sql`, à partir de 0116)
**Primary Dependencies**: API NestJS, `pg`, nodemailer 10.6.4 et axios 1.21.1 (déjà dans la pile, `docs/08-pile-logicielle.md`) ; back-office Next.js 15 / React 19 / TanStack Query / Tailwind ; **aucune dépendance nouvelle** (ni planificateur, ni SDK SMS)
**Storage**: PostgreSQL : tables `sale_reversal_request`, `event_reminder`, `staff_notification`, `notification_delivery`, `operator_sms_account`, `cashier_activation_code` ; fonctions SECURITY DEFINER (`sale_reversal_request_*`, `assert_reversible` à 7 paramètres, `unblock_wallet` révisée, `ops_issue_closing_reminders`, `ops_claim_deliveries`, `ops_finish_delivery`) ; rôle de base `cashless_notifier` ; droits dans `post-roles.sql` § 22, jamais de nom de rôle dans une migration
**Testing**: Jest (API : intégration sur base de lot, concurrence ; back-office : projets `server` et `ui`), pgTAP (`tests_14m_*.sql`), Playwright (axe, NFR-005), `tools/contract-stability` (stabilité, décision de base, `x-roles`), gardes de production (`production-refusals.spec.ts`)
**Target Platform**: navigateur de bureau (back-office), terminal (opérations `DEVICE`), API et processus Node sur Linux
**Project Type**: web (monorepo : `apps/back-office`, `apps/api`, `packages/contracts`, `packages/ledger-sql`)
**Performance Goals**: NFR-002 (rappel dans la cloche ≤ 5 min après échéance ; boucle de travailleur de 5 s), NFR-005 (listes < 1 s au p95)
**Constraints**: ajouts rétrocompatibles seulement, sauf `requestWalletUnblock` ; aucun faux en production (faux SMS, faux courrier, horloge des rappels) ; horloge de la base pour les rappels ; codes et secrets jamais journalisés
**Scale/Scope**: 19 opérations (+1 modifiée), 1 nouveau processus, 2 travailleurs, ~6 tables, ~12 écrans ou tuiles, 5 langues

## Charter Check

Aucune charte (`.kittify/charter/charter.yaml` absente) : vérification sautée. Règles du projet appliquées : écarts
soumis avant code (fait au plan), aucun faux en production, dette nommée (ADR + OP + test de borne + report PRD et
PROMPTS), revue post-fusion listant les écarts, relecture humaine des fichiers de droits, de secrets et d'authentification.

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-ecrans-restants-01M9EW0F/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/contract-additions.md
├── decisions/ (14 Decision Moments)
└── tasks.md, tasks/ (à venir, /spec-kitty.tasks)
```

### Source Code (repository root)

```
packages/contracts/openapi.yaml                       # ~21 opérations, x-roles de requestWalletUnblock
tools/contract-stability/{contract-baseline.json,x-roles/roles.json}
packages/ledger-sql/{migrations/0116_*.sql…,post-roles.sql § 22,tests/tests_14m_*.sql}
apps/api/src/
├── sale-reversal-requests/        # SUP-08 (terminal + personnel)
├── chargebacks/                   # OPE-14 (liste, rôle)
├── notifications/                 # COM-08 (lecture, marquage ; travailleur de rappels)
├── notifier/ + main.notifier.ts   # processus d'envoi (e-mail, SMS)
├── operator-settings/sms/         # PLT-09 (coffre SMS, port SmsSender, faux)
├── merchants/                     # MCH-07, MCH-08
├── anomalies/                     # ORG-15
├── organization/platform/         # PLT-01
├── audit/                         # COM-06
└── identity/cashier-access/       # ORG-12
apps/back-office/src/features/      # écrans ; components/ui/use-modal-focus.ts imposé
apps/api/test/**, apps/back-office/test/**
docs/{DECISIONS_ADR.md,POINTS_OUVERTS.md}, PRD.md, PROMPTS-A-ENVOYER.md
```

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Nouveau processus `notifier` | Envoi hors tenant avec le secret SMTP/SMS | Processus public : élargirait les droits du rôle applicatif sur toute la base (porteur) |
| Ajouts au contrat (19) | Écrans sans opération | Écrans réduits écartés par le porteur (« back-office complet ») |
| `assert_reversible` à 7 paramètres | Toutes les règles d'annulation restent en base | Contrôle dans l'API seule : affaiblirait la garde en base |

## Implementation Concern Map

### IC-01 — Contrat et gardes de stabilité

- **Purpose**: les 19 opérations et le changement de `x-roles` au contrat ; base de stabilité avec la décision du
  porteur ; `roles.json` ; types générés (TS, Dart) ; `mission-14m-strip.ts` et listes figées d'isolement.
- **Relevant requirements**: C-001, C-002, NFR-004
- **Affected surfaces**: `packages/contracts/**`, `tools/contract-stability/**`, `apps/api/test/unit/contracts/**`, `apps/api/test/support/mission-14m-operations.ts`, balayages `end-to-end/*-isolation.spec.ts`
- **Sequencing/depends-on**: none (premier lot ; fixe les schémas pour tous les autres)
- **Risks**: les balayages anciens attrapent les nouveaux chemins (leçon de la 14k) ; jest du back-office à relancer après l'ajout.

### IC-02 — Annulation hors délai (SUP-08)

- **Purpose**: table et fonctions de demande, mode `SUPERVISOR_REQUEST` de `assert_reversible`, attribution de
  l'annulation, refus automatique à la clôture ; opérations terminal et personnel ; validation réauthentifiée.
- **Relevant requirements**: FR-001 à FR-003, C-003, NFR-004
- **Affected surfaces**: `packages/ledger-sql/migrations/0116_*`, `post-roles.sql` § 22, `apps/api/src/sale-reversal-requests/`, `apps/api/src/reversals/`, tests de concurrence, pgTAP
- **Sequencing/depends-on**: IC-01
- **Risks**: fonction critique `assert_reversible` (signature, GRANT) ; deux superviseurs concurrents ; vente annulée pendant l'attente.

### IC-03 — Portefeuilles bloqués (OPE-14)

- **Purpose**: liste des portefeuilles bloqués ; `unblock_wallet` révisée (deux `OPERATOR_ADMIN`) ; rôle de l'action ;
  réauthentification sur la demande.
- **Relevant requirements**: FR-004, FR-005
- **Affected surfaces**: migration, `apps/api/src/chargebacks/`, tests d'approbation et pgTAP `tests_psp_topups.sql`, back-office `features/approvals/action-roles.ts`
- **Sequencing/depends-on**: IC-01
- **Risks**: tests figés sur `ORGANIZER_ADMIN` ; règles recopiées côté écran (test de dérive, IC-09).

### IC-04 — Rappels et notifications (COM-08)

- **Purpose**: tables des rappels et notifications ; `ops_issue_closing_reminders` (horloge de la base, `SKIP LOCKED`,
  escalade) dans le processus de maintenance ; lecture, nombre non lu et marquage lu ; cloche.
- **Relevant requirements**: FR-006, FR-007, NFR-002
- **Affected surfaces**: migration, `apps/api/src/notifications/`, `apps/api/src/processes/`, back-office (coque : cloche ; page COM-08)
- **Sequencing/depends-on**: IC-01
- **Risks**: cadence (bornes à la seconde) ; plusieurs instances ; aucune rafale d'arriérés.

### IC-05 — Envoi par e-mail et SMS, compte SMS (COM-08, PLT-09)

- **Purpose**: processus `notifier` et rôle `cashless_notifier` ; `MailSender.sendMessage` ; port `SmsSender`, faux et
  garde de production ; coffre SMS (AAD distincte) ; opérations du compte SMS (plateforme, réauthentification, essai
  vers le téléphone de l'appelant, limite en base).
- **Relevant requirements**: FR-008, FR-012, C-004, C-005
- **Affected surfaces**: `apps/api/src/notifier/`, `main.notifier.ts`, `operator-settings/{mail,sms}/`, `external-services/services.ts`, `processes/bootstrap.ts`, migration, `post-roles.sql`
- **Sequencing/depends-on**: IC-01, IC-04
- **Risks**: secret copié dans un second processus (écart) ; livraison au moins une fois ; anti-SSRF (URL fixe par fournisseur).

### IC-06 — Lectures et écrans du commerçant (MCH-06, MCH-07, MCH-08)

- **Purpose**: `listMerchantPayouts` (sans IBAN), `listMerchantAdmins` (nom et date) ; écrans du catalogue (existant),
  des versements et des administrateurs.
- **Relevant requirements**: FR-009 à FR-011
- **Affected surfaces**: `apps/api/src/merchants/`, `apps/back-office/src/features/merchant-*`
- **Sequencing/depends-on**: IC-01
- **Risks**: portée MERCHANT (404 neutre, pas 403) ; colonnes lues (aucun IBAN).

### IC-07 — Vues de la plateforme et de l'organisateur (PLT-01, ORG-15, COM-06)

- **Purpose**: `getPlatformOverview` (boucle par prestataire) ; `getEventSuspenseBalance` ; `listOperatorAuditEvents`
  (motif en en-tête, réauthentification, trace dans la chaîne du prestataire, libellé « Plateforme ») ; écrans.
- **Relevant requirements**: FR-013 à FR-015
- **Affected surfaces**: `apps/api/src/{organization/platform,anomalies,audit}/`, back-office `features/{platform-overview,anomalies,audit}`
- **Sequencing/depends-on**: IC-01
- **Risks**: lecture croisée (relecture humaine) ; motif hors URL ; performance de la boucle.

### IC-08 — Code d'activation du caissier (ORG-12)

- **Purpose**: `resendCashierAccess` (nom de l'ADR-286) : code de 8 chiffres, empreinte HMAC à clé dédiée, 72 h, route
  `transient`, réauthentification, `ORGANIZER_ADMIN` seul ; écran à affichage unique.
- **Relevant requirements**: FR-016, NFR-006
- **Affected surfaces**: migration (`cashier_activation_code`), `apps/api/src/identity/cashier-access/`, garde de démarrage (`CASHIER_CODE_HMAC_KEY`), back-office ORG-12
- **Sequencing/depends-on**: IC-01
- **Risks**: secret d'authentification ; aucune trace (journaux, audit, idempotence, navigateur).

### IC-09 — Restes de la 14k et transverses

- **Purpose**: test de dérive des règles recopiées (OP-N302), pagination complète, inventaire des champs étendu, garde
  du piège de focus, carte des écrans et menu, cinq langues, accessibilité, consignation (ADR, OP, reports).
- **Relevant requirements**: FR-018 à FR-022, NFR-001, NFR-003, NFR-005, C-002
- **Affected surfaces**: `apps/back-office/**`, `docs/**`, `PRD.md`, `PROMPTS-A-ENVOYER.md`
- **Sequencing/depends-on**: IC-02 à IC-08 pour la carte et les langues ; le reste en parallèle
- **Risks**: dérive des listes figées ; traductions juridiques (relecture native).

## Fichiers à faire relire par une personne (règle 4)

Migration(s) 0116+ et `post-roles.sql` § 22 (droits, `cashless_notifier`, `assert_reversible`, `unblock_wallet`) ;
`notifier` et coffre SMS ; `cashier-access` (code, empreinte, clé) ; lecture croisée de l'audit ; agrégats de la
plateforme ; contrat (`x-roles`, baseline).
