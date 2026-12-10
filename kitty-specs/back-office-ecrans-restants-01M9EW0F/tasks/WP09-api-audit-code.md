---
work_package_id: WP09
title: "Audit d'un prestataire (COM-06) et code du caissier (ORG-12), API"
dependencies: ["WP01", "WP02"]
requirement_refs:
- FR-015
- FR-016
- NFR-006
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T041, T042, T043]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/cashier-access/
create_intent:
- apps/api/src/identity/cashier-access/cashier-access.module.ts
- apps/api/test/integration/audit/operator-audit-read.spec.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit-code-14m.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/audit-code-14m.cases.ts
- apps/api/test/integration/identity/cashier-access.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/audit/operator-audit-read.*'
- 'apps/api/src/identity/cashier-access/**'
- 'apps/api/test/integration/audit/operator-audit-read.spec.ts'
- 'apps/api/test/integration/identity/cashier-access.spec.ts'
- 'apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit-code-14m.cases.ts'
- 'apps/api/test/integration/end-to-end/x-roles-cases/audit-code-14m.cases.ts'
role: implementer
tags: []
---
# Work Package Prompt: WP09 — Audit d'un prestataire (COM-06) et code du caissier (ORG-12), API

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/research.md` R5 et R6, `<M>/contracts/contract-additions.md` lignes 18 et 19
- modèles : `apps/api/src/audit/audit-read.service.ts` (ne pas changer `listAuditEvents`), `identity/identity-tenant-context.ts`, `devices/enrollment-codes/` (code, HMAC, route `transient`), `identity/recent-auth.guard.ts`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP09 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01, WP02.

## Objective

Audit d'un prestataire (COM-06) et code du caissier (ORG-12), API : voir les sous-tâches ; exigences FR-015, FR-016, NFR-006.

## Subtasks

### T041 — `listOperatorAuditEvents`

`TenantAccess.actor(req, ['PLATFORM_ADMIN'])`, `TenantTx.run(operator_id)` ; `@RequireRecentAuth()` ; motif en-tête
`X-Audit-Reason` (décodé, 10 à 500, sinon 422 sans trace) ; mêmes filtres et schéma que `listAuditEvents` ; trace
`AUDIT_READ_BY_PLATFORM` dans la même transaction (`after = {reason, filters, page_size}`, acteur affiché
« Plateforme » au prestataire) ; une trace par page ; échec de la trace = échec de la lecture. Vérifier que le motif
n'est pas journalisé (journal des requêtes).

### T042 — `resendCashierAccess`

ORGANIZER_ADMIN seul, personne ayant un rôle CASHIER sur un événement de ses organisateurs (sinon 404 ; compte
désactivé : 409) ; `@RequireRecentAuth()` ; route `transient` ; code 8 chiffres `crypto.randomInt`, HMAC-SHA256 à clé
`CASHIER_CODE_HMAC_KEY` (≥ 32 octets, démarrage refusé sans elle en production), 72 h, annule le code ouvert ; audit
`CASHIER_ACCESS_CODE_ISSUED` sans code ni empreinte.

### T043 — Tests et cas

COM-06 : lignes du seul prestataire, trace visible chez lui, pas chez un autre, sans motif 422, sans réauthentification
401, rôle absent 403, prestataire inconnu 404, trace même pour une page vide. ORG-12 : code retrouvé dans **aucun**
journal, ligne d'audit, ligne d'idempotence ni réponse rejouée (rejeu : 409 sans code) ; nouveau code annule l'ancien.

## Owned files

- `apps/api/src/audit/operator-audit-read.*`
- `apps/api/src/identity/cashier-access/**`
- `apps/api/test/integration/audit/operator-audit-read.spec.ts`
- `apps/api/test/integration/identity/cashier-access.spec.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit-code-14m.cases.ts`
- `apps/api/test/integration/end-to-end/x-roles-cases/audit-code-14m.cases.ts`

## Definition of Done

- Les deux opérations servies ; NFR-006 prouvé par recherche du code émis
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
