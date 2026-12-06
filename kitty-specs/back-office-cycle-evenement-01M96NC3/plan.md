# Implementation Plan: Back-office, cycle de l'événement de l'organisateur

**Branch**: `feat/back-office-evenement` (planification et fusion) | **Date**: 06/12/2026 |
**Spec**: `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md`

## Summary

Écrans de l'organisateur pour le cycle de l'événement (création par assistant, vue d'ensemble, réglages par onglets
dont l'app festivalier, politique hors ligne, clôture étape par étape) sur les opérations déjà au contrat, et libellé
« Nom · identifiant abrégé » dans tout le back-office. Le relais est étendu de 14 opérations exactement. Décisions de
l'entretien : spec (4 DM, voir `spec.md`) ; plan : DM `01M96P50HQR9Q4T99ACWB6HZTA`, noms des personnes affichés
quand le rôle peut déjà lister le personnel.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19.1, Next.js 15.5 App Router (back-office existant)
**Primary Dependencies**: aucune ajoutée (C-003) ; existantes : Next.js, Tailwind 4.3, TanStack Query 5, Testing
Library, Playwright 1.65 ; `@cashless/contracts` (types générés du contrat)
**Storage**: N/A (cache mémoire de TanStack Query pour les noms ; rien dans le stockage du navigateur)
**Testing**: Jest + Testing Library (`apps/back-office/test/ui/`, relais simulé par `jest.mock('@/lib/api/bff-client')`,
`useWrite` réel) ; tests serveur du relais (`apps/back-office/test/server/bff/`) ; test de consignation de l'API pour
les OP ajoutés ; captures Playwright en fin de mission (compte `orga.demo`)
**Target Platform**: navigateur d'ordinateur, 1440 × 900
**Project Type**: web (`apps/back-office`)
**Performance Goals**: un appel de lecture de nom par objet et par page (cache partagé), page de 50 objets distincts
utilisable en moins de 2 s (NFR-004) ; aucune requête de plus que l'écran n'en affiche
**Constraints**: contrat inchangé (C-001) ; `x-roles` inchangés (C-002) ; relais = liste fermée, +14 exactement ;
aucun style en ligne (CSP) ; écritures par `useWrite` et réauthentification récente ; aucune lecture de nom vers une
opération refusée au rôle (NFR-003)
**Scale/Scope**: 7 écrans des maquettes (ORG-01 à ORG-05, ORG-17, ORG-20) ; 14 opérations nouvelles au relais ;
libellés repris dans environ 43 fichiers d'écran existants

## Charter Check

Charte absente (`.kittify/charter/` inexistant) : contrôle sauté. Règles du projet appliquées à la place
(`CLAUDE.md`) : écarts de sécurité soumis au porteur avant code, dette nommée (OP et ADR), fichiers à faire relire par
une personne (liste du relais, écrans de clôture, résolveur de noms).

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-cycle-evenement-01M96NC3/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/bff-operations.md     # les 14 opérations ajoutées au relais, rôles et réponses
└── decisions/                      # DM de l'entretien
```

### Source Code (repository root)

```
apps/back-office/
├── src/server/bff/operations.ts, validate.ts     # +14 opérations (IC-01)
├── src/components/object-label.tsx               # libellé « Nom · id » (IC-02)
├── src/lib/names/                                # table type → opération, résolveur, cache (IC-02)
├── src/features/events/                          # création, vue d'ensemble, réglages, hors ligne, clôture (IC-04..07)
├── src/app/[locale]/(staff)/events/**            # routes (IC-04..07)
├── src/features/**, src/app/**                   # écrans existants : libellés repris (IC-03)
├── src/lib/nav/screen-map.json, nav-model.ts     # carte et barre (IC-08)
├── e2e/demo/captures.spec.ts                     # captures (IC-08)
└── test/{server/bff,ui/**}
```

## Implementation Concern Map

### IC-01 — Relais étendu et borné

Ajouter à la liste fermée : `createEvent`, `updateEvent`, `getEventStatusConditions`, `getEventOfflineRisk`,
`getEventOfflinePolicy`, `setEventOfflinePolicy`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy`,
`listEventClosingSteps`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus`, `getMerchant`,
`listUsers`. Paramètres de chemin validés comme les existants ; paramètre `step` validé contre l'énumération du
contrat. Test de borne relevé (73 → 87) ; vérification par script que chaque ajout correspond au contrat.
Transmission `upstream` : `updateEvent` (`PATCH`), `setEventOfflinePolicy` et `setDeviceOfflinePolicy` (`PUT`) restent
reçues par `POST` du navigateur ; `upstream?: 'PATCH' | 'PUT'` n'est lu que par `api-client.ts` ; `route.ts` n'exporte ni
`PATCH` ni `PUT` (testé). Décision du porteur : DM `01M96Q6DP6BM1B8CWQP53D31DD` (voir `research.md` R7). Fichiers à
faire relire par une personne : `operations.ts`, `validate.ts`, `api-client.ts`.

### IC-02 — Libellé d'objet et résolveur de noms

Composant `ObjectLabel` (type, id) : « Nom · 8 caractères », identifiant complet en `title` et bouton copier ; table
fixe type → opération de lecture et champ du nom ; garde `can(operation)` avant tout appel ; cache TanStack Query par
(type, id), dédoublonné ; repli identifiant seul si droit absent, erreur ou nom vide. Personnes : `listUsers` (DM
plan), nom d'affichage seulement, jamais e-mail ni téléphone. Tests : un cas par rôle de démonstration prouvant
qu'aucune opération refusée n'est appelée (NFR-003).

### IC-03 — Reprise des libellés dans les écrans existants

Remplacer l'affichage brut des identifiants par `ObjectLabel` dans les écrans des missions 14b à 14d (liste établie à
la tâche par recherche). Aucune autre modification de ces écrans ; tests existants adaptés au seul sélecteur.

### IC-04 — Mes événements, assistant de création, vue d'ensemble

Action « Nouvel événement » (ORG-01) réservée à l'organisateur, la liste et la fiche existantes restant accessibles aux
rôles qui les ont ; assistant en étapes (obligatoires puis facultatifs),
listes de choix par lectures déjà permises (profils de législation, contrats de l'organisateur) ; `useWrite`, clé
stable, refus sous le champ, fiche ouverte sur `201`. Vue d'ensemble (ORG-03) : cartes indépendantes (conditions,
soldes restants, risque hors ligne, anomalies ouvertes, terminaux), valeurs de l'API seulement, une erreur par carte.

### IC-05 — Réglages par onglets et app festivalier

ORG-04 et ORG-20 : onglets à partir de `getResolvedEventConfig` ; envoi `updateEvent` des seules valeurs changées, avec
les clés de l'organisateur seulement (règles par rôle : `interfaces.md` §3 bis) ;
`200` → valeurs relues ; `202` → bandeau « en attente » avec lien vers la demande ; `409` → recharger.

### IC-06 — Politique hors ligne

ORG-05 : lecture et modification au niveau de l'événement et d'un terminal (héritage affiché) ; `422` sous le champ.

### IC-07 — Clôture et transitions

ORG-17 : piste des étapes (`listEventClosingSteps`) ; aperçu obligatoire (`previewEventClosingStep`) avant que
l'exécution soit proposée ; exécution confirmée (`executeEventClosingStep`, réauthentification) ; `409` → condition
manquante nommée (`getEventStatusConditions`) ; transitions d'état (`transitionEventStatus`, `202` en attente). Fichier
à faire relire par une personne.

### IC-08 — Barre, carte, captures, consignation

Entrées de la barre de l'organisateur actives ; carte des écrans reclassée ; parcours de captures étendu au compte
`orga.demo` (lecture seule) ; ADR et OP pour chaque reste réel ; borne de `consignation.spec.ts` relevée si besoin.

## Risques

- Résolution des personnes par `listUsers` (liste paginée, pas de lecture unitaire) : chargement de la liste en cache
  une fois par page, limite de pages ; au-delà, identifiant seul (recherche, voir `research.md`).
- Reprise des libellés dans 43 fichiers : risque de régression visuelle ; tests existants adaptés au seul sélecteur.
- Clôture irréversible : aperçu imposé à l'écran, l'API restant seule juge des conditions.
