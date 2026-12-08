---
work_package_id: WP03
title: 'Événement : vue d''ensemble et liste (ORG-03, ORG-01)'
dependencies: [WP01]
requirement_refs:
- FR-004
- FR-005
- FR-007
- FR-008
- NFR-002
- NFR-005
planning_base_branch: feat/back-office-restes
merge_target_branch: feat/back-office-restes
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-restes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-restes unless the human explicitly redirects the landing branch.
subtasks: [T011, T012, T013, T014, T015]
phase: Phase 2 - Écrans
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
authoritative_surface: apps/back-office/src/features/events/
owned_files:
- apps/back-office/src/features/events/**
- apps/back-office/test/ui/events/**
create_intent:
- apps/back-office/src/features/events/next-step.ts
- apps/back-office/test/ui/events/event-overview-14g.test.tsx
- apps/back-office/test/ui/events/events-list-14g.test.tsx
history:
- timestamp: '2026-12-08T02:09:29Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — Événement : vue d'ensemble et liste

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14g/fiche-implementation.md`**,
ce prompt, puis seulement :

- `kitty-specs/back-office-restes-servables-01M993VC/spec.md` : US2, US3 (scénarios 2 et 3), FR-004, FR-005, FR-007,
  FR-008, NFR-001, NFR-002, NFR-005 ; `research.md` R4 ;
- `apps/back-office/src/features/events/event-overview.tsx` (`CardShell`, `useCardRead`, `EventOverviewCards`,
  `ConditionsCard`, `AnomaliesCard`), `events-list.tsx`, `status.ts`, `zoned.ts`, `messages.fr.json` ;
- les aides de WP01 : `src/lib/api/bounded-count.ts`, `src/lib/hourly.ts`, `src/components/hourly-bars.tsx` ;
- tests voisins : `test/ui/events/event-overview.test.tsx`, `events.test.tsx`.

## Branch Strategy

Planification et fusion : `feat/back-office-restes`. Lane dépendante de WP01 (`merge-deps.sh` avec
`MISSION=back-office-restes-servables-01M993VC FEAT=feat/back-office-restes`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-restes-servables-01M993VC`.

## Objective

ORG-03 : graphique des ventes par heure et carte « À traiter » dans la vue d'ensemble. ORG-01 : chiffres clés par
statut et étape suivante dans la liste des événements. Lectures existantes seulement : `listEventSales`,
`listAnomalies`, `getEventStatusConditions`, `listEvents`.

## Subtask T011 — Graphique des ventes par heure (FR-004, NFR-001, NFR-005)

- Nouvelle carte `SalesByHourCard` dans `EventOverviewCards`, **seulement si** `can('listEventSales')` ; placée en
  tête des cartes.
- Lecture : `useBoundedItems('listEventSales', { event_id, status: 'VALID' })` (10 pages de 50 au plus ; l'API rend
  les plus récentes d'abord — si l'ordre n'est pas garanti, le dire dans la mention plutôt que de l'affirmer).
- `hourlyBuckets(items, ev.timezone)` → `<HourlyBars buckets capped timeZoneKnown={!!ev.timezone} title=… />`.
- Erreur et chargement par `CardShell` (une carte en échec n'empêche pas les autres).
- Événement `DRAFT` sans vente : état vide du composant.

## Subtask T012 — Carte « À traiter » (FR-005)

- `TodoCard` : rassemble des `TodoItem = { kind: 'anomalies' | 'condition'; label; href }` (data-model).
  - Anomalies ouvertes : si `can('listAnomalies')`, `useBoundedCount('listAnomalies', { event_id, status: 'OPEN' })`
    → « {n} anomalies ouvertes » (`formatBounded`) → lien `/{locale}/anomalies?eventId=…`. Rien si 0.
  - Conditions non remplies : si `can('getEventStatusConditions')` et statut suivant existant (T014,
    `nextStatus(ev.status)`), lire les conditions vers ce statut (même clé de requête que `ConditionsCard` pour
    partager le cache) ; chaque condition `met === false` → un élément avec son libellé (code traduit comme dans
    `ConditionsCard`) → lien vers la fiche de l'événement (onglet ou ancre des conditions existante).
- Aucun élément → « Rien à traiter » ; chaque source en échec affiche sa propre erreur dans la carte sans masquer
  l'autre.
- Ne pas ajouter d'autres sources (terminaux : `listDevices` est déjà dans `DevicesCard`, pas de duplication).

## Subtask T013 — Chiffres clés par statut (FR-007)

- En tête de `events-list.tsx` : une rangée de tuiles (composant existant de tuile/chiffre clé s'il existe, sinon
  `Card` compact) « Brouillon, En cours, En clôture, … » pour chaque `EVENT_STATUSES`.
- Chaque chiffre : `useBoundedCount('listEvents', { operator_id, status, organizer_id? })` avec **les mêmes filtres
  que la liste** (organisateur si la liste le filtre) — SC-003 : le chiffre égale le nombre obtenu en filtrant la
  liste par ce statut. Six lectures bornées en parallèle (`useQueries`), affichage `formatBounded`.
- Une tuile cliquable applique le filtre de statut de la liste si la liste en a un ; sinon simple affichage.

## Subtask T014 — Étape suivante et conditions manquantes (FR-008)

- `next-step.ts` : `nextStatus(s: EventStatus): EventStatus | null` tiré de l'ordre de `EVENT_STATUSES`
  (`CLOSED` → `null`). Test unitaire.
- Dans chaque ligne de la liste **affichée** (page de 50 au plus), si `can('getEventStatusConditions')` : une colonne
  « Étape suivante » = libellé du statut suivant + « {n} conditions manquantes » ou « Prête » ; lecture
  `getEventStatusConditions` avec `to = nextStatus` (`useQueries`, `staleTime` 60 s, clé partagée avec la vue
  d'ensemble). Ligne `CLOSED` : « — », aucune lecture.
- Lecture refusée ou en échec pour une ligne : « — » avec `title` explicatif, la liste reste affichée.

## Subtask T015 — Textes et tests

- `messages.fr.json` / `messages.en.json` : `overview.salesByHour`, `overview.todo`, `overview.todo.none`,
  `overview.todo.anomalies` (`"{count} anomalies ouvertes"`), `overview.todo.condition`, `list.kpi.title`,
  `list.col.next`, `list.next.ready`, `list.next.missing` (`"{count} conditions manquantes"`).
- `event-overview-14g.test.tsx` : graphique rendu avec ventes simulées sur 3 heures ; mention de plafond quand 10 pages
  pleines ; carte « À traiter » avec 2 anomalies et 1 condition non remplie (liens corrects) ; carte absente sans
  `listEventSales` ; une source en erreur n'efface pas l'autre.
- `events-list-14g.test.tsx` : chiffres par statut = paramètres `status` envoyés au relais ; « 500 ou plus » si plafond ;
  colonne étape suivante (prête / manquantes / `CLOSED`) ; aucune lecture de conditions sans le droit.
- `npx jest test/ui/events test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- FR-004, FR-005, FR-007, FR-008 couverts par test ; lint et typecheck à 0 ; tests existants des événements verts.
- Aucune modification hors `src/features/events/**` et `test/ui/events/**`.

## Risques et consignes au relecteur

- Plafond respecté partout (aucune boucle de lecture hors `boundedItems`/`boundedCount`).
- Lectures de conditions limitées aux lignes affichées ; clés de cache partagées.
- Chiffres clés calculés par l'API (filtre `status`), jamais par comptage de la page affichée.
