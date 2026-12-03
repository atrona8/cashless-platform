---
work_package_id: WP06
title: Écrans événements, ventes, anomalies (US2, US3, US4)
dependencies: [WP05]
requirement_refs:
- FR-005
- FR-006
- FR-007
- FR-013
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: 753b8dd15fd71b2052f917c2bc0182df165e26c8
created_at: '2026-12-03T00:07:52.129998+00:00'
subtasks: [T029, T030, T031, T032, T033, T034]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/events/
create_intent:
- apps/back-office/src/features/events/messages.fr.json
- apps/back-office/src/features/events/messages.en.json
- apps/back-office/src/features/sales/messages.fr.json
- apps/back-office/src/features/sales/messages.en.json
- apps/back-office/src/features/anomalies/messages.fr.json
- apps/back-office/src/features/anomalies/messages.en.json
- apps/back-office/src/app/[locale]/(staff)/events/page.tsx
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/sales/page.tsx
- apps/back-office/src/app/[locale]/(staff)/sales/[transactionId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/anomalies/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/events/**
- apps/back-office/src/features/sales/**
- apps/back-office/src/features/anomalies/**
- apps/back-office/src/app/[locale]/(staff)/events/**
- apps/back-office/src/app/[locale]/(staff)/sales/**
- apps/back-office/src/app/[locale]/(staff)/anomalies/**
- apps/back-office/test/ui/events/**
- apps/back-office/test/ui/sales/**
- apps/back-office/test/ui/anomalies/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Événements, ventes, anomalies

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 (briques de la coquille : **à utiliser telles quelles**) et §5 (routes, dossiers, liens) ;
- `<M>/contracts/bff-operations.md` : lignes US2, US3, US4 ; `<M>/data-model.md` « Règles d'affichage »,
  « Transitions » ;
- `<M>/spec.md` : US2, US3, US4, FR-005 à FR-007, FR-013, cas limites ;
- `docs/passation-11b/note-equipes.md` §2 à §4 (pagination, codes, `classifiable`) ;
- `docs/DOSSIER-DESIGN-BACKOFFICE.md` : sections événements, ventes, anomalies seulement ;
- types générés (`packages/contracts/generated/openapi.ts`) : `Event`, `ResolvedConfigView`, `SalePage`,
  `SaleSummary`, `SaleDetail`, `AnomalyPage`, `Anomaly` (lis seulement ces blocs).

## Objective

Trois écrans de lecture et une action : l'organisateur ou le prestataire suit ses événements (liste, fiche,
configuration en vigueur), parcourt les ventes d'un événement jusqu'à la dernière page et ouvre une vente, consulte
les anomalies et classe « traitée » une anomalie classable. C'est le cœur de la démonstration du 04/12.

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP05 :
  `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- Données par `bffGet`/`bffPost`/`useCursorList` seulement ; types par `Ok<'…'>` ; `operator_id` = `useStaff().operatorId`.
- Chaque page : `RequireOperation` avec son opération principale ; un `404` de l'API → `NotFound` (« introuvable »,
  US2 scénario 2), `403` → `AccessDenied`.
- Textes dans `features/<zone>/messages.{fr,en}.json` (`useT`). Montants : ventes et paiements en **UV**
  (`Uv`), dates dans le fuseau de l'événement (`DateTime` avec `Event.timezone`). Les ventes et anomalies n'ont pas le
  fuseau : charger l'événement (`getEvent`) quand `eventId` est connu, sinon fuseau du navigateur avec mention.
- Aucune autre écriture que `classifyAnomaly`. Aucun lien vers des actions du second lot.
- Liens vers les finances (`/{l}/finance/{eventId}`, WP08) : un simple lien, masqué si `!can('getPartyStatement')`
  et `!can('getEventRemainingBalances')` ; la page n'existe peut-être pas encore dans ta lane : normal.

## Subtask T029 — Liste des événements

- Route `/{l}/events` : `useCursorList('listEvents', { operator_id, status })`, filtre de statut (liste des valeurs
  de l'énumération du contrat), colonnes : nom, statut (`Badge`, ton selon statut), début et fin (fuseau de
  l'événement), fuseau, devise. Ligne cliquable vers la fiche. État vide explicite. `LoadMore`.

## Subtask T030 — Fiche d'un événement

- Route `/{l}/events/[eventId]` : `getEvent` ; en-tête (nom, statut, dates, fuseau, devise, organisateur) ; bloc
  « Configuration en vigueur » : `getResolvedEventConfig` (si `can`), rendu en liste clé/valeur lisible (libellés
  traduits pour les clés connues, sinon la clé brute), sans inventer de règle.
- Liens : « Ventes » → `/{l}/sales?eventId=…` (si `can('listEventSales')`), « Anomalies » →
  `/{l}/anomalies?eventId=…` (si `can('listAnomalies')`), « Finances » (voir arbitrages), « Terminaux » →
  `/{l}/devices?eventId=…` (si `can('listDevices')`, écran de WP07).

## Subtask T031 — Liste des ventes

- Route `/{l}/sales?eventId=` : `eventId` obligatoire (sinon message « choisissez un événement » + lien vers la liste
  des événements). `useCursorList('listEventSales', { event_id, status, from, to }, { limit: 50 })`. Filtres :
  statut (`VALID`, `REVERSED`), période (dates en heure locale de l'événement converties en UTC ISO). Colonnes :
  date, montant (UV), point de vente, commerçant, vendeur, terminal (identifiants courts, 8 caractères, `title`
  complet), canal, statut (annulée : badge). Ligne → `/{l}/sales/{transaction_id}`.
- US3 scénario 1 : 50 premières puis « charger la suite » jusqu'à `has_more = false`, puis message « fin de la liste ».

## Subtask T032 — Détail d'une vente

- Route `/{l}/sales/[transactionId]` : `getSale` ; en-tête (date, montant UV, statut, canal, source), terminal,
  vendeur, point de vente ; tableau des lignes (`lines[]` : libellé, quantité, prix unitaire, total, en UV) ;
  annulation éventuelle (`reversal_transaction_id`). Aucune donnée du festivalier (le contrat n'en rend pas).

## Subtask T033 — Anomalies et classement

- Route `/{l}/anomalies?eventId=` : `useCursorList('listAnomalies', { event_id, kind, status, from, to })`. Filtres :
  statut, type (valeurs de l'énumération `Anomaly.kind` du contrat, libellés traduits ; clé brute si inconnue).
  Colonnes : date, type, statut, montant (UV si présent), événement, bracelet/terminal/transaction (identifiants
  courts), « classable » (badge).
- Classement : bouton « Classer traitée » **seulement** si `anomaly.classifiable && !anomaly.classification &&
  can('classifyAnomaly')` (US4 scénario 2 ; note 11b §4 : lire `classifiable`, ne pas recopier la liste des types).
  Dialogue : motif obligatoire (1 à 500 caractères, compteur), « confirmer » / « annuler ». `Idempotency-Key` :
  `crypto.randomUUID()` créé à l'ouverture du dialogue et **gardé** pour les nouveaux essais du même dialogue.
  Succès → la ligne passe « traitée » (motif, auteur, date de `classification`) et la liste se recharge.
  `409 CONFLICT_STATE` → message « déjà traitée par une autre personne » et rechargement (US4 scénario 3) ;
  `422` avec `reason = ANOMALY_KIND_NOT_CLASSIFIABLE` → message dédié ; erreur de champ (`pointer` `/reason`) → sous
  le champ. Bouton désactivé pendant l'envoi (pas de double envoi).
- Anomalie classée : afficher motif, auteur et date.

## Subtask T034 — Tests

- `test/ui/events/*.test.tsx`, `test/ui/sales/*.test.tsx`, `test/ui/anomalies/*.test.tsx`, avec
  `renderWithShell` (WP05) et `jest.mock('@/lib/api/bff-client')`. Cas minimum :
  - événements : liste rendue avec dates dans le fuseau ; vide → message ; fiche en 404 → « introuvable » ;
  - ventes : deux pages puis fin (`bffGet` appelé avec `cursor` rendu tel quel) ; filtre de statut repart de zéro ;
    détail avec lignes ;
  - anomalies : bouton présent si `classifiable` et non classée, absent sinon, absent sans le rôle ; classement
    réussi (corps `{ reason }`, `Idempotency-Key` présent et **identique** sur un nouvel essai après échec réseau) ;
    409 → message « déjà traitée » ; motif vide → bouton désactivé ou erreur sous le champ ;
  - langue : un écran rendu en `en` n'affiche aucune clé brute.

## Definition of Done

- Tests du lot verts ; `test/ui/i18n-keys.test.ts` (WP05) vert avec tes nouveaux fichiers ; typecheck, eslint,
  prettier propres.
- Si l'environnement de démo est disponible (WP02, WP03, WP04 fusionnés et API reliée), captures d'écran des trois
  écrans dans `<scratchpad>/wp06-implementation/` citées dans la note ; sinon, dis-le.

## Reviewer guidance

- Tente : bouton de classement affiché pour une anomalie non classable ; nouvelle clé d'idempotence à chaque essai ;
  double envoi ; une donnée filtrée côté écran ; montant en FCFA au lieu d'UV pour une vente ; date en UTC brute ;
  curseur fabriqué ou interprété ; texte sans traduction anglaise.
