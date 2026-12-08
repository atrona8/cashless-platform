---
work_package_id: WP04
title: 'Anomalies et demandes à deux (ORG-15, COM-05)'
dependencies: [WP01]
requirement_refs:
- FR-006
- FR-010
- NFR-004
planning_base_branch: feat/back-office-restes
merge_target_branch: feat/back-office-restes
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-restes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-restes unless the human explicitly redirects the landing branch.
subtasks: [T016, T017, T018, T019]
phase: Phase 2 - Écrans
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
authoritative_surface: apps/back-office/src/features/approvals/
owned_files:
- apps/back-office/src/features/anomalies/**
- apps/back-office/src/features/approvals/**
- apps/back-office/test/ui/anomalies/**
- apps/back-office/test/ui/approvals/**
create_intent:
- apps/back-office/src/features/approvals/effects.ts
- apps/back-office/test/ui/anomalies/anomalies-kpi.test.tsx
- apps/back-office/test/ui/approvals/context.test.tsx
history:
- timestamp: '2026-12-08T02:09:29Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — Anomalies et demandes à deux

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14g/fiche-implementation.md`**,
ce prompt, puis seulement :

- `kitty-specs/back-office-restes-servables-01M993VC/spec.md` : US3 (scénarios 1 et 2), US4 (scénarios 2 et 3),
  FR-006, FR-010 ; `research.md` R3, R5 ;
- `apps/back-office/src/features/anomalies/anomalies-list.tsx`, `messages.fr.json` ;
- `apps/back-office/src/features/approvals/approval-detail.tsx` (`Detail`, `DecisionPanel`, `KeyValues`),
  `messages.fr.json` (clés `action.*`) ;
- `packages/contracts/openapi.yaml` : schéma `ApprovalAction` (29 valeurs) et la description de chaque opération qui
  crée une demande de ce type (chercher le nom de l'action) — source des textes d'effet ;
- WP01 : `src/lib/api/bounded-count.ts` (`useBoundedCount`, `formatBounded`).

## Branch Strategy

Planification et fusion : `feat/back-office-restes`. Lane dépendante de WP01 (`merge-deps.sh` avec
`MISSION=back-office-restes-servables-01M993VC FEAT=feat/back-office-restes`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-restes-servables-01M993VC`.

## Subtask T016 — Chiffres clés des anomalies (FR-006)

- En tête de `anomalies-list.tsx`, quand un événement est choisi : deux tuiles « Ouvertes » et « Résolues »,
  `useBoundedCount('listAnomalies', { event_id, status: 'OPEN' | 'RESOLVED' })`, avec les **autres filtres actifs**
  de la liste (`kind`, `from`, `to`) pour que SC-003 tienne (le chiffre égale la liste filtrée par ce statut).
- `formatBounded` : « 500 ou plus » au-delà du plafond (scénario 2 d'US3).
- Erreur d'une tuile : la tuile montre « — » et un `ErrorBanner` compact ; la liste reste.
- Sans événement choisi : pas de tuiles (pas de comptage global non borné à l'événement).

## Subtask T017 — Textes « ce qui se passera » (FR-010, R5)

- `effects.ts` : `const EFFECT_KEYS: Record<ApprovalAction, string>` **exhaustif** (le compilateur refuse une valeur
  oubliée, comme `status.ts` des événements) → clé `effect.<ACTION>`.
- `effectText(t, action)` : texte de la clé ; si la clé manque dans la langue (valeur future), repli sur
  `effect.generic` (« À l'approbation, l'action demandée est exécutée telle que décrite par sa charge ; un refus
  l'annule sans effet. ») — scénario 3 d'US4.
- Rédige les 29 phrases en **fr et en**, courtes (une phrase, ≤ 160 caractères), **fidèles à la description du
  contrat** : aucun effet inventé. Exemples de ton : `PAYOUT` « Le versement est émis vers le compte du bénéficiaire et
  inscrit au grand livre. » ; `SALE_REVERSAL` « La vente est annulée : son montant est rendu au portefeuille du
  festivalier et une écriture d'annulation est passée. » En cas de doute sur une action, écrire la phrase générique de
  cette action plutôt que deviner, et le noter dans le rapport.

## Subtask T018 — Blocs de contexte avant la décision (FR-010)

- Dans `Detail`, **avant** `<DecisionPanel>` : une `Card` « Avant de décider » avec deux blocs :
  1. « Conditions au moment de la demande » : la charge `a.payload` rendue par `KeyValues` (existant), plus la cible,
     l'auteur (`ObjectLabel`), la date de la demande et l'échéance ;
  2. « Ce qui se passera si vous approuvez » : `effectText(t, a.action)`.
- Pour une demande non `PENDING` (décidée, expirée) : le bloc 2 devient « Ce qui devait se passer » (même texte) ;
  le bloc 1 reste.
- La carte de détail existante n'affiche plus la charge en double : retirer `f.payload` de la carte du bas (la garder
  pour `result`).
- **Sécurité** : la charge ne contient ni code ni PIN (aucune opération n'en met) — ne pas ajouter de masquage
  spécifique, mais ne rien afficher de plus que `payload`.

## Subtask T019 — Textes et tests

- Anomalies : `kpi.open`, `kpi.resolved` (fr, en). Demandes : `context.title`, `context.conditions`, `context.effect`,
  `context.effectPast`, `effect.generic`, `effect.<29 actions>` (fr, en ; es, it, pt facultatifs).
- `anomalies-kpi.test.tsx` : 3 ouvertes et 2 résolues → « 3 » et « 2 » ; paramètres `status` et filtres envoyés au
  relais ; plafond → « 500 ou plus » ; pas de tuiles sans événement.
- `context.test.tsx` : demande `PENDING` → les deux blocs apparaissent **avant** les boutons de décision (ordre dans le
  DOM) ; action connue → son texte ; action inconnue (cast) → texte générique ; demande `APPROVED` → « Ce qui devait se
  passer » ; test d'exhaustivité : `Object.keys(EFFECT_KEYS).length === 29` et chaque clé existe en fr et en.
- `npx jest test/ui/anomalies test/ui/approvals test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- FR-006 et FR-010 couverts ; lint et typecheck à 0 ; tests existants des anomalies et demandes verts.
- Aucune modification hors des quatre dossiers possédés.

## Risques et consignes au relecteur

- Textes d'effet fidèles au contrat (relire 5 actions au hasard contre `openapi.yaml`).
- Chiffres calculés par l'API avec les mêmes filtres que la liste.
- Ordre DOM : contexte avant décision.
