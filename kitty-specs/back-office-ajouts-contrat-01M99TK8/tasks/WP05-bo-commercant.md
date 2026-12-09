---
work_package_id: WP05
title: 'Back-office : espace commerçant (MCH-01, MCH-02, MCH-07)'
dependencies: [WP01]
requirement_refs:
- FR-001
- FR-002
- FR-003
- NFR-003
- NFR-004
- SC-001
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: 2c18996c48730a7abc7ca3d3fd28ed7219b4e5cb
created_at: '2026-12-08T10:29:00.214509+00:00'
subtasks: [T020, T021, T022, T023, T024]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/merchant-space/
create_intent:
- apps/back-office/src/features/merchant-space/messages.fr.json
- apps/back-office/src/features/merchant-space/messages.en.json
- apps/back-office/src/features/merchant-space/messages.ts
- apps/back-office/src/app/[locale]/(staff)/merchant/page.tsx
- apps/back-office/src/app/[locale]/(staff)/merchant/events/[eventId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/merchant/events/[eventId]/statement/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/merchant-space/**
- apps/back-office/src/app/[locale]/(staff)/merchant/**
- apps/back-office/src/app/[locale]/(staff)/shell/event-switcher.tsx
- apps/back-office/test/ui/merchant-space/**
role: implementer
tags: []
---

# Work Package Prompt: WP05 — Back-office : espace commerçant (MCH-01, MCH-02, MCH-07)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`MerchantEvent`) et §4, ce prompt, puis seulement :

- `spec.md` US1, FR-001 à FR-003, SC-001 ;
- `src/lib/api/bounded-count.ts` (`useBoundedItems`), `src/lib/api/use-cursor-list.ts`, `src/lib/staff/staff-context.tsx`,
  `src/app/[locale]/(staff)/shell/shell-context.tsx` (`space`) et `event-switcher.tsx` ;
- `src/features/sales/sales-list.tsx` (route `/sales?eventId=`) et `src/features/finance/statement-tab.tsx`,
  `statement-lines.tsx` (affichage d'un relevé, à réutiliser par import, sans les modifier) ;
- un écran voisin et son test (ex. `src/features/vendors/vendors-screen.tsx`, `test/ui/vendors/`).

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 (`merge-deps.sh`) pour les types et le
relais. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Sortir le commerçant de l'impasse : liste de ses événements, tableau de bord par événement, accès aux ventes en deux
gestes (SC-001), relevé par événement. La carte des écrans (navigation) est faite par WP09 : teste par les routes.

## Subtask T020 — Mes événements (`/[locale]/merchant`)

- Commerçant courant : espace `MCH` de la coque (`useShell().space`, `scopeType === 'MERCHANT'`, `scopeId`) ; aucun
  espace commerçant → message clair (pas d'impasse).
- `useCursorList('listMerchantEvents', { merchant_id })` : nom, dates (fuseau de l'événement via les aides de
  `features/events/zoned.ts`), statut (badge, mêmes tons que `event-switcher.tsx`), pages « Charger plus ».
- Chaque ligne : liens « Tableau de bord » (`/merchant/events/[eventId]`), « Ventes » (`/sales?eventId=…`),
  « Relevé » (`/merchant/events/[eventId]/statement`). État vide explicite (« Votre commerçant ne participe encore à
  aucun événement »).

## Subtask T021 — Tableau de bord MCH-01 (`/[locale]/merchant/events/[eventId]`)

- `useBoundedItems('listEventSales', { event_id })` (plafond 500, `capped`) : chiffres clés (montant et nombre des
  ventes `VALID`, nombre des `REVERSED`), tableau par point de vente (nom par `listPointsOfSale` ou `listParticipations`
  si le rôle le peut — `can(...)` ; sinon identifiant court), `HourlyBars` si utile.
- Mention du plafond quand `capped` ; mention « indicatif, les totaux exacts sont dans le relevé » (hypothèse de la spec).
- Nom de l'événement : depuis la page de `listMerchantEvents` en cache ou une lecture de la liste (le commerçant n'a
  pas `getEvent`). Événement hors de sa liste : l'API répond 404 → message « événement introuvable ».

## Subtask T022 — Ventes MCH-02 et sélecteur d'événement

- MCH-02 est la page existante `/sales?eventId=` : aucun changement à `features/sales`, seulement les liens de T020/T021.
- `event-switcher.tsx` : sans `listEvents`, `CurrentOnly` appelle `getEvent` (refusé au commerçant). Ajoute une
  branche : si `can('listMerchantEvents')` et un espace `MCH`, le sélecteur lit `listMerchantEvents` (même clé de cache
  que T020) ; sinon, si ni `getEvent` ni `listMerchantEvents`, n'appelle rien et n'affiche rien. Non-régression des
  autres profils (tests existants de la coque verts).

## Subtask T023 — Relevé MCH-07 (`/[locale]/merchant/events/[eventId]/statement`)

- `getPartyStatement` avec `operator_id = useStaff().operatorId`, `event_id`, `party_kind = 'MERCHANT'`,
  `party_id = <commerçant courant>` ; pages, CSV (`format=csv` si le relais l'admet, sinon `toCsv` sur les lignes
  chargées). Réutiliser `StatementLines`/`FinanceTable` par import si leurs props le permettent ; sinon une table
  propre au dossier. Pas de versements ici (hors périmètre, manque nommé par WP09).

## Subtask T024 — Textes et tests

- `messages.{fr,en}.json` complets ; `messages.ts` sur le modèle voisin.
- `test/ui/merchant-space/` (relais simulé) : liste filtrée au commerçant de l'espace ; état vide ; liens vers ventes
  et relevé ; tableau de bord (chiffres, `REVERSED` compté à part, plafond affiché) ; 404 → message ; sélecteur
  d'événement pour un commerçant (aucun appel à `getEvent`) ; aucun attribut `style` rendu.
- Commande : `cd apps/back-office && npx jest test/ui/merchant-space test/ui/shell test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- Tests ci-dessus verts ; `npm run typecheck -w @cashless/back-office` à 0 ; eslint du lot à 0.
- Aucune opération appelée hors de `operation-roles.ts` pour `MERCHANT_ADMIN`, aucune dépendance ajoutée.

## Risques et consignes au relecteur

- Le `merchant_id` envoyé vient de l'espace de la personne, jamais d'un paramètre d'adresse.
- Lectures plafonnées (10 pages) ; les chiffres plafonnés le disent.
- Le changement du sélecteur ne doit rien changer pour les autres profils.
