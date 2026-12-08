---
work_package_id: WP06
title: 'Back-office : appels au poste de supervision (SUP-01, SUP-02)'
dependencies: [WP01]
requirement_refs:
- FR-007
- NFR-004
- NFR-005
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: a62638f2c94a3bc5b02854ac354e814c4a4e6753
created_at: '2026-12-08T14:10:30.795692+00:00'
subtasks: [T027, T028, T029, T030]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/supervision/**
create_intent:
- apps/back-office/src/app/[locale]/(staff)/supervision/calls/[callId]/page.tsx
- apps/back-office/src/features/supervision/stand-calls-card.tsx
- apps/back-office/src/features/supervision/stand-call-screen.tsx
- apps/back-office/src/features/supervision/messages.es.json
- apps/back-office/src/features/supervision/messages.it.json
- apps/back-office/src/features/supervision/messages.pt.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/supervision/**
- apps/back-office/src/app/[locale]/(staff)/supervision/calls/**
- apps/back-office/test/ui/supervision/**
role: implementer
tags: []
---
# Work Package Prompt: WP06 — Back-office : appels au poste de supervision (SUP-01, SUP-02)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` US1, FR-004 à FR-007, NFR-004, NFR-005 ; maquettes SUP-01, SUP-02 (`docs/maquettes-backoffice-v2/html/SUP-01.html`, `SUP-02.html`) ;
- `apps/back-office/src/features/supervision/supervision-screen.tsx`, `use-supervisor-event.ts`, `blocked-vendors-screen.tsx`,
  leurs tests ; `src/lib/api/use-cursor-list.ts`, `src/lib/api/query-provider.tsx` ; une écriture du back-office (`src/lib/api/use-write.ts` ou équivalent).

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP01 (`merge-deps.sh`) ; l’essai réel attend WP03 à WP05 (relais simulé dans les tests). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Le superviseur voit les appels en tête de son poste, ouvre un appel, le prend en charge et le clôt.

## Subtask T027 — Carte des appels sur SUP-01

- `stand-calls-card.tsx` en tête de `supervision-screen.tsx` : appels `OPEN` (temps d'attente qui avance), puis
  `TAKEN` ; rafraîchissement **5 s** (`refetchInterval`, seulement onglet visible) ; texte ≥ 15 px, cibles ≥ 44 px.

## Subtask T028 — SUP-02 `supervision/calls/[callId]`

- Contexte (stand, terminal, motif, texte, horaires), bouton « Prendre en charge » (409 → message nommant le
  collègue), « Clore » avec résultat choisi dans une liste (`StandCallOutcome` sans `CANCELLED_BY_STAND`) ; raccourcis
  vers le terminal (SUP-04) et le personnel bloqué (SUP-07) ; lecture seule pour `ORGANIZER_ADMIN`/`OPERATOR_ADMIN`
  (`can('takeStandCall')`).

## Subtask T029 — Textes

- Cinq langues (`messages.{fr,en,es,it,pt}.json` ; `messages.ts` exporte les cinq) ; motifs et résultats traduits.

## Subtask T030 — Tests

- Carte (tri, attente, rafraîchissement simulé), SUP-02 (prise, conflit, clôture, lecture seule), aucun `style=`.
