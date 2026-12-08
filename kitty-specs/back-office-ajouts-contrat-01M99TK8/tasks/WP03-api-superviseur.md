---
work_package_id: WP03
title: 'API : terminaux et vendeurs bloqués du superviseur'
dependencies: [WP01]
requirement_refs:
- FR-004
- FR-005
- NFR-001
- NFR-002
- NFR-005
- C-002
- C-003
- SC-003
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: 5ddca04e0ac86d6528577e81633fc9a79d605639
created_at: '2026-12-08T10:17:33.803540+00:00'
subtasks: [T010, T011, T012, T013, T014]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/devices/admin/
create_intent:
- apps/api/src/vendors/blocked-vendors.controller.ts
- apps/api/src/vendors/blocked-vendors.service.ts
- apps/api/test/integration/devices/device-admin-supervisor.spec.ts
- apps/api/test/integration/vendors/blocked-vendors.spec.ts
- apps/api/test/integration/end-to-end/x-roles-cases/blocked-vendors.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/devices-supervisor.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/blocked-vendors.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/devices/admin/device-admin.service.ts
- apps/api/src/devices/admin/device-admin.controller.ts
- apps/api/src/vendors/blocked-vendors.*.ts
- apps/api/src/vendors/vendors.module.ts
- apps/api/test/integration/devices/device-admin-supervisor.spec.ts
- apps/api/test/integration/vendors/blocked-vendors.spec.ts
- apps/api/test/integration/end-to-end/x-roles-cases/terminals.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/blocked-vendors.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/devices-supervisor.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/blocked-vendors.cases.ts
role: implementer
tags: []
---

# Work Package Prompt: WP03 — API : terminaux et vendeurs bloqués du superviseur

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`listEventBlockedVendors`, `BlockedVendor`, `x-roles` élargis), §2 (« Portée des
terminaux »), §3, ce prompt, puis seulement :

