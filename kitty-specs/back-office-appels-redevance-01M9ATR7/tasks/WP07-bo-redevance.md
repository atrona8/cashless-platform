---
work_package_id: WP07
title: 'Back-office : redevance (PLT-07) et vue du prestataire'
dependencies: [WP01]
requirement_refs:
- FR-015
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: 574daece4579b8aa316cc738b504d140a49d198b
created_at: '2026-12-08T14:11:17.498320+00:00'
subtasks: [T031, T032, T033, T034, T035]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/royalty/**
create_intent:
- apps/back-office/src/features/royalty/royalty-screen.tsx
- apps/back-office/src/features/royalty/messages.ts
- apps/back-office/src/app/[locale]/(staff)/platform/royalty/page.tsx
- apps/back-office/src/app/[locale]/(staff)/royalty/page.tsx
- apps/back-office/test/ui/royalty/royalty.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/royalty/**
- apps/back-office/src/app/[locale]/(staff)/platform/royalty/**
- apps/back-office/src/app/[locale]/(staff)/royalty/**
- apps/back-office/test/ui/royalty/**
role: implementer
tags: []
---
# Work Package Prompt: WP07 — Back-office : redevance (PLT-07) et vue du prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` US2, US3, FR-008 à FR-015, NFR-003 ; maquette PLT-07 (`docs/maquettes-backoffice-v2/html/PLT-07.html`) ;
- `apps/back-office/src/features/payouts/` (écran et dialogues de versement : motif à imiter), `src/components/reauth-prompt.tsx`,
  `src/components/write-dialog.tsx`, `src/components/money.tsx`.

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP01 (`merge-deps.sh`) ; l’essai réel attend WP03 à WP05 (relais simulé dans les tests). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

La plateforme suit et décide la redevance ; le prestataire voit ses lignes, confirme son paiement ou conteste.

## Subtask T031 — PLT-07 (plateforme)

- Onglets « À valider », « Contestées », « À payer », « Payées », « Bloquées » ; lignes échues en tête avec alerte ;
  colonnes prestataire, événement, devise, montant TTC (HT et taxe au détail).
- Bandeau permanent : « La redevance n'est pas soldée au grand livre ; le rapprochement avec les versements vient avec
  la mission F. Ne la payez pas aussi par un versement. » (traduit).

## Subtask T032 — Actions plateforme

- Valider (note obligatoire si contestée), Bloquer (motif ≥ 10), Débloquer ; réauthentification par le motif existant
  (`ReauthPrompt`) ; confirmations d'argent avec montant et devise en toutes lettres (GUIDE §5.11).

## Subtask T033 — Délai par prestataire

- Dans PLT-07, réglage du délai par prestataire (lecture + `setRoyaltyContestDelay`), « provisoire » affiché.

## Subtask T034 — Vue prestataire `/royalty`

- Ses lignes ; « J'ai payé » (date, référence) sur « À payer » ; « Contester » (motif) tant que non payée ni bloquée ;
  motif de blocage et note de validation visibles.

## Subtask T035 — Textes et tests

- Cinq langues ; tests : onglets, actions et refus (409/422/401), bandeau, vue prestataire, aucun `style=`.
