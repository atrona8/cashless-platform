# Implementation Plan: Back-office 14i : appels des stands, redevance, jours fermés

**Branch**: `feat/back-office-appels-redevance` (planification et fusion des lots ; empilée sur
`feat/back-office-ajouts-contrat`, PR vers `main` après la PR #48) | **Date**: 08/12/2026 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-appels-redevance-01M9ATR7/spec.md`

## Summary

Dix-neuf opérations ajoutées au contrat (7 appels, 9 redevance, 3 jours fermés), quatre tables nouvelles
(`stand_call`, `royalty_line`, `royalty_contest_delay`, `closed_day`) en migrations additives, et les écrans SUP-01
(complété), SUP-02, PLT-07, la vue redevance du prestataire et PLT-08. La redevance reste **sans écriture d'argent** :
la ligne naît au passage `CLOSED` de l'événement avec le montant de ses écritures, et suit le cycle à valider → à payer
→ payée, avec blocage et contestation. Décisions du porteur au plan : objet séparé de `payout`, rapproché en mission F
(R-01) ; première écriture du superviseur, son nom lu par le terminal (R-06) ; délai = durée maximale d'une
contestation, réglé par la plateforme dans une table dédiée (R-04) ; naissance au `CLOSED` (R-02).

## Technical Context

**Language/Version**: TypeScript 5 (strict) ; API NestJS 11 sur Node 24 ; back-office React 19.1, Next.js 15.5 ;
SQL PostgreSQL 17 (migrations 0112+)
**Primary Dependencies**: existantes seulement (NestJS, `pg`, TanStack Query, Testing Library) ; aucune dépendance
ajoutée — DIRECTIVE_051 sans objet
**Storage**: PostgreSQL 17 avec RLS (`tenant_isolation`) ; 4 tables nouvelles ; déclencheur sur `event` ; fonctions
`SECURITY DEFINER` ; droits en `post-roles.sql` section 20 et politiques nominatives de `cashless_platform`
**Testing**: Jest de l'API (intégration sur la base du lot), pgTAP (droits), matrice `x-roles`, balayages
d'isolement (`MISSION_14I_OPERATIONS`), `tools/contract-stability` ; Jest du back-office ; Playwright de démonstration
**Target Platform**: serveur Linux (API), terminal Android (API seulement, app en mission 12), navigateur d'ordinateur
et tablette (back-office)
**Project Type**: web (contrat + SQL + API + back-office)
**Performance Goals**: lectures < 300 ms p95 en local ; appel visible du superviseur < 10 s (rafraîchissement 5 s)
**Constraints**: contrat rétrocompatible soumis au porteur avant le code (C-001) ; migrations additives (C-002) ;
montant figé, aucune écriture d'argent (C-003, NFR-002) ; réauthentification des écritures de redevance (NFR-003) ;
hors périmètre : 404 identique à l'inexistant (NFR-001)
**Scale/Scope**: 19 opérations, 4 tables, ~5 écrans ; relais du back-office 123 → 139 opérations (les 16 opérations
du personnel ; les 3 du terminal n'y entrent pas)

## Charter Check

Pas de charte (`.kittify/charter/charter.md` absent). Règles de `CLAUDE.md` :
- **Règle 1 (écarts qui affaiblissent la sécurité)** : soumis au porteur avant le code et acceptés le 08/12/2026 —
  première écriture du `SUPERVISOR` (appels de son événement, événement non `CLOSED`) et nom montré au terminal ;
  droit nouveau de la plateforme sur une table par prestataire (délai de contestation) ; second chemin de « paiement »
  de la redevance sans écriture (risque de double paiement jusqu'à F). Renforcements (faits et consignés) : écritures
  refusées sur événement `CLOSED` ; terminal sans point de vente refusé.
- **Règle 2** : aucun faux nouveau ; les tests utilisent `TestTerminal`/faux existants déjà refusés en production
  (vérification ajoutée au lot API appels, C-006).
- **Règle 3** : ADR-328 (élargissements, objet séparé, écart avec ADR-297), points ouverts (rapprochement F,
  `INVOICED`, délai provisoire), test de borne par opération, report dans `PRD.md` et `PROMPTS-A-ENVOYER.md` (F, G).
- **Règle 4** : fichiers à faire relire par une personne : migrations 0112+, `post-roles.sql` section 20 et
  politiques plateforme, fonctions `SECURITY DEFINER`, déclencheur sur `event`, `contract-baseline.json`,
  `x-roles/roles.json`.

## Contradictions signalées

- Spec A-2 (« `INVOICED` sans écriture ») : fausse dans le code (R-03) ; spec amendée, plan fait foi.
- Spec A-5 (« réglé sur la fiche du prestataire ») : la cascade ne le permet pas à la plateforme ; table dédiée (R-04).
- ADR-297 (contestation qui laisse partir le versement, mode par partenaire) contre la spec (contestation qui suspend
  la validation) : la spec et la décision du porteur priment pour la redevance ; ADR-328 le consigne.
- ADR-295 (rappel automatique des fêtes variables) : remplacé par un bandeau (pas d'ordonnanceur ni de notification).

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-appels-redevance-01M9ATR7/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/api-additions.md      # 19 opérations, élargissements
├── decisions/                      # 5 DM specify + 4 DM plan
└── checklists/requirements.md
```

### Source Code (repository root)

```
packages/contracts/openapi.yaml                    # 19 chemins, schémas, x-roles
tools/contract-stability/{contract-baseline.json,x-roles/roles.json}
packages/ledger-sql/migrations/0112_stand_calls.sql, 0113_royalty_lines.sql, 0114_closed_days.sql
packages/ledger-sql/post-roles.sql                 # section 20 + politiques cashless_platform
packages/ledger-sql/tests/*14i*.sql                # pgTAP : droits, déclencheur, invariants
apps/api/src/stand-calls/                          # terminal + superviseur
apps/api/src/royalty/                              # lignes, actions, délai
apps/api/src/platform/closed-days/                 # calendrier
apps/api/src/audit/audit.service.ts                # AuditAction +11
apps/api/test/integration/{stand-calls,royalty,closed-days}/, support/mission-14i-operations.ts,
  end-to-end/backoffice-isolation-cases/*.cases.ts
apps/back-office/src/server/bff/operations.ts, src/lib/api/types.ts   # liste fermée
apps/back-office/src/features/{supervision,royalty,closed-days}/      # écrans
apps/back-office/src/lib/nav/screen-map.json       # SUP-01, SUP-02, PLT-07, PLT-08 « servi »
tools/demo-data/                                   # événement clôturé, appels, calendrier SN
docs/DECISIONS_ADR.md (ADR-328), docs/POINTS_OUVERTS.md
```

**Structure Decision**: un domaine = un module API (`stand-calls`, `royalty`, `platform/closed-days`) et une
migration ; écrans par profil dans `features/`.

## Implementation Concern Map

### IC-01 — Contrat et inscriptions

- **Purpose**: 19 opérations, schémas et énumérations ; base de stabilité (ADR-328) ; `roles.json` ; types générés
  (TS, Dart) ; `operation-roles.ts` ; `MISSION_14I_OPERATIONS` ; types du relais (`types.ts`, leçon de la 14h).
- **Relevant requirements**: C-001, FR-019
- **Affected surfaces**: `openapi.yaml`, `tools/contract-stability/**`, `packages/contracts/generated/**`,
  `apps/back-office/src/generated/operation-roles.ts`, `apps/back-office/src/lib/api/types.ts`, `apps/api/test/support`
- **Sequencing/depends-on**: none ; **soumis au porteur avant le code** (liste de `contracts/api-additions.md`)
- **Risks**: balayages des missions passées (aide de retrait comme `mission-14h-strip.ts`).

### IC-02 — Base : appels des stands

- **Purpose**: table `stand_call`, index unique partiel, fonctions `SECURITY DEFINER` de transition, droits, pgTAP.
- **Relevant requirements**: FR-001 à FR-006, FR-019, C-002, NFR-001
- **Affected surfaces**: `migrations/0112_stand_calls.sql`, `post-roles.sql` § 20, tests pgTAP
- **Sequencing/depends-on**: none
- **Risks**: concurrence prise/clôture (verrou de ligne) ; relecture humaine.

### IC-03 — Base : redevance et jours fermés

- **Purpose**: `royalty_line` + déclencheur `CLOSED` + garde des montants ; `royalty_contest_delay` ; `closed_day` ;
  politiques `cashless_platform` (lecture et écriture bornées) ; pgTAP.
- **Relevant requirements**: FR-008 à FR-017, C-002, C-003, NFR-002
- **Affected surfaces**: `migrations/0113_royalty_lines.sql`, `0114_closed_days.sql`, `post-roles.sql` § 20
- **Sequencing/depends-on**: none
- **Risks**: déclencheur sur `event` (toute voie de clôture), rôle plateforme sans accès à `event` (copie des noms).

### IC-04 — API : appels (terminal et superviseur)

- **Purpose**: 7 opérations ; `@DeviceAuth` + contexte ; borne `SUPERVISOR`/`EVENT` ; conflit nommé ; audit.
- **Relevant requirements**: FR-001 à FR-006, FR-019, NFR-001, C-006
- **Affected surfaces**: `apps/api/src/stand-calls/**`, tests d'intégration, cas d'isolement
- **Sequencing/depends-on**: IC-01, IC-02

### IC-05 — API : redevance

- **Purpose**: 9 opérations ; échéance calculée à la lecture ; réauthentification ; audit ; aucune écriture au grand
  livre (test qui compte les écritures) ; lecture plateforme par le rôle `cashless_platform`.
- **Relevant requirements**: FR-008 à FR-014, NFR-002, NFR-003, C-003, C-005
- **Affected surfaces**: `apps/api/src/royalty/**`, tests
- **Sequencing/depends-on**: IC-01, IC-03

### IC-06 — API : jours fermés

- **Purpose**: 3 opérations plateforme ; liste ISO 3166 ; doublons 409 ; audit.
- **Relevant requirements**: FR-016, FR-017
- **Affected surfaces**: `apps/api/src/platform/closed-days/**`, tests
- **Sequencing/depends-on**: IC-01, IC-03

### IC-07 — Back-office : supervision

- **Purpose**: SUP-01 avec appels en tête (rafraîchissement 5 s), SUP-02 (prendre, clore, raccourcis SUP-04/SUP-07) ;
  lisibilité terrain (NFR-005) ; cinq langues.
- **Relevant requirements**: FR-004 à FR-007, NFR-004, NFR-005
- **Affected surfaces**: `apps/back-office/src/features/supervision/**`, relais, `screen-map.json`
- **Sequencing/depends-on**: IC-01 (types) ; IC-04 pour l'essai réel

### IC-08 — Back-office : redevance et jours fermés

- **Purpose**: PLT-07 (onglets par état, valider, bloquer, débloquer, examiner, délai par prestataire, bandeau
  « rapprochement en mission F »), vue du prestataire (confirmer, contester), PLT-08 (calendrier, bandeau de l'année).
- **Relevant requirements**: FR-015, FR-018, NFR-003
- **Affected surfaces**: `apps/back-office/src/features/{royalty,closed-days}/**`, relais, `screen-map.json`
- **Sequencing/depends-on**: IC-01 ; IC-05, IC-06 pour l'essai réel

### IC-09 — Consignation, démonstration, clôture

- **Purpose**: ADR-328, points ouverts (rapprochement F, `INVOICED`, délai provisoire), report dans `PRD.md` et
  `PROMPTS-A-ENVOYER.md` (F, G) ; données de démonstration ; carte des écrans regénérée ; batterie complète.
- **Relevant requirements**: SC-001 à SC-004, règle 3 de `CLAUDE.md`
- **Affected surfaces**: `docs/**`, `tools/demo-data/**`, `docs/maquettes-backoffice-v2/carte-ecrans.md`
- **Sequencing/depends-on**: IC-04 à IC-08
