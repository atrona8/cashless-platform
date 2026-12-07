---
work_package_id: WP07
title: Finances de l'événement
dependencies: [WP02]
requirement_refs:
- FR-007
- FR-019
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: ff960d632694ecd5a937161696f43d2f168d8fc1
created_at: '2026-12-06T16:25:38.571374+00:00'
subtasks: [T031, T032, T033]
phase: Phase 3 - Coque et écrans
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/finance/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/finance/**
- apps/back-office/src/app/[locale]/(staff)/finance/**
- apps/back-office/test/ui/finance/**
- apps/back-office/test/ui/shell/statement-lines-droit.test.tsx
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Finances de l'événement

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §3, §4 et §8 (retouche de WP01 sur tes tests) ; `<M>/spec.md` : US2, FR-007 à FR-010,
  FR-019 ;
- PNG : `ORG-18.png` (versements, onglets), `ORG-19.png` (relevés et exports), `SUP-09.png` (caisses), `OPE-09.png`
  (versements prestataire) ; `styles.css` : `.tabs`, `.figs`, `.tw`, `.note` ;
- code : `<A>/src/features/finance/*` (19 fichiers : commence par `finance-page.tsx`, `tabs.ts`), pages
  `finance/[eventId]` et `finance/[eventId]/cash/[cashSessionId]`, tests `<A>/test/ui/finance/*` et
  `<A>/test/ui/shell/statement-lines-droit.test.tsx`.

## Objective

Appliquer l'apparence des maquettes aux finances d'un événement : en-tête, onglets, chiffres clés, tableaux de soldes,
relevés, rapprochement, versements, caisses, export et session de caisse. C'est l'écran le plus dense du back-office,
et celui dont le directeur a parlé (besoin du 02/12/2026). **Aucune** donnée ni opération ajoutée, et les écritures de
la 14b (import de relevé, rapprochement) gardent leur comportement.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP02 : `merge-deps.sh`, puis `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T031 — Page des finances

- `finance-page.tsx` :
  - `PageHeader`, avec `back` vers l'événement ; titre « Finances », sous-titre = nom de l'événement s'il est déjà lu ;
  - en actions, l'export CSV existant (`DownloadLink` restylé) ;
  - les onglets passent au composant `Tabs` (WP02), avec les mêmes clés que `tabs.ts`.

  Si l'onglet courant est dans l'URL aujourd'hui, garde ce mécanisme (liens) ; sinon `onSelect`. Ne change pas les clés
  d'onglet : des tests et des liens en dépendent.
- Chiffres clés (`KeyFigures`) en tête d'onglet seulement pour des totaux **déjà lus** par l'onglet (soldes, par
  exemple), en `Money figures`. Aucun total recalculé qui n'existe pas déjà dans l'écran.

## Subtask T032 — Onglets et session de caisse

- `balances-tab`, `statement-tab`, `statement-lines`, `statement-import`, `reconciliation-tab`, `match-dialog`,
  `payouts-tab`, `cash-tab`, `export-tab` et `cash-session-page` :
  - cartes (`Card`) avec un en-tête titré, tableaux restylés ;
  - montants alignés à droite, en `tabular-nums` ;
  - états en mots colorés ;
  - bandeaux (`Banner`) à la place des messages d'alerte ad hoc.
- Une ligne de relevé à rapprocher (action attendue de la personne) peut porter l'état `gold` « À rapprocher », à
  condition que la même condition que celle qui affiche l'action le décide.
- `csv-check.ts`, `local-failure.ts`, `use-finance-event.ts` et `csv-download.tsx` (logique) : **aucun changement**.
  `match-dialog` et `statement-import` : classes seulement, les écritures passent toujours par `useWrite` et
  `WriteDialog`.

## Subtask T033 — Tests

- WP01 a peut-être retouché des attentes de format dans `finance.test.tsx`, `reconciliation-export.test.tsx` et
  `statement-writes.test.tsx` : garde ses retouches.
- Mets à jour les sélecteurs que la nouvelle structure casse (onglets en `role="tab"` ou liens, titres de carte). Aucun
  cas de comportement retiré : import, rapprochement, droits, CSV, réauthentification.
- `statement-lines-droit.test.tsx` : inchangé si possible, sinon sélecteurs seulement.
- Messages fr et en ajoutés (titres de carte, « À rapprocher ») ; `i18n-keys` vert.

## Points de sécurité

- Montants : `Money` ne fait que formater. Aucun arrondi, aucune conversion, aucune somme ajoutée côté client.
- Export CSV : chemin, nom et contrôle (`csv-check.ts`) inchangés ; aucune donnée ajoutée à l'export.

## Definition of Done

- `typecheck`, `jest test/ui/finance test/ui/shell/statement-lines-droit.test.tsx` et `eslint` propres.
- Note du lot : onglets et chiffres clés retenus, et toute donnée des PNG non servie, pour WP03 et la carte.

## Ce que le relecteur doit casser

- Une clé d'onglet changée qui casse un lien profond.
- Un total affiché qui n'est pas lu de l'API.
- Un diff de logique dans `csv-check.ts`, `match-dialog.tsx` ou `statement-import.tsx`.
- Un montant négatif mal signé ; un montant coupé sur deux lignes.
