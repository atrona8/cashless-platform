---
work_package_id: WP18
title: 'Traductions portugaises (pt-PT)'
dependencies: [WP13, WP14, WP15]
requirement_refs:
- FR-012
- NFR-001
- C-007
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T076, T077, T078]
phase: 'Phase 4 - Menu, inventaire, langues'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/features/'
create_intent:
- apps/back-office/src/features/account/messages.pt.json
- apps/back-office/src/features/app-ledger/messages.pt.json
- apps/back-office/src/features/app-mode/messages.pt.json
- apps/back-office/src/features/closing/messages.pt.json
- apps/back-office/src/features/contracts/messages.pt.json
- apps/back-office/src/features/enrollment/messages.pt.json
- apps/back-office/src/features/event-settings/messages.pt.json
- apps/back-office/src/features/jurisdictions/messages.pt.json
- apps/back-office/src/features/media-batches/messages.pt.json
- apps/back-office/src/features/merchant-space/messages.pt.json
- apps/back-office/src/features/merchants/messages.pt.json
- apps/back-office/src/features/offline-policy/messages.pt.json
- apps/back-office/src/features/operator-dashboard/messages.pt.json
- apps/back-office/src/features/operator-preferences/messages.pt.json
- apps/back-office/src/features/operators/messages.pt.json
- apps/back-office/src/features/organizers/messages.pt.json
- apps/back-office/src/features/payouts/messages.pt.json
- apps/back-office/src/features/platform-identity/messages.pt.json
- apps/back-office/src/features/platform/messages.pt.json
- apps/back-office/src/features/tag-keys/messages.pt.json
- apps/back-office/src/features/vendors/messages.pt.json
execution_mode: code_change
owned_files:
- apps/back-office/src/features/account/messages.pt.json
- apps/back-office/src/features/anomalies/messages.pt.json
- apps/back-office/src/features/app-ledger/messages.pt.json
- apps/back-office/src/features/app-mode/messages.pt.json
- apps/back-office/src/features/approvals/messages.pt.json
- apps/back-office/src/features/audit/messages.pt.json
- apps/back-office/src/features/closing/messages.pt.json
- apps/back-office/src/features/config/messages.pt.json
- apps/back-office/src/features/contracts/messages.pt.json
- apps/back-office/src/features/devices/messages.pt.json
- apps/back-office/src/features/enrollment/messages.pt.json
- apps/back-office/src/features/event-settings/messages.pt.json
- apps/back-office/src/features/events/messages.pt.json
- apps/back-office/src/features/finance/messages.pt.json
- apps/back-office/src/features/jurisdictions/messages.pt.json
- apps/back-office/src/features/kyc/messages.pt.json
- apps/back-office/src/features/media-batches/messages.pt.json
- apps/back-office/src/features/media/messages.pt.json
- apps/back-office/src/features/merchant-space/messages.pt.json
- apps/back-office/src/features/merchants/messages.pt.json
- apps/back-office/src/features/offline-policy/messages.pt.json
- apps/back-office/src/features/operator-dashboard/messages.pt.json
- apps/back-office/src/features/operator-preferences/messages.pt.json
- apps/back-office/src/features/operators/messages.pt.json
- apps/back-office/src/features/organizers/messages.pt.json
- apps/back-office/src/features/payouts/messages.pt.json
- apps/back-office/src/features/platform-identity/messages.pt.json
- apps/back-office/src/features/platform/messages.pt.json
- apps/back-office/src/features/psp/messages.pt.json
- apps/back-office/src/features/sales/messages.pt.json
- apps/back-office/src/features/search/messages.pt.json
- apps/back-office/src/features/tag-keys/messages.pt.json
- apps/back-office/src/features/vendors/messages.pt.json
tags: []
---
# Work Package Prompt: WP18 — Traductions portugaises (pt-PT)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `docs/i18n/glossaire.md` (obligatoire), interfaces § 4
- `npm run i18n:status -w @cashless/back-office` (colonne pt)
- pour chaque lot : `messages.fr.json` (référence) et `messages.en.json` (aide au sens)

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP13, WP14, WP15 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP18 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Traduire en pt tous les lots de textes encore à traduire : 0 clé manquante dans cette langue.