- `research.md` R2, R3 ; `spec.md` US2 ; `plan.md` « Contradictions signalées » (heure du blocage) ;
- `apps/api/src/devices/admin/device-admin.service.ts` et `.controller.ts` (en entier, courts) ;
- `apps/api/src/organization/tenant/tenant-access.ts` (`scopesHeld`, `TenantActor`) ;
- `apps/api/src/sales/sales.service.ts` l. 1-60 (`resolveChain`, `exercisedRole` : portée d'un rôle sur un événement) ;
- `packages/ledger-sql/migrations/0031_vendors.sql` (vue `vendor_public`, l. 117-140) ;
- `apps/api/src/vendors/vendors.module.ts`, `vendors.service.ts` (lecture de `vendor_public`) ;
- `x-roles-cases/terminals.cases.ts`, `backoffice-isolation-cases/sales.cases.ts`.

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Le seul élargissement de droit de la mission (ADR-326) : le `SUPERVISOR` lit la liste et le détail des terminaux de
**l'événement de son rattachement `EVENT`**, rien d'autre, et n'obtient **aucune** écriture. Plus une lecture
nouvelle : les vendeurs bloqués des commerçants participant à cet événement, sans déblocage.

## Subtask T010 — `deviceScope` en lecture et en écriture

- Remplacer `deviceScope(actor): string[] | null` par la forme de `interfaces-lots.md` §2
  (`deviceScope(actor, mode)` → `{ organizers, events }`) ; adapter `scopeClause` :
  `($n::uuid[] IS NULL OR d.event_id IN (SELECT e.id FROM event e WHERE e.operator_id = $1 AND e.organizer_id = ANY($n)) OR d.event_id = ANY($m::uuid[]))`.
  Attention : aujourd'hui `organizers = null` signifie « tout le prestataire » ; garde ce sens, et un superviseur
  seul doit avoir `organizers = []` (jamais `null`).
- `list` et `detail` (lecture) : `mode 'read'` ; `transition` : **`mode 'write'`** (n'appelle plus `detail` avec la
  portée de lecture ; une méthode interne `findInScope(client, actor, id, mode)` sert les deux).
- Contrôleur : `GET /devices` et `GET /devices/:device_id` admettent `['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'SUPERVISOR']` ;
  les trois `POST` gardent `DEVICE_ADMINS` inchangé.
- L'historique des statuts du détail reste lu pour un terminal déjà vérifié dans la portée.
- Superviseur sans rattachement `EVENT` → liste vide, détail 404.

## Subtask T011 — Tests des terminaux du superviseur

`apps/api/test/integration/devices/device-admin-supervisor.spec.ts` (base `cashless_wp03`), deux événements A et B
du même prestataire, un superviseur rattaché à A :
- liste → seulement les terminaux de A (y compris avec `event_id=<B>` en filtre : vide) ;
- détail d'un terminal de B → 404 ; d'un autre prestataire → 404 ; terminal sans événement → 404 ;
- `suspend`, `reactivate`, `revoke` sur un terminal de A → 403 (refus de rôle, aucun changement de statut en base) ;
- un `ORGANIZER_ADMIN` garde exactement sa portée d'avant (non-régression) ; un `OPERATOR_ADMIN` voit tout ;
- **test de borne** (règle 3) : un test unitaire de `deviceScope` qui échoue si `mode 'write'` rend un jour des
  événements, ou si un superviseur obtient `organizers = null`.
- Aucune donnée de clé dans la réponse : réutiliser l'assertion « aucun secret » de `device-secrets.spec.ts` si elle
  est importable, sinon vérifier l'absence de `public_key`, `cert_fingerprint`, `token`.

## Subtask T012 — `listEventBlockedVendors`

- `apps/api/src/vendors/blocked-vendors.{controller,service}.ts`, déclarés dans `vendors.module.ts`.
- Rôles `['OPERATOR_ADMIN', 'SUPERVISOR']`. Portée : `OPERATOR_ADMIN` du prestataire → tout événement du
  prestataire ; `SUPERVISOR` → l'événement doit être couvert par son rattachement (même règle que les ventes :
  `resolveChain`/`exercisedRole` si elle s'applique, sinon `scopesHeld(principal, 'SUPERVISOR', 'EVENT')`). Hors
  portée ou autre prestataire → 404.
- Requête (RLS) : `vendor_public v` où `v.locked = true` et `v.merchant_id IN (participations de l'événement)` ;
  nom du commerçant par `party` ; `locked_since` = `max(occurred_at)` de `audit_log` où `action = 'VENDOR_LOCKED'`,
  `object_type`/`object_id` du vendeur (vérifie les valeurs réellement écrites par le processus `vendor-pin`) ;
  absent → `null`. Jamais `pin_hash`, `failed_attempts`, `locked_at`.
- Tri et curseur §2 ; `limit` 50/200 ; curseur invalide → 422.

## Subtask T013 — Tests des vendeurs bloqués

`apps/api/test/integration/vendors/blocked-vendors.spec.ts` : vendeur bloqué d'un commerçant participant à A →
présent avec nom, commerçant, heure ; vendeur bloqué d'un commerçant non participant → absent ; vendeur actif → absent ;
superviseur de B sur A → 404 ; `MERCHANT_ADMIN` → 403 ; réponse sans clé `pin`, `hash`, `failed_attempts`,
`locked_at` (parcours récursif des clés) ; aucune ligne d'audit → `locked_since: null`.

## Subtask T014 — Cas de la matrice et d'isolement

- `terminals.cases.ts` : `SUPERVISOR` déclaré sur `listDevices`/`getDevice` (appel préparé avec un superviseur
  rattaché à l'événement du terminal) ; écritures inchangées.
- `blocked-vendors.cases.ts` (x-roles) ; `devices-supervisor.cases.ts` et `blocked-vendors.cases.ts` (isolement,
  personnel de B contre objets de A).

## Definition of Done

- `PGDATABASE=cashless_wp03 npx jest --runInBand test/integration/devices test/integration/vendors` vert (suites
  existantes des terminaux comprises : non-régression) ; typecheck API à 0 ; eslint du lot à 0.
- Aucune migration ni droit de base touché.

## Risques et consignes au relecteur (fichiers à faire relire par une personne : OP-N289)

- Chercher tout chemin où un superviseur obtient `organizers = null` (tout le prestataire).
- Vérifier que `transition` n'utilise jamais la portée de lecture.
- Essayer un terminal de B, un vendeur d'un commerçant non participant, un autre prestataire : 404.
