---
work_package_id: WP07
title: Politique hors ligne de l'événement et d'un terminal
dependencies: [WP02]
requirement_refs:
- FR-007
- FR-008
- FR-016
- FR-017
- NFR-002
- NFR-005
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-cycle-evenement-01M96NC3
base_commit: 7c73936b4ac7a92ed1312e334013ffde82d62ea4
created_at: '2026-12-06T22:45:14.067304+00:00'
subtasks: [T027, T028, T029, T030]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/offline-policy/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/offline/page.tsx
- apps/back-office/src/features/offline-policy/offline-policy.tsx
- apps/back-office/test/ui/offline-policy/offline-policy.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/offline-policy/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/offline/**
- apps/back-office/test/ui/offline-policy/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Politique hors ligne de l'événement et d'un terminal

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0, §2 (`OrganizerOnly`), §3 et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : US4, FR-007, FR-008, FR-016, NFR-002 ;
- code : `apps/back-office/src/features/devices/` (liste des terminaux déjà au relais), `apps/back-office/src/features/psp/create-psp-dialog.tsx`,
  `apps/back-office/src/lib/api/use-write.ts` ; schémas `OfflinePolicy`, `OfflinePolicyLevelUpdate`, `EventOfflineRisk` ; PNG `ORG-05.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Consulter et modifier la politique hors ligne de l'événement, puis celle d'un terminal de l'événement (ORG-05), en
montrant si le terminal hérite de l'événement ou surcharge. Réservé à l'organisateur (`OrganizerOnly`,
`RequireOperation op="getEventOfflinePolicy"`).

## Subtask T027 — Politique de l'événement

- `offline/page.tsx` + `offline-policy.tsx` : lecture `getEventOfflinePolicy`, valeurs affichées telles que l'API les
  rend ; formulaire d'édition dont les champs sont ceux d'`OfflinePolicyLevelUpdate` (valeurs fermées tirées des types
  du contrat) ; écriture `setEventOfflinePolicy` (`useWrite` + `ReauthPrompt`, clé stable), puis **relecture** et
  affichage de la valeur lue (pas de la saisie).
- Le droit d'écriture suit `can('setEventOfflinePolicy')` ; sinon lecture seule.

## Subtask T028 — Politique d'un terminal

- Sélecteur de terminal (liste des terminaux de l'événement par la lecture **déjà au relais**, identifiants par
  `ObjectLabel type="device"`) ; `getDeviceOfflinePolicy` ; l'écran dit « hérite de l'événement » ou « surcharge
  l'événement » d'après la réponse de l'API (ne le déduis pas par comparaison locale si le schéma porte l'indication) ;
  `setDeviceOfflinePolicy` comme T027.

## Subtask T029 — Refus et conflits

- `422` : message sous le champ, saisie conservée. `409` : invitation à recharger. Autres codes : `messageForFailure`.
  `202` éventuel : bandeau `gold` de interfaces §0.4.

## Subtask T030 — Textes et tests

- `features/offline-policy/messages.{fr,en}.json`. Tests `test/ui/offline-policy/**` : lecture, modification puis
  relecture (valeur affichée = valeur relue), héritage/surcharge affiché, `422` sous le champ avec saisie gardée,
  `409`, réauthentification (**NFR-002**, un test pour chaque écriture), lecture seule sans le droit, autre rôle →
  accès refusé, aucun `style`. **Contrôle positif** : affiche la saisie au lieu de la valeur relue ; un test échoue.

## Points de sécurité

- Réglage de sécurité financière : aucune garde retirée ; la valeur affichée après écriture est celle de l'API.

## Definition of Done

- `npx jest test/ui/offline-policy --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier propres.
- Note : lecture de terminaux utilisée, champs retenus.

## Ce que le relecteur doit casser

- Une valeur affichée qui n'est pas celle relue de l'API ; une écriture sans réauthentification.
- Un `422` perdu ou affiché hors du champ ; une saisie effacée après refus.
- Héritage/surcharge faux ; un terminal d'un autre événement proposé.
- Un texte absent en anglais ; un `style` ; une opération non listée appelée.
