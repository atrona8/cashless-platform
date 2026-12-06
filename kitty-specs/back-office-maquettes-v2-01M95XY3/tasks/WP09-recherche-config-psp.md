---
work_package_id: WP09
title: Recherche, identification, configuration, PSP
dependencies: [WP02]
requirement_refs:
- FR-007
- FR-008
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: 42961bc351f839672b2391ae073782eb9504c9b0
created_at: '2026-12-06T16:34:09.858029+00:00'
subtasks: [T038, T039, T040, T041]
phase: Phase 3 - Coque et écrans
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/config/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/search/**
- apps/back-office/src/features/kyc/**
- apps/back-office/src/features/config/**
- apps/back-office/src/features/psp/**
- apps/back-office/src/app/[locale]/(staff)/search/**
- apps/back-office/src/app/[locale]/(staff)/config/**
- apps/back-office/src/app/[locale]/(staff)/psp/**
- apps/back-office/test/ui/search/**
- apps/back-office/test/ui/kyc/**
- apps/back-office/test/ui/config/**
- apps/back-office/test/ui/psp/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP09 — Recherche, identification, configuration, PSP

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §3, §4 et §8 ; `<M>/spec.md` : US2, FR-007, FR-008, FR-010, FR-019 ;
- PNG : `ORG-04.png` (réglages, onglets et formulaire), `OPE-07.png` (réglages des événements), `OPE-05.png`
  (formulaire), `PLT-04.png` (choix exclusif en cartes) ; `styles.css` : `.form`, `.f`, `.hint`, `.radio`, `.tabs` ;
- code : `<A>/src/features/{search,kyc,config,psp}/*`, pages `search`, `config` et `psp`, tests
  `<A>/test/ui/{search,kyc,config,psp}/*`.

## Objective

Appliquer l'apparence des maquettes à la recherche (bracelet, téléphone, portefeuille), à l'identification d'un
festivalier, à la configuration à trois niveaux (table préremplie, aperçu des différences, publication) et aux
configurations PSP (brouillon, demande d'activation ou de suspension). Ces écrans n'ont pas toujours d'équivalent
exact dans les maquettes : ils sont marqués « hors maquette » dans la carte (WP03). On leur applique les mêmes
composants, sans inventer de mise en page.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP02 : `merge-deps.sh`, puis `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T038 — Recherche et identification

- `search-screen.tsx`, `media-search.tsx`, `customer-search.tsx`, `wallet-search.tsx` et `wallet-view.tsx` :
  - `PageHeader` ;
  - recherches en `Card` avec champ et bouton (icône `search`) ;
  - résultats en `ListRow` ou tableau ;
  - portefeuille en `KeyFigures` pour les soldes **déjà lus** (`Uv` ou `Money figures`) et `KeyValueList`.
- **Données personnelles** : le téléphone et l'identité affichés aujourd'hui restent affichés de la même façon
  (masquage compris s'il existe). Aucune donnée ajoutée, et rien dans l'URL qui n'y soit déjà.
- `kyc-panel.tsx` et `kyc-form.tsx` : carte « Identification », formulaire en champs `.f` (étiquette au-dessus, aide
  en `ink3`) ; révocation par demande à deux inchangée. `use-kyc-write.ts` : aucun changement.

## Subtask T039 — Configuration

- `config-home.tsx` : `PageHeader`, puis un choix du niveau en cartes (`ListRow` ou `.radio` en cartes), seulement
  pour les niveaux permis (logique de `levels.ts` inchangée).
- `config-level.tsx`, `settings-table.tsx` et `diff-preview.tsx` :
  - table de réglages restylée : nom, valeur en vigueur, nouvelle valeur, unité en `ink3` ;
  - refus du serveur affiché sous le réglage concerné (comportement inchangé) ;
  - aperçu des différences en tableau à deux colonnes (avant, après), valeurs modifiées en `font-semibold` ;
  - bandeau `warn` si une autre version a été publiée depuis l'ouverture (comportement inchangé).
- `diff.ts`, `rows.ts`, `use-publish.ts` et `levels.ts` : **aucun changement**.

## Subtask T040 — PSP

- `psp-home.tsx`, `psp-list.tsx` et `psp-detail.tsx` : `PageHeader`, tableau avec fournisseur, état en mot coloré
  (brouillon `neutral`, actif `ok`, suspendu `warn`) et date ; détail en `KeyValueList`. Les secrets ou identifiants
  sensibles éventuels gardent exactement l'affichage actuel (masqués s'ils le sont).
- `create-psp-dialog.tsx` et `change-request-dialog.tsx` : classes seulement. La demande d'activation reste une
  demande à deux (`202`).

## Subtask T041 — Tests

- Mets à jour `search.test.tsx`, `kyc.test.tsx`, `config.test.tsx` et `psp.test.tsx` pour la structure et le format
  seulement. `diff.test.ts` est inchangé. Aucun cas de comportement retiré : refus par réglage, conflit de version,
  demande à deux, droits, réauthentification.
- Un cas par écran : rendu sans attribut `style`.
- Messages fr et en ajoutés ; `i18n-keys` vert.

## Points de sécurité

- Les données personnelles (téléphone, identité) et les éléments de configuration PSP gardent exactement leur niveau
  d'exposition actuel. Toute envie d'en montrer plus se signale au porteur (règle 1).
- La logique de publication et de différence est intouchable.

## Definition of Done

- `typecheck`, `jest test/ui/search test/ui/kyc test/ui/config test/ui/psp` et `eslint` propres.
- Note du lot : écrans sans équivalent dans les maquettes et choix de mise en page retenus.

## Ce que le relecteur doit casser

- Un diff dans `diff.ts`, `rows.ts`, `use-publish.ts`, `levels.ts` ou `use-kyc-write.ts`.
- Une donnée personnelle ou un identifiant PSP plus exposé qu'avant.
- Un refus du serveur qui n'apparaît plus sous son réglage.
- Un niveau de configuration proposé à un rôle qui ne l'avait pas.
