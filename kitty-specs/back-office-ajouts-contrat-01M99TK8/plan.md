# Implementation Plan: Back-office, lectures et droits pour les écrans manquants (14h)

**Branch**: `feat/back-office-ajouts-contrat` (planification et fusion des lots ; PR vers `main`) | **Date**: 08/12/2026 |
**Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-ajouts-contrat-01M99TK8/spec.md`

## Summary

Quatre lectures ajoutées au contrat (événements du commerçant, vendeurs bloqués d'un événement, journal d'audit,
réglages d'identité de la plateforme) et un seul élargissement de droit (`listDevices`, `getDevice` au `SUPERVISOR`,
borné à l'événement de son rattachement). L'API sert ces lectures avec les rôles de base existants : **aucune
migration, aucun droit de la base modifié** (vérifié au plan, voir research R2 à R4). Le back-office ajoute les écrans
MCH-01, MCH-07, SUP-01, SUP-03, SUP-04, SUP-07, COM-06, COM-07, PLT-09 et débloque MCH-02 pour le commerçant.
Décision du porteur au plan (DM `01M99W4RCQD91JYKEYFFJ2E096`) : la plateforme ne lit que les lignes d'audit de la
plateforme ; la lecture croisée des prestataires attend la mission P.

## Technical Context

**Language/Version**: TypeScript 5 (strict) ; API NestJS 11 sur Node 24 ; back-office React 19.1, Next.js 15.5
**Primary Dependencies**: existantes seulement (NestJS, `pg`, TanStack Query, Testing Library) ; aucune dépendance
ajoutée — DIRECTIVE_051 sans objet
**Storage**: PostgreSQL 17 avec RLS ; tables lues : `participation`, `event`, `vendor_public` (vue), `audit_log`,
`device`, `role_assignment` ; **aucune migration**
**Testing**: Jest de l'API (intégration sur la base du lot, `PGDATABASE=cashless_wpXX`), matrice `x-roles`
(`x-roles-matrix.spec.ts` + cas), balayages d'isolement, outils `tools/contract-stability` ; Jest du back-office
(relais simulé) ; Playwright de démonstration pour les temps d'écran
**Target Platform**: serveur Linux (API), navigateur d'ordinateur 1440 × 900 (back-office)
**Project Type**: web (contrat + API + back-office)
**Performance Goals**: lectures nouvelles < 300 ms p95 en local ; écrans < 2 s p95 (NFR-003)
**Constraints**: contrat rétrocompatible (C-001) ; un seul `x-roles` élargi (C-002) ; aucune écriture (C-003) ; aucun
secret dans les réponses (NFR-002) ; hors périmètre : 404 identique à l'inexistant (NFR-001)
**Scale/Scope**: 4 opérations nouvelles + 2 élargies, ~10 écrans, relais 119 → 123 opérations

## Charter Check

Pas de charte (`.kittify/charter/charter.md` absent). Règles de `CLAUDE.md` :
- Règle 1 : deux écarts potentiels soumis au porteur et tranchés **sans affaiblir la sécurité** — superviseur en
  lecture seule sur les vendeurs bloqués (DM specify) ; plateforme limitée à ses lignes d'audit (DM plan). Le seul
  élargissement retenu (`SUPERVISOR` sur `listDevices`/`getDevice`, lecture, borné à l'événement) est une décision
  du porteur du 08/12/2026 ; il reçoit ADR, point ouvert « suivi » et test de borne (règle 3).
- Règle 2 : sans objet (aucun faux nouveau).
- Règle 4 : aucun fichier de droits de la base touché ; à relire par une personne quand même : la garde de périmètre
  du superviseur (`deviceScope` et la lecture des vendeurs bloqués) et la sélection du rôle de base pour l'audit de la
  plateforme.

## Contradictions signalées

- `spec.md` FR-005 prévoit « l'heure du blocage » : `vendor.locked_at` est retiré au rôle applicatif (0031, WP07). Le
  plan la lit dans `audit_log` (action `VENDOR_LOCKED`, déjà lisible par le rôle applicatif dans son prestataire) ;
  absente → « heure inconnue ». Aucun droit élargi.
- `spec.md` FR-007 et US3 disent « la plateforme voit tout » : remplacé par la décision du plan (lignes de la
  plateforme seulement) ; la spec reste la référence de l'intention, ce plan fait foi sur la portée.

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-ajouts-contrat-01M99TK8/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/api-additions.md      # 4 opérations nouvelles + 2 x-roles élargis
└── checklists/requirements.md
```

### Source Code (repository root)

