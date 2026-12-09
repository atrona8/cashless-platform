---
work_package_id: WP06
title: 'Back-office : supervision (SUP-01, SUP-03, SUP-04, SUP-07)'
dependencies: [WP01]
requirement_refs:
- FR-004
- FR-005
- FR-006
- NFR-004
- C-003
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: 22901139860533ed3bc886cdfef83d1dd5b90284
created_at: '2026-12-08T10:29:51.081242+00:00'
subtasks: [T025, T026, T027, T028]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/supervision/
create_intent:
- apps/back-office/src/features/supervision/messages.fr.json
- apps/back-office/src/features/supervision/messages.en.json
- apps/back-office/src/features/supervision/messages.ts
- apps/back-office/src/app/[locale]/(staff)/supervision/page.tsx
- apps/back-office/src/app/[locale]/(staff)/supervision/blocked-vendors/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/supervision/**
- apps/back-office/src/features/devices/**
- apps/back-office/src/app/[locale]/(staff)/supervision/**
- apps/back-office/src/app/[locale]/(staff)/devices/page.tsx
- apps/back-office/src/app/[locale]/(staff)/devices/[deviceId]/**
- apps/back-office/test/ui/supervision/**
- apps/back-office/test/ui/devices/**
role: implementer
tags: []
---

# Work Package Prompt: WP06 — Back-office : supervision (SUP-01, SUP-03, SUP-04, SUP-07)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`BlockedVendor`), §4, ce prompt, puis seulement :

- `spec.md` US2, FR-004 à FR-006, cas limites (plusieurs événements, rôle retiré) ;
- `src/features/devices/devices-screen.tsx`, `device-detail.tsx`, `device-actions.tsx` (les actions sont déjà
  filtrées par `can`) et leurs tests `test/ui/devices/` ;
- `src/app/[locale]/(staff)/shell/shell-context.tsx` (`space`), `src/lib/nav/profile.ts` (espaces `SUP`) ;
- `src/lib/api/use-cursor-list.ts` ; un écran voisin (`src/features/vendors/vendors-screen.tsx`).

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Donner au superviseur un poste de terrain en **lecture seule** : terminaux et personnel bloqué de son événement, accès
aux bracelets. Aucune écriture n'est montrée (C-003) ; l'API refuse de toute façon.

## Subtask T025 — Poste de supervision SUP-01 (`/[locale]/supervision`)

- Événement courant : espace `SUP` (`scopeType === 'EVENT'`, `scopeId`) ; plusieurs espaces → la coque fait choisir ;
  aucun → message « aucun événement rattaché ».
- Trois cartes indépendantes (chacune son `ErrorBanner`) : terminaux (comptes par statut via
  `useBoundedItems('listDevices', { event_id })`, lien vers SUP-03) ; vendeurs bloqués (nombre, lien vers SUP-07) ;
  bracelets (lien vers l'écran existant des bracelets/recherche si `can(...)`, sinon rien). Aucun appel des stands
  (mission 14i) : une ligne « Appels des stands : bientôt » n'est **pas** ajoutée — rien n'est affiché.

## Subtask T026 — Terminaux SUP-03 et détail SUP-04

- `devices-screen.tsx` : pour un superviseur (pas `can('suspendDevice')`, espace `SUP`), forcer le filtre
  `event_id` = événement de l'espace (lu aussi depuis `?eventId=` s'il correspond à un espace `SUP`, sinon ignoré) ;
  masquer les boutons d'enrôlement (déjà par `can`) ; titre « Terminaux de l'événement ».
- `device-detail.tsx` : aucun bouton d'action pour le superviseur (vérifier que `device-actions` rend vide) ;
  404 → message « terminal introuvable dans votre événement ».
- Non-régression : `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` voient exactement l'écran d'avant (tests existants verts).

## Subtask T027 — Personnel bloqué SUP-07 (`/[locale]/supervision/blocked-vendors`)

- `useCursorList('listEventBlockedVendors', { event_id })` : nom, commerçant, « bloqué depuis » (`DateTime`, ou
  « heure inconnue » si `null`).
- **Aucun bouton de déblocage** ; consigne visible : « Le déblocage se fait par le commerçant ou le prestataire :
  appelez le responsable du commerçant. »
- État vide : « Aucun vendeur bloqué. »

## Subtask T028 — Textes et tests

- `src/features/supervision/messages.{fr,en}.json` complets ; textes ajoutés à `features/devices/messages.*.json`
  aussi en fr et en.
- `test/ui/supervision/` : poste (trois cartes, une en erreur n'empêche pas les autres) ; SUP-07 (liste, heure
  inconnue, aucun bouton de déblocage, consigne) ; aucun espace `SUP` → message.
- `test/ui/devices/` : superviseur → filtre `event_id` forcé dans l'appel au relais, aucune action rendue ;
  opérateur inchangé.
- Commande : `cd apps/back-office && npx jest test/ui/supervision test/ui/devices test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- Tests verts ; typecheck du back-office à 0 ; eslint du lot à 0 ; aucun `style=`.

## Risques et consignes au relecteur

- Aucune écriture rendue au superviseur (chercher `suspend`, `revoke`, `reactivate`, `unlock` dans le rendu).
- L'événement envoyé vient de l'espace de la personne ; un `eventId` d'adresse hors de ses espaces est ignoré.