## Subtasks

### T076 — Lots account, anomalies, app-ledger, app-mode, approvals, audit, closing, config, contracts, devices, enrollment, event-settings, events, finance

### T077 — Lots jurisdictions, kyc, media-batches, media, merchant-space, merchants, offline-policy, operator-dashboard, operator-preferences, operators, organizers, payouts, platform-identity, platform, psp, sales, search, tag-keys, vendors

Pour chaque lot : `messages.pt.json` complet, mêmes clés que le français, mêmes variables `{x}`, aucune valeur
vide, aucun HTML ; termes du glossaire ; registre administratif, phrases courtes, ponctuation de la langue ; ne pas
traduire les codes, identifiants ni noms d'opérations. Libellés d'énumération et d'audit compris.

### T078 — Contrôle de la langue

`npm run i18n:status -w @cashless/back-office` : colonne pt à 100 % (les entrées de dette de pt apparaissent
« soldées » : normal, `scripts/i18n-dette.json` appartient à WP01 et sera nettoyé à la consolidation, ne pas l'éditer) ;
jest `test/ui/i18n-*.test.ts` vert.
Le relecteur relit le sens d'un échantillon de 10 % des clés de chaque lot contre le français et le glossaire.

## Owned files

- `apps/back-office/src/features/account/messages.pt.json`
- `apps/back-office/src/features/anomalies/messages.pt.json`
- `apps/back-office/src/features/app-ledger/messages.pt.json`
- `apps/back-office/src/features/app-mode/messages.pt.json`
- `apps/back-office/src/features/approvals/messages.pt.json`
- `apps/back-office/src/features/audit/messages.pt.json`
- `apps/back-office/src/features/closing/messages.pt.json`
- `apps/back-office/src/features/config/messages.pt.json`
- `apps/back-office/src/features/contracts/messages.pt.json`
- `apps/back-office/src/features/devices/messages.pt.json`
- `apps/back-office/src/features/enrollment/messages.pt.json`
- `apps/back-office/src/features/event-settings/messages.pt.json`
- `apps/back-office/src/features/events/messages.pt.json`
- `apps/back-office/src/features/finance/messages.pt.json`
- `apps/back-office/src/features/jurisdictions/messages.pt.json`
- `apps/back-office/src/features/kyc/messages.pt.json`
- `apps/back-office/src/features/media-batches/messages.pt.json`
- `apps/back-office/src/features/media/messages.pt.json`
- `apps/back-office/src/features/merchant-space/messages.pt.json`
- `apps/back-office/src/features/merchants/messages.pt.json`
- `apps/back-office/src/features/offline-policy/messages.pt.json`
- `apps/back-office/src/features/operator-dashboard/messages.pt.json`
- `apps/back-office/src/features/operator-preferences/messages.pt.json`
- `apps/back-office/src/features/operators/messages.pt.json`
- `apps/back-office/src/features/organizers/messages.pt.json`
- `apps/back-office/src/features/payouts/messages.pt.json`
- `apps/back-office/src/features/platform-identity/messages.pt.json`
- `apps/back-office/src/features/platform/messages.pt.json`
- `apps/back-office/src/features/psp/messages.pt.json`
- `apps/back-office/src/features/sales/messages.pt.json`
- `apps/back-office/src/features/search/messages.pt.json`
- `apps/back-office/src/features/tag-keys/messages.pt.json`
- `apps/back-office/src/features/vendors/messages.pt.json`

## Definition of Done

- 0 clé manquante en pt ; tests de traduction verts
- Glossaire suivi ; aucune variable ni balise divergente
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
