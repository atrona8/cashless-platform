---
work_package_id: WP14
title: 'Inventaire des champs (format, test) et listes de choix : account à jurisdictions'
dependencies: [WP01]
requirement_refs:
- FR-020
- FR-021
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: 4deff71eb36d592af596b796610ae758a1d032fa
created_at: '2026-12-09T14:31:26.213824+00:00'
subtasks: [T061, T062, T063, T064, T065]
phase: Phase 4 - Menu, inventaire, langues
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/events/
create_intent:
- apps/back-office/test/ui/field-inventory/field-inventory.test.ts
- apps/back-office/test/ui/field-inventory/wp14.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/account/**/*.tsx
- apps/back-office/src/features/account/**/*.ts
- apps/back-office/src/features/account/messages.fr.json
- apps/back-office/src/features/account/messages.en.json
- apps/back-office/test/ui/account/**
- apps/back-office/src/features/anomalies/**/*.tsx
- apps/back-office/src/features/anomalies/**/*.ts
- apps/back-office/src/features/anomalies/messages.fr.json
- apps/back-office/src/features/anomalies/messages.en.json
- apps/back-office/test/ui/anomalies/**
- apps/back-office/src/features/app-ledger/**/*.tsx
- apps/back-office/src/features/app-ledger/**/*.ts
- apps/back-office/src/features/app-ledger/messages.fr.json
- apps/back-office/src/features/app-ledger/messages.en.json
- apps/back-office/test/ui/app-ledger/**
- apps/back-office/src/features/app-mode/**/*.tsx
- apps/back-office/src/features/app-mode/**/*.ts
- apps/back-office/src/features/app-mode/messages.fr.json
- apps/back-office/src/features/app-mode/messages.en.json
- apps/back-office/test/ui/app-mode/**
- apps/back-office/src/features/approvals/**/*.tsx
- apps/back-office/src/features/approvals/**/*.ts
- apps/back-office/src/features/approvals/messages.fr.json
- apps/back-office/src/features/approvals/messages.en.json
- apps/back-office/test/ui/approvals/**
- apps/back-office/src/features/closed-days/**/*.tsx
- apps/back-office/src/features/closed-days/**/*.ts
- apps/back-office/src/features/closed-days/messages.fr.json
- apps/back-office/src/features/closed-days/messages.en.json
- apps/back-office/test/ui/closed-days/**
- apps/back-office/src/features/closed-days/messages.es.json
- apps/back-office/src/features/closed-days/messages.it.json
- apps/back-office/src/features/closed-days/messages.pt.json
- apps/back-office/src/features/closing/**/*.tsx
- apps/back-office/src/features/closing/**/*.ts
- apps/back-office/src/features/closing/messages.fr.json
- apps/back-office/src/features/closing/messages.en.json
- apps/back-office/test/ui/closing/**
- apps/back-office/src/features/contracts/**/*.tsx
- apps/back-office/src/features/contracts/**/*.ts
- apps/back-office/src/features/contracts/messages.fr.json
- apps/back-office/src/features/contracts/messages.en.json
- apps/back-office/test/ui/contracts/**
- apps/back-office/src/features/enrollment/**/*.tsx
- apps/back-office/src/features/enrollment/**/*.ts
- apps/back-office/src/features/enrollment/messages.fr.json
- apps/back-office/src/features/enrollment/messages.en.json
- apps/back-office/test/ui/enrollment/**
- apps/back-office/src/features/event-settings/**/*.tsx
- apps/back-office/src/features/event-settings/**/*.ts
- apps/back-office/src/features/event-settings/messages.fr.json
- apps/back-office/src/features/event-settings/messages.en.json
- apps/back-office/test/ui/event-settings/**
- apps/back-office/src/features/events/**/*.tsx
- apps/back-office/src/features/events/**/*.ts
- apps/back-office/src/features/events/messages.fr.json
- apps/back-office/src/features/events/messages.en.json
- apps/back-office/test/ui/events/**
- apps/back-office/src/features/finance/**/*.tsx
- apps/back-office/src/features/finance/**/*.ts
- apps/back-office/src/features/finance/messages.fr.json
- apps/back-office/src/features/finance/messages.en.json
- apps/back-office/test/ui/finance/**
- apps/back-office/src/features/jurisdictions/**/*.tsx
- apps/back-office/src/features/jurisdictions/**/*.ts
- apps/back-office/src/features/jurisdictions/messages.fr.json
- apps/back-office/src/features/jurisdictions/messages.en.json
- apps/back-office/test/ui/jurisdictions/**
- apps/back-office/test/ui/field-inventory/field-inventory.test.ts
- apps/back-office/test/ui/field-inventory/wp14.json
role: implementer
tags: []
---
# Work Package Prompt: WP14 — Inventaire des champs (format, test) et listes de choix : account à jurisdictions

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US6 ; interfaces § 3, § 4, § 5
- `packages/contracts/openapi.yaml` (énumérations des corps et paramètres)
- les dossiers listés : account, anomalies, app-ledger, app-mode, approvals, closed-days, closing, contracts, enrollment, event-settings, events, finance, jurisdictions

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP14 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Poser le format et le test de l'inventaire des champs, puis inventorier et convertir en listes les champs à valeur connue des dossiers account, anomalies, app-ledger, app-mode, approvals, closed-days, closing, contracts, enrollment, event-settings, events, finance, jurisdictions.

## Subtasks

### T061 — Format et test

`test/ui/field-inventory/field-inventory.test.ts` : lit tous les `*.json` du dossier ; valide le format (interfaces § 5) ;
`libre` exige une justification ; refuse `libre` sur un champ dont le nom correspond à un paramètre ou une propriété
`enum` du corps de l'opération que l'écran appelle (correspondance par `source`/opération du fragment et nom de champ) ;
le fichier cité existe et contient le champ. Prouver la sensibilité (un fragment fautif fait échouer).

### T062 à T064 — Dossiers

Pour chaque dossier (account, anomalies, app-ledger, app-mode, approvals, closed-days, closing, contracts : T062 ;
enrollment, event-settings, events : T063 ; finance, jurisdictions : T064) : relever chaque `Input`, `select`,
`Textarea` ; tout champ à valeur connue devient `Combobox` (énumération du contrat, pays par
`Intl.DisplayNames`, devise, fuseau, clé de réglage, identifiant tiré d'une lecture existante du rôle), `DateField` pour
les dates ; les `<select>` natifs à classe locale deviennent `Combobox` quand la liste dépasse 8 options ou vient d'une
lecture ; le reste justifié (texte libre, montant, référence externe). Textes ajoutés : fr et en (es, it, pt seulement
pour `closed-days`, déjà traduit). Ne pas changer les appels à l'API ni les droits.

### T065 — Fragment

`field-inventory/wp14.json` : une entrée par champ des dossiers ci-dessus.

## Owned files

- `apps/back-office/src/features/account/**/*.tsx`
- `apps/back-office/src/features/account/**/*.ts`
- `apps/back-office/src/features/account/messages.fr.json`
- `apps/back-office/src/features/account/messages.en.json`
- `apps/back-office/test/ui/account/**`
- `apps/back-office/src/features/anomalies/**/*.tsx`
- `apps/back-office/src/features/anomalies/**/*.ts`
- `apps/back-office/src/features/anomalies/messages.fr.json`
- `apps/back-office/src/features/anomalies/messages.en.json`
- `apps/back-office/test/ui/anomalies/**`
- `apps/back-office/src/features/app-ledger/**/*.tsx`
- `apps/back-office/src/features/app-ledger/**/*.ts`
- `apps/back-office/src/features/app-ledger/messages.fr.json`
- `apps/back-office/src/features/app-ledger/messages.en.json`
- `apps/back-office/test/ui/app-ledger/**`
- `apps/back-office/src/features/app-mode/**/*.tsx`
- `apps/back-office/src/features/app-mode/**/*.ts`
- `apps/back-office/src/features/app-mode/messages.fr.json`
- `apps/back-office/src/features/app-mode/messages.en.json`
- `apps/back-office/test/ui/app-mode/**`
- `apps/back-office/src/features/approvals/**/*.tsx`
- `apps/back-office/src/features/approvals/**/*.ts`
- `apps/back-office/src/features/approvals/messages.fr.json`
- `apps/back-office/src/features/approvals/messages.en.json`
- `apps/back-office/test/ui/approvals/**`
- `apps/back-office/src/features/closed-days/**/*.tsx`
- `apps/back-office/src/features/closed-days/**/*.ts`
- `apps/back-office/src/features/closed-days/messages.fr.json`
- `apps/back-office/src/features/closed-days/messages.en.json`
- `apps/back-office/test/ui/closed-days/**`
- `apps/back-office/src/features/closed-days/messages.es.json`
- `apps/back-office/src/features/closed-days/messages.it.json`
- `apps/back-office/src/features/closed-days/messages.pt.json`
- `apps/back-office/src/features/closing/**/*.tsx`
- `apps/back-office/src/features/closing/**/*.ts`
- `apps/back-office/src/features/closing/messages.fr.json`
- `apps/back-office/src/features/closing/messages.en.json`
- `apps/back-office/test/ui/closing/**`
- `apps/back-office/src/features/contracts/**/*.tsx`
- `apps/back-office/src/features/contracts/**/*.ts`
- `apps/back-office/src/features/contracts/messages.fr.json`
- `apps/back-office/src/features/contracts/messages.en.json`
- `apps/back-office/test/ui/contracts/**`
- `apps/back-office/src/features/enrollment/**/*.tsx`
- `apps/back-office/src/features/enrollment/**/*.ts`
- `apps/back-office/src/features/enrollment/messages.fr.json`
- `apps/back-office/src/features/enrollment/messages.en.json`
- `apps/back-office/test/ui/enrollment/**`
- `apps/back-office/src/features/event-settings/**/*.tsx`
- `apps/back-office/src/features/event-settings/**/*.ts`
- `apps/back-office/src/features/event-settings/messages.fr.json`
- `apps/back-office/src/features/event-settings/messages.en.json`
- `apps/back-office/test/ui/event-settings/**`
- `apps/back-office/src/features/events/**/*.tsx`
- `apps/back-office/src/features/events/**/*.ts`
- `apps/back-office/src/features/events/messages.fr.json`
- `apps/back-office/src/features/events/messages.en.json`
- `apps/back-office/test/ui/events/**`
- `apps/back-office/src/features/finance/**/*.tsx`
- `apps/back-office/src/features/finance/**/*.ts`
- `apps/back-office/src/features/finance/messages.fr.json`
- `apps/back-office/src/features/finance/messages.en.json`
- `apps/back-office/test/ui/finance/**`
- `apps/back-office/src/features/jurisdictions/**/*.tsx`
- `apps/back-office/src/features/jurisdictions/**/*.ts`
- `apps/back-office/src/features/jurisdictions/messages.fr.json`
- `apps/back-office/src/features/jurisdictions/messages.en.json`
- `apps/back-office/test/ui/jurisdictions/**`
- `apps/back-office/test/ui/field-inventory/field-inventory.test.ts`
- `apps/back-office/test/ui/field-inventory/wp14.json`

## Definition of Done

- Test d'inventaire vert et prouvé sensible
- Champs à valeur connue convertis ; libres justifiés
- Tests UI des dossiers touchés verts
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
