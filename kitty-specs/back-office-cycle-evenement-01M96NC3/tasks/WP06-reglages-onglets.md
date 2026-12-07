---
work_package_id: WP06
title: Réglages par onglets et app festivalier
dependencies: [WP02]
requirement_refs:
- FR-004
- FR-005
- FR-006
- FR-016
- FR-017
- NFR-002
- NFR-005
- SC-004
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
subtasks: [T023, T024, T025, T026]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/event-settings/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/settings/page.tsx
- apps/back-office/src/features/event-settings/event-settings.tsx
- apps/back-office/src/features/event-settings/diff.ts
- apps/back-office/test/ui/event-settings/event-settings.test.tsx
- apps/back-office/test/ui/event-settings/diff.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/event-settings/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/settings/**
- apps/back-office/test/ui/event-settings/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Réglages par onglets et app festivalier

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0, §2 (`OrganizerOnly`), §3 et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/data-model.md` (onglets) ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : US3, FR-004 à FR-006,
  FR-016, NFR-002, SC-004 ;
- code : `apps/back-office/src/features/config/` (configuration résolue, modèle de formulaire), `apps/back-office/src/features/psp/change-request-dialog.tsx`,
  `apps/back-office/src/lib/api/use-write.ts` ; schémas `EventUpdate`, `ResolvedEventConfig`, `EventUpdateAccepted` (ou équivalent) ;
  PNG `ORG-04.png`, `ORG-20.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Écran de réglages d'un événement par onglets (ORG-04) et onglet de l'app festivalier (ORG-20), à partir de la
configuration résolue (`getResolvedEventConfig`). Écriture : `updateEvent`. Réservé à l'organisateur (`OrganizerOnly`,
`RequireOperation op="getResolvedEventConfig"`).

## Subtask T023 — Onglets et valeurs de départ

- `settings/page.tsx` + `event-settings.tsx` avec le composant `Tabs` : général (nom, dates, contrat, législation) ;
  identité et bracelets ; argent (détenteur des fonds, plafonds, délais) ; synchronisation et terminaux (délais,
  tentatives, rétention) ; app festivalier (ORG-20). Valeurs de départ = configuration résolue ; seuls les champs que
  `EventUpdate` admet **et que l'organisateur règle** sont éditables, les autres en lecture. Aucun champ inventé.
- **Champs répartis par rôle** (interfaces §3 bis, d'après la description de `updateEvent` et `EventUpdate`) : clés de
  `ORGANIZER_ADMIN` (éditables) : `name`, `starts_at`, `ends_at`, `jurisdiction_id`, `contract_id`, `funds_holder`
  (seulement en `DRAFT`), `funds_holder_party_id`, `identity_mode`, `activation_modes`, `lost_media_policy`,
  `cash_refund_single_max`, `reversal_window_minutes` ; clés de `OPERATOR_ADMIN` (toutes les autres de `EventUpdate`,
  par ex. les réglages de terminaux) : lecture seule. Un onglet qui mêle les deux n'envoie que les clés de
  l'organisateur : **un envoi par rôle**, jamais de clés de deux rôles dans la même requête. La clé `status` n'est
  **jamais** envoyée.

## Subtask T024 — Seules les valeurs changées

- `diff.ts` : fonction pure `changedFields(initial, current)` ; le corps de `updateEvent` ne contient **que** les champs
  modifiés (jamais l'événement entier). Rien à envoyer : bouton désactivé. Écriture par `useWrite` + `ReauthPrompt`,
  clé d'idempotence stable pour les nouveaux essais.

## Subtask T025 — Issues 200, 202, 409, 422

- `200` : valeurs **relues** (invalidation de la configuration résolue et de l'événement). `202` : `Banner` `gold`
  « en attente d'une seconde personne » avec lien vers la demande ; **aucune valeur locale présentée comme appliquée**
  (les champs reprennent la valeur résolue). `409` (`CONFLICT_STATE`, événement à partir de `CLOSING`) : message invitant à recharger, bouton de rechargement,
  formulaire en lecture seule. `422` : sous le champ, saisie conservée (hors bornes, `violations`) ; `422` aussi pour
  des clés de deux rôles (cas évité par l'envoi par rôle). `403` : clé d'un autre rôle, message dédié, saisie conservée.
  `400` : clé `status` (ne doit jamais partir). Messages par code stable (`messageForFailure`).

## Subtask T026 — Textes et tests

- `features/event-settings/messages.{fr,en}.json`. Tests `test/ui/event-settings/**` : corps limité aux champs changés
  (un test par onglet) ; un cas par réponse du contrat : `200` (`DRAFT`), `202` (`LIVE` : bandeau, valeurs non
  appliquées, lien), `409` (`CLOSING` : lecture seule, rechargement), `422` (hors bornes sous le champ), `403` (clé d'un
  autre rôle), `400` (clé `status`, jamais envoyée : le corps n'en contient aucune) ; champs du prestataire en lecture
  seule et absents du corps ; aucun corps ne mêle des clés de deux rôles ; réauthentification
  (**NFR-002**) puis envoi avec la même clé ; autre rôle → accès refusé ; aucun `style`. **Contrôle positif** : envoie
  l'événement entier ; le test de corps échoue.

## Points de sécurité

- Aucune garde retirée. Un réglage soumis à deux n'est jamais présenté comme appliqué (SC-004).

## Definition of Done

- `npx jest test/ui/event-settings --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier propres.
- Note : champs éditables retenus par onglet, écarts éventuels au contrat.

## Ce que le relecteur doit casser

- Un corps qui contient des champs non modifiés ; une valeur locale montrée après un `202`.
- Un `409` sans invitation à recharger ; un `422` affiché hors du champ ; une saisie perdue.
- Un envoi sans réauthentification ; une nouvelle clé d'idempotence au nouvel essai.
- Un champ absent du schéma `EventUpdate` ; un texte absent en anglais ; un `style`.
