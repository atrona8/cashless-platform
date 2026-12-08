---
work_package_id: WP02
title: 'Ventes : filtres, export CSV, vendeur nommé (MCH-02, MCH-03)'
dependencies: [WP01]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-009
- NFR-003
planning_base_branch: feat/back-office-restes
merge_target_branch: feat/back-office-restes
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-restes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-restes unless the human explicitly redirects the landing branch.
subtasks: [T006, T007, T008, T009, T010]
phase: Phase 2 - Écrans
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
authoritative_surface: apps/back-office/src/features/sales/
owned_files:
- apps/back-office/src/features/sales/**
- apps/back-office/test/ui/sales/**
create_intent:
- apps/back-office/src/features/sales/use-sale-filters.ts
- apps/back-office/test/ui/sales/sales-filters.test.tsx
history:
- timestamp: '2026-12-08T02:09:29Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Ventes : filtres, export CSV, vendeur nommé

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14g/fiche-implementation.md`**,
ce prompt, puis seulement :

- `kitty-specs/back-office-restes-servables-01M993VC/spec.md` : US1, US4 (scénario 1), FR-001 à FR-003, FR-009, NFR-003 ;
- `apps/back-office/src/features/sales/sales-list.tsx`, `sale-detail.tsx`, `messages.fr.json` ;
- les aides de WP01 : `src/lib/api/bounded-count.ts` (`useBoundedItems`), `src/lib/csv.ts` ;
- `test/ui/sales/sales.test.tsx` (relais simulé, profils de test via `TestStaffProvider`).

## Branch Strategy

Planification et fusion : `feat/back-office-restes`. Lane dépendante de WP01 : depuis la racine,
`MISSION=back-office-restes-servables-01M993VC FEAT=feat/back-office-restes bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-restes-servables-01M993VC`.

## Objective

Compléter MCH-02 (liste des ventes) et MCH-03 (détail) avec des lectures **déjà au relais et déjà permises** :
`listEventSales` (filtres `pos_id`, `vendor_id`, `merchant_id`, `from`, `to`, `status`), `listParticipations`,
`listPointsOfSale`, `listVendors`. `getVendor` **n'est pas au relais** : ne pas l'ajouter.

Droits (`src/generated/operation-roles.ts`) : `listParticipations`, `listPointsOfSale` → organisateur, prestataire,
commerçant, superviseur, plateforme ; `listVendors` → `OPERATOR_ADMIN`, `MERCHANT_ADMIN` seulement. Chaque lecture est
conditionnée par `useStaff().can(op)`.

## Subtask T006 — Filtre par point de vente (FR-001)

- Nouveau hook `use-sale-filters.ts` : `useEventPointsOfSale(eventId)` lit les participations de l'événement
  (`useBoundedItems('listParticipations', { operator_id, event_id })`, `operator_id` de `useStaff()`), puis, pour chaque
  participation, `listPointsOfSale` (`useQueries`, chacune bornée par `boundedItems`). Au plus 10 participations
  lues en parallèle ; au-delà, mention « liste des points de vente partielle ».
- `<select id="sales-pos">` « Point de vente » avec « Tous » + `name` de chaque point de vente (tri alphabétique), dans
  le formulaire existant. Le choix change le paramètre `pos_id` passé à `useCursorList('listEventSales', …)` : le
  filtre est **appliqué par l'API** (scénario 1 d'US1), jamais par filtrage local.
- Si `can('listPointsOfSale')` ou `can('listParticipations')` est faux, le filtre n'apparaît pas.
- La colonne « Point de vente » de la table affiche le nom connu (`nom · 8 car.`) sinon `ShortId` — un petit
  dictionnaire `pos_id → name` issu du même hook.

## Subtask T007 — Filtre par vendeur (FR-002)

- Uniquement si `can('listVendors')` (prestataire, commerçant). Vendeurs lus par `listVendors` pour chaque
  `merchant_id` distinct des participations (borné comme ci-dessus).
- `<select id="sales-vendor">` « Vendeur » (`display_name`) → paramètre `vendor_id`. Absent pour l'organisateur et le
  superviseur (scénario 3 d'US1) — test.
- La colonne « Vendeur » affiche `display_name · 8 car.` quand il est connu, sinon `ShortId`.
- Bouton « Réinitialiser » existant : remet aussi point de vente et vendeur à « Tous ».

## Subtask T008 — Export CSV (FR-003, NFR-003)

- Bouton « Exporter en CSV » (texte commun `csv.export`) dans les actions de `PageHeader`, **désactivé** si la liste
  chargée est vide ou en chargement.
- Exporte **les lignes chargées à l'écran** (`list.items`), pas une nouvelle lecture. Si `list.hasMore`, afficher sous
  le bouton `csv.capped` (« Export limité aux {count} lignes chargées ») — l'utilisateur charge plus avant d'exporter.
- Colonnes = colonnes affichées, valeurs en texte lisible : date (format local de l'événement, ISO en repli),
  montant (nombre en unités mineures → `Number` décimal selon le format de `<Uv>` ; garder un **nombre** pour le
  tableur), point de vente (nom ou id), commerçant (id), vendeur (nom ou id), terminal (id), canal (libellé), statut
  (libellé). **Rien d'autre** : aucun champ de festivalier ni de paiement (absents de `SaleSummary`, et la liste des
  colonnes est fermée dans le code — test qui vérifie l'en-tête exact).
- Séparateur `csvSeparatorFor(locale)` ; nom de fichier `ventes-<nom-événement-slug>-<AAAAMMJJ-HHmm>.csv`.

## Subtask T009 — Vendeur nommé dans le détail (FR-009) [P]

- Dans `sale-detail.tsx`, si `can('listVendors')` et `s.vendor_id` et `s.merchant_id` : `useBoundedItems('listVendors',
  { merchant_id: s.merchant_id })`, chercher `vendor_id` → afficher `display_name · 8 car.` (`title` = id complet,
  comme `ObjectLabel`). Sinon, `ShortId` seul. Pas d'appel si le rôle n'a pas l'opération (test : aucun appel au
  relais pour `listVendors` avec le profil organisateur).
- Point de vente : même chose via `listPointsOfSale` de la participation **si** elle se déduit sans lecture
  supplémentaire ; sinon laisser `ShortId` (ne pas ajouter de cascade de lectures dans le détail).

## Subtask T010 — Textes et tests

- `messages.fr.json` / `messages.en.json` : `filter.pos`, `filter.vendor`, `filter.allPos`, `filter.allVendors`,
  `filter.posPartial`, `export.filename` si utile. es, it, pt facultatifs (repli fr) mais sans clé inconnue.
- `test/ui/sales/sales-filters.test.tsx` :
  1. organisateur : le choix d'un point de vente envoie `pos_id` au relais (inspecter l'appel simulé), pas de filtre
     vendeur ;
  2. prestataire : filtre vendeur présent, `vendor_id` envoyé ;
  3. export : contenu du CSV (capturer `Blob` via `URL.createObjectURL` simulé) = en-tête exact attendu + une ligne par
     vente chargée ; bouton désactivé sur liste vide ; mention `csv.capped` quand `hasMore` ;
  4. détail : vendeur nommé pour le prestataire, identifiant seul et aucun appel `listVendors` pour l'organisateur.
- `npx jest test/ui/sales test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- FR-001, FR-002, FR-003, FR-009 couverts par test ; lint et typecheck à 0.
- Aucune modification hors `src/features/sales/**` et `test/ui/sales/**` ; relais inchangé.

## Risques et consignes au relecteur

- Les filtres sont des paramètres de l'API, pas un filtrage local.
- Liste fermée des colonnes de l'export ; aucune lecture nouvelle pour exporter.
- Aucune lecture `listVendors` pour un rôle qui ne l'a pas.