```
packages/contracts/openapi.yaml                  # 4 chemins, schémas, x-roles (+SUPERVISOR sur 2)
tools/contract-stability/contract-baseline.json  # admitted_additions + décision du porteur
apps/api/src/merchants/merchant-events.*         # listMerchantEvents
apps/api/src/devices/admin/device-admin.service.ts   # deviceScope : périmètre EVENT du SUPERVISOR
apps/api/src/vendors/blocked-vendors.*           # listEventBlockedVendors
apps/api/src/audit/audit-read.*                  # listAuditEvents (rôle applicatif ou plateforme)
apps/api/src/platform/identity-settings.*        # getPlatformIdentitySettings
apps/api/test/integration/**                     # isolement, x-roles, aucun secret
apps/back-office/src/server/bff/operations.ts    # +4 opérations (liste fermée 123)
apps/back-office/src/features/{merchant,supervision,audit,account,platform}/  # écrans
apps/back-office/src/lib/nav/screen-map.json     # 10 écrans reclassés
docs/DECISIONS_ADR.md, docs/POINTS_OUVERTS.md    # ADR de l'élargissement, manques nommés
```

**Structure Decision**: une opération = un module API proche de son domaine ; écrans du back-office par profil.

## Implementation Concern Map

### IC-01 — Contrat et inscriptions

- **Purpose**: ajouter 4 opérations, élargir 2 `x-roles`, inscrire la base de stabilité, régénérer types et rôles.
- **Relevant requirements**: C-001, C-002, SC-004, NFR-005
- **Affected surfaces**: `openapi.yaml`, `contract-baseline.json`, `x-roles/roles.json`, `packages/contracts/generated/**`,
  Dart, `apps/back-office/src/generated/operation-roles.ts`, cas de la matrice `x-roles`
- **Sequencing/depends-on**: none
- **Risks**: tests de contrat figés des missions passées (aide de retrait comme `mission-14f-strip.ts`).

### IC-02 — API : événements du commerçant

- **Purpose**: `listMerchantEvents` ; vérifier que `listEventSales` et `getPartyStatement` bornent déjà le commerçant.
- **Relevant requirements**: FR-001, FR-002, NFR-001, NFR-003
- **Sequencing/depends-on**: IC-01
- **Risks**: commerçant rattaché à plusieurs commerçants ; événement hors participation → 404.

### IC-03 — API : superviseur

- **Purpose**: périmètre `EVENT` du `SUPERVISOR` dans `deviceScope` (liste et détail) ; `listEventBlockedVendors`.
- **Relevant requirements**: FR-004, FR-005, NFR-001, NFR-002, C-002, C-003
- **Sequencing/depends-on**: IC-01
- **Risks**: fuite d'un terminal d'un autre événement ; écritures sur terminal restant interdites au superviseur.

### IC-04 — API : journal d'audit

- **Purpose**: `listAuditEvents` paginé et filtré ; prestataire par le rôle applicatif (RLS), plateforme par le rôle
  de la plateforme (lignes `operator_id IS NULL`) ; aucune colonne de chaîne (`prev_hash`, `row_hash`).
- **Relevant requirements**: FR-007, NFR-001, NFR-002, NFR-005
- **Sequencing/depends-on**: IC-01
- **Risks**: choix du rôle de base selon le rôle de la personne (à relire par une personne).

### IC-05 — API : réglages d'identité

- **Purpose**: `getPlatformIdentitySettings` depuis la configuration chargée, liste fermée de champs sans secret.
- **Relevant requirements**: FR-010, NFR-002
- **Sequencing/depends-on**: IC-01

### IC-06 — Back-office : commerçant

- **Purpose**: « Mes événements », tableau de bord MCH-01, ventes MCH-02 depuis la liste, relevé MCH-07 ; relais +1.
- **Relevant requirements**: FR-001, FR-002, FR-003, NFR-004
- **Sequencing/depends-on**: IC-01 (types, relais) ; IC-02 pour l'essai de bout en bout

### IC-07 — Back-office : superviseur

- **Purpose**: poste SUP-01, terminaux SUP-03/SUP-04 en lecture (sans boutons d'écriture), vendeurs bloqués SUP-07 ;
  relais +1.
- **Relevant requirements**: FR-004, FR-005, FR-006
- **Sequencing/depends-on**: IC-01

### IC-08 — Back-office : audit, Mon compte, identité

- **Purpose**: COM-06 (filtres, pages, export CSV avec les aides de la 14g), COM-07 (profil, rôles, liens vers la
  console de compte `<issuer>/account`), PLT-09 ; relais +2.
- **Relevant requirements**: FR-007, FR-008, FR-009, FR-010
- **Sequencing/depends-on**: IC-01

### IC-09 — Carte des écrans, consignation, clôture

- **Purpose**: 10 écrans reclassés, carte régénérée ; ADR de l'élargissement superviseur et du choix d'audit ;
  POINTS_OUVERTS (lecture croisée de l'audit → mission P ; compte SMS par prestataire absent ; MCH-06, MCH-08, SUP-08) ;
  test qui échoue si un autre `x-roles` s'élargit.
- **Relevant requirements**: FR-011, C-004, C-005, SC-002
- **Sequencing/depends-on**: IC-02 à IC-08
