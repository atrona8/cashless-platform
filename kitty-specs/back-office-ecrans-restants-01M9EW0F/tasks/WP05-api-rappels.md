---
work_package_id: WP05
title: "Rappels de clôture et notifications (COM-08), API"
dependencies: ["WP01", "WP02"]
requirement_refs:
- FR-006
- FR-007
- NFR-002
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T025, T026, T027, T028]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/notifications/
create_intent:
- apps/api/src/notifications/notifications.module.ts
- apps/api/src/notifications/reminder-clock.port.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/notifications-14m.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/notifications-14m.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/notifications/**'
- 'apps/api/src/processes/maintenance.module.ts'
- 'apps/api/test/integration/notifications/**'
- 'apps/api/test/unit/notifications/**'
- 'apps/api/test/integration/end-to-end/backoffice-isolation-cases/notifications-14m.cases.ts'
- 'apps/api/test/integration/end-to-end/x-roles-cases/notifications-14m.cases.ts'
role: implementer
tags: []
---
# Work Package Prompt: WP05 — Rappels de clôture et notifications (COM-08), API

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/research.md` R3, `<M>/contracts/contract-additions.md` lignes 7 à 9, interfaces § 4 et § 5
- modèles : `apps/api/src/processes/worker.ts`, `maintenance.module.ts`, `apps/api/src/staff-profile/` (lecture de la personne, `TenantTx`)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP05 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01, WP02.

## Objective

Rappels de clôture et notifications (COM-08), API : voir les sous-tâches ; exigences FR-006, FR-007, NFR-002.

## Subtasks

### T025 — Travailleur

Travailleur `closing-reminders` dans le processus de maintenance (boucle de 5 s), appelle
`ops_issue_closing_reminders()` sans argument ; port `REMINDER_CLOCK` (réel : aucun instant passé ; faux : instant de
test, `isFake = true`). La garde de production du faux est posée par WP07 : ne pas éditer `bootstrap.ts`.

### T026 — Opérations

`listStaffNotifications`, `getStaffNotificationUnreadCount`, `markStaffNotificationRead` : portée = la personne du
jeton, jamais un paramètre ; personne de la plateforme : liste vide ; notification d'autrui : 404 ; marquage
idempotent, sans audit ; libellés construits à la lecture (aucun texte stocké).

### T027 — Tests

Bornes à la seconde (59 min 59 s : rien ; 1 h : un rappel ; +6 h − 1 s : rien) ; escalade unique au 4e cran ; arrêt à
l'étape atteinte ; `ends_at` nul : rien ; deux passages concurrents : une notification par (étape, numéro, personne) ;
personne désactivée ou rôle retiré : pas de destinataire ; NFR-002 sur horloge avancée.

### T028 — Cas

Isolement et `x-roles` des trois opérations.

## Owned files

- `apps/api/src/notifications/**`
- `apps/api/src/processes/maintenance.module.ts`
- `apps/api/test/integration/notifications/**`
- `apps/api/test/unit/notifications/**`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/notifications-14m.cases.ts`
- `apps/api/test/integration/end-to-end/x-roles-cases/notifications-14m.cases.ts`

## Definition of Done

- Rappels et escalades conformes à la cadence, prouvés aux bornes ; aucune donnée de festivalier
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
