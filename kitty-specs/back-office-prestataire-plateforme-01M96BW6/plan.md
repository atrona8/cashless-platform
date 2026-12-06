# Implementation Plan: Back-office, écrans du prestataire et de la plateforme

**Branch**: `feat/back-office-prestataire` (base et cible) | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md`

## Summary

Servir dans le back-office (pile et apparence de la 14b et de la 14c) les écrans de gestion du réseau : prestataires,
contrats plateforme–prestataire, profils de législation, organisateurs, contrats prestataire–organisateur, clés des
bracelets et position de trésorerie, sur les seules opérations existantes du contrat. Le relais est étendu de 22
opérations (liste fermée, bornes de tests relevées, type de paramètre entier strict pour `key_index`). Les écritures
passent par le mécanisme d'écriture unique et la réauthentification récente de la 14b ; les écritures soumises à deux
personnes (`202`) s'affichent « en attente » avec un lien vers la demande, sur le modèle existant de la configuration
PSP. La carte des écrans est reclassée, ce qui dégrise les entrées de la barre.

**Décisions** : DM-01M96BX8AH8ZA10XAPEC3FJDES (PLT-01 réduit à la trésorerie), DM-01M96BXFN1F1WH75Y6MF81KP61 (`rules` en
lecture), DM-01M96C7SVVQ4JAJ0MS81D74HAB (créations directes incluses : premiers contrats, nouveau pays).

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19.1, Next.js 15.5 App Router (back-office existant)
**Primary Dependencies**: aucune ajoutée (C-002) ; existantes : Next.js, Tailwind 4.3, TanStack Query, Testing Library,
Playwright 1.65 ; `@cashless/contracts` (types générés du contrat)
**Storage**: N/A (aucune donnée locale ; sessions inchangées)
**Testing**: Jest + Testing Library (`apps/back-office/test/ui/`, relais simulé par `jest.mock('@/lib/api/bff-client')`,
`useWrite` réel) ; tests serveur du relais (`apps/back-office/test/server/bff/`) ; test de consignation de l'API pour
les OP ajoutés ; captures Playwright en fin de mission (comptes `plateforme.demo`, `presta.demo`)
**Target Platform**: navigateur d'ordinateur, 1440 × 900
**Project Type**: web (`apps/back-office`)
**Performance Goals**: listes paginées du contrat (`cursor`, `limit`), aucun chargement complet ; aucune requête de plus
que l'écran n'en affiche
**Constraints**: contrat inchangé (C-001) ; relais = liste fermée, +22 exactement ; aucune clé ni secret affiché ;
`rules` jamais saisi ; aucun style en ligne (CSP) ; écritures par `useWrite` et réauthentification récente
**Scale/Scope**: 11 écrans des maquettes (PLT-01 à PLT-06, OPE-02 à OPE-05, OPE-08), 10 routes, 23 opérations (22 nouvelles
au relais)

## Charter Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Charte Spec Kitty absente : règles du projet appliquées.

| Règle du projet | État |
|---|---|
| Sécurité, règle du 13/10/2026 | Élargissement **nécessaire** du relais (22 opérations du contrat, `x-roles` inchangés, API seule juge) : décrit dans le besoin et la spécification, accepté par le porteur (PROMPTS 14d), borné par test ; type entier strict = restriction |
| Aucun faux en production | Sans objet |
| Contrat stable (05/11/2026) | Respectée : aucune opération ajoutée au contrat |
| Pile (ADR-78) | Aucune dépendance |
| Relecture humaine (règle 4) | `src/server/bff/operations.ts`, `src/server/bff/validate.ts`, écrans des clés des bracelets |

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-prestataire-plateforme-01M96BW6/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/bff-operations.md      # les 23 opérations : méthode, chemin, paramètres, écriture, x-roles, réponse à deux
└── checklists/requirements.md
```

### Source Code (repository root)

