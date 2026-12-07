---
work_package_id: WP06
title: Événements, piste des six étapes, ventes
dependencies: [WP02]
requirement_refs:
- FR-012
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: 431b4817b313a23ff7a279cc214f558ebc21e721
created_at: '2026-12-06T16:19:11.610004+00:00'
subtasks: [T027, T028, T029, T030]
phase: Phase 3 - Coque et écrans
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/events/
create_intent:
- apps/back-office/src/components/ui/event-track.tsx
- apps/back-office/test/ui/events/event-track.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/components/ui/event-track.tsx
- apps/back-office/src/features/events/**
- apps/back-office/src/features/sales/**
- apps/back-office/src/app/[locale]/(staff)/events/**
- apps/back-office/src/app/[locale]/(staff)/sales/**
- apps/back-office/test/ui/events/**
- apps/back-office/test/ui/sales/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Événements, piste des étapes, ventes

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §3, §4, §7 (piste) et §8 ; `<M>/research.md` R-05 ; `<M>/data-model.md` « EventStep » ;
  `<M>/spec.md` : US2, US4, FR-007 à FR-010, FR-012 ;
- `docs/maquettes-backoffice-v2/html/styles.css` : `.track` (grep `track`), `.figs`, `.dl` ; PNG `ORG-01.png`
  (liste des événements), `ORG-03.png` (vue d'ensemble avec piste et chiffres clés), `SUP-08.png` et `MCH-02.png`
  (ventes) ;
- code : `<A>/src/features/events/*`, `<A>/src/features/sales/*`, pages `events` et `sales`, tests
  `<A>/test/ui/{events,sales}/*` ; schémas `Event`, `EventStatus` et `SaleSummary` de
  `packages/contracts/openapi.yaml`.

## Objective

Appliquer l'apparence des maquettes à la liste et au détail des événements et des ventes, et ajouter la **piste des
six étapes** sur le détail d'un événement. Les données affichées sont celles d'aujourd'hui : aucune opération, aucun
chiffre calculé qui n'existe pas déjà.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP02 : `merge-deps.sh`, puis `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T027 — `EventTrack`

- `<A>/src/components/ui/event-track.tsx`, signature d'interfaces §7. `stepStates` est une fonction pure. Avec
  `DRAFT`, on obtient `[current, todo × 5]`. Avec `CLOSED`, `[done × 5, current]`. Avec une valeur inconnue,
  `todo × 6`, et le composant affiche alors `unknownLabel` suivi de la valeur brute.
- Rendu en classes Tailwind (préférable au bloc CSS, interfaces §7) : `<ol>` de six `<li>` en grille de six colonnes.
  Chaque étape affiche « Étape n sur 6 » en 12 px, puis le libellé.
  - Étape en cours : `bg-ink text-white`, numéro `text-gold`, `aria-current="step"`.
  - Étapes faites : icône `check`, texte `ink2`.
  - Étapes à venir : `ink3`, bordure `line`.
- Libellés dans `features/events/messages.{fr,en}.json` (interfaces §7), passés au composant en propriété.
- **Ne recalcule pas** l'ordre des états depuis une autre source que `EVENT_STEPS`. `status.ts` garde ses exports :
  `eventStatusTone` sert toujours aux mots colorés.

## Subtask T028 — Événements

- `events-list.tsx` : `PageHeader` (« Mes événements » ou « Événements » selon les messages actuels), tableau restylé
  avec nom, dates (`DateTime` dans le fuseau de l'événement, champ `timezone`) et état en mot coloré. Le lien vers le
  détail est gardé. Les filtres actuels sont gardés et restylés.
- `event-detail.tsx` :
  - `PageHeader` avec `back` ; titre = nom ; sous-titre = dates et lieu s'ils existent ; à droite, l'état ;
  - la **piste** sous l'en-tête ;
  - `KeyFigures` seulement pour des valeurs **déjà lues** par l'écran (ne crée pas d'appel pour remplir des chiffres) ;
  - `KeyValueList` pour les champs actuels ;
  - les liens existants (ventes, finances) en `Button` `secondary` avec icône.
- Les actions existantes, s'il y en a (transition d'état, par exemple), restent identiques : classes seulement.

## Subtask T029 — Ventes

- `sales-list.tsx` :
  - `PageHeader` ;
  - barre de filtres restylée (`.bar` : champ de recherche avec icône `search`, listes) ;
  - tableau : date (`DateTime`), montant (`Money`, aligné à droite), canal, source, état en mot coloré.

  La pagination (`LoadMore`) est inchangée.
- `sale-detail.tsx` : `PageHeader` avec `back`. Le montant est mis en avant (`Money figures`, 24 px). Les champs sont
  affichés en `KeyValueList`. Les actions existantes (annulation, par exemple) sont inchangées, classes seulement.
- `short-id.tsx` : identifiant court en `font-mono` et `ink2`, sinon inchangé.

## Subtask T030 — Tests

- `test/ui/events/event-track.test.tsx` (nouveau) :
  - `stepStates` pour les six valeurs et une valeur inconnue ;
  - un seul `aria-current="step"` ;
  - aucun en avec une valeur inconnue ;
  - libellés fr et en ;
  - aucun attribut `style`.
- Mets à jour `events.test.tsx` (piste présente sur le détail) et `sales.test.tsx` **seulement** pour la structure et
  le format (WP01 a changé les formats de date et de montant). Aucun cas de comportement retiré.
- Messages fr et en des étapes. `i18n-keys` vert.

## Points de sécurité

- Aucun appel ajouté. Les ventes n'affichent aucune donnée de festivalier (règle du contrat `SaleSummary`) : ne pas en
  ajouter dans la mise en page.

## Definition of Done

- `typecheck`, `jest test/ui/events test/ui/sales` et `eslint` propres.
- Note du lot : valeurs de `EventStatus` constatées dans le contrat, chiffres clés retenus et leur source.

## Ce que le relecteur doit casser

- Une piste qui met une étape en avant pour un état inconnu, ou qui se trompe d'ordre.
- Des chiffres clés tirés d'un nouvel appel, ou calculés localement sans être lus de l'API.
- Une date affichée dans le fuseau du navigateur alors que l'événement a un `timezone`.
- Une action de l'écran dont le comportement change.