```
apps/back-office/
├── src/server/bff/operations.ts, validate.ts           # +22 opérations ; paramètre entier strict
├── src/app/[locale]/(staff)/platform/page.tsx          # PLT-01
├── src/app/[locale]/(staff)/operators/**               # PLT-02, PLT-03 (+ PLT-04 en fenêtre)
├── src/app/[locale]/(staff)/jurisdictions/**           # PLT-05 (+ PLT-06 en fenêtre)
├── src/app/[locale]/(staff)/organizers/**              # OPE-02, OPE-03, OPE-04 (+ OPE-05 en fenêtre)
├── src/app/[locale]/(staff)/tag-keys/**                # OPE-08
├── src/features/{platform,operators,jurisdictions,organizers,tag-keys}/**
├── src/features/contracts/**                           # liste des versions et formulaire de version, partagés
├── src/lib/nav/screen-map.json                         # reclassement des 11 écrans
└── test/ui/{platform,operators,jurisdictions,organizers,tag-keys,contracts}/**, test/server/bff/**
docs/maquettes-backoffice-v2/carte-ecrans.md            # régénérée
```

**Structure Decision**: une fonctionnalité par famille d'écrans, plus `features/contracts` partagé par les deux types de
contrat (même schéma `ContractVersionCreate`).

## Implementation Concern Map

### IC-01 — Relais étendu et borné
- **Purpose**: relayer les 22 opérations nouvelles, et rien d'autre.
- **Relevant requirements**: FR-013, NFR-001, NFR-003, C-001, C-004
- **Affected surfaces**: `src/server/bff/operations.ts`, `src/server/bff/validate.ts`, `test/server/bff/**`
- **Sequencing/depends-on**: none
- **Risks**: paramètre `key_index` accepté trop largement (signe, espaces, notation) ; écriture déclarée sans garde ;
  corps `none` pour rotation et retrait (aucun corps au contrat).

### IC-02 — Contrats partagés
- **Purpose**: liste des versions d'un contrat, création du premier contrat, formulaire de nouvelle version (prérempli,
  date d'effet, listes fermées), réponse `202` lisible.
- **Relevant requirements**: FR-004, FR-007, FR-015, FR-017
- **Affected surfaces**: `src/features/contracts/**`, `test/ui/contracts/**`
- **Sequencing/depends-on**: IC-01 (types et noms d'opérations)
- **Risks**: afficher une version comme faite avant exécution ; énumérés libres au lieu des valeurs du contrat.

### IC-03 — Plateforme : trésorerie et prestataires
- **Relevant requirements**: FR-001, FR-002, FR-003, FR-012
- **Affected surfaces**: `features/platform`, `features/operators`, routes `platform`, `operators`
- **Sequencing/depends-on**: IC-01, IC-02

### IC-04 — Profils de législation
- **Relevant requirements**: FR-008, FR-009, FR-018, C-005
- **Affected surfaces**: `features/jurisdictions`, route `jurisdictions`
- **Sequencing/depends-on**: IC-01
- **Risks**: `rules` modifiable par un détour ; seuils en unités mineures mal formatés.

### IC-05 — Organisateurs du prestataire
- **Relevant requirements**: FR-005, FR-006, FR-007, FR-017
- **Affected surfaces**: `features/organizers`, route `organizers`
- **Sequencing/depends-on**: IC-01, IC-02

### IC-06 — Clés des bracelets
- **Relevant requirements**: FR-010, FR-011, NFR-002
- **Affected surfaces**: `features/tag-keys`, route `tag-keys`
- **Sequencing/depends-on**: IC-01
- **Risks**: valeur secrète affichée ou journalisée ; retrait sans avertissement préalable ; travail présenté comme
  terminé alors qu'il attend une seconde personne.

### IC-07 — Carte, barre, captures, consignation
- **Relevant requirements**: FR-014, FR-016, SC-004, NFR-005, NFR-006
- **Affected surfaces**: `src/lib/nav/screen-map.json`, `carte-ecrans.md`, `e2e/demo/captures.spec.ts`, ADR et OP
- **Sequencing/depends-on**: IC-03 à IC-06
- **Risks**: entrée dégrisée vers une route absente ; test de consignation des OP à relever (borne).
