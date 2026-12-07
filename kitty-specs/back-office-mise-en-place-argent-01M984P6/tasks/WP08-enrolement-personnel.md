---
work_package_id: WP08
title: Enrôlement des terminaux et personnel
dependencies: [WP06]
requirement_refs:
- FR-003
- FR-004
- FR-018
- NFR-001
- NFR-004
- SC-003
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 03f560f34c658ae808c9393bdf8d7e0bc458f103
created_at: '2026-12-07T13:18:46.401893+00:00'
subtasks: [T035, T036, T037, T038, T039]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/enrollment/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/devices/enrollment-codes/page.tsx
- apps/back-office/src/app/[locale]/(staff)/staff/page.tsx
- apps/back-office/src/features/enrollment/enrollment-dialog.tsx
- apps/back-office/src/features/staff/staff-screen.tsx
- apps/back-office/test/ui/enrollment/enrollment.test.tsx
- apps/back-office/test/ui/staff/staff.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/enrollment/**
- apps/back-office/src/features/staff/**
- apps/back-office/src/features/devices/devices-screen.tsx
- apps/back-office/src/app/[locale]/(staff)/devices/enrollment-codes/**
- apps/back-office/src/app/[locale]/(staff)/staff/**
- apps/back-office/test/ui/enrollment/**
- apps/back-office/test/ui/staff/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP08 — Enrôlement des terminaux et personnel

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US1 (scénario 2), FR-003, FR-004, NFR-001, SC-003 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` R7 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/plan.md`,
  « Contradictions signalées » n° 2 ;
- contrat : `createDeviceEnrollmentCode` (description : rejeu refusé, `personal_phone`, `KEYPAD_TPE`),
  `listDeviceEnrollmentCodes`, `listUsers`, `createUser`, `grantRole`, `revokeRole` (portées et rôles admis) ;
- code : `apps/back-office/src/features/devices/devices-screen.tsx`, `apps/back-office/src/lib/api/use-write.ts` (comportement après erreur réseau),
  `apps/back-office/src/features/organizers/create-organizer-dialog.tsx` ;
- PNG : `ORG-09.png`, `ORG-10.png`, `ORG-11.png`, `ORG-12.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Codes d'enrôlement des terminaux (ORG-09/10) et personnel avec ses rôles (ORG-11/12). Deux secrets possibles : le
code d'enrôlement (à affichage unique) ; aucun code d'activation n'est rendu par l'API (contradiction 2 du plan :
ORG-12 reste « partiel », rien à inventer).

## Subtask T035 — ORG-10 Code d'enrôlement

- `enrollment-dialog.tsx` : formulaire (événement, point de vente, nom du poste, `app_mode`, `kind`, `personal_phone`
  **sans défaut**, durée de validité) ; `personal_phone: true` impose `KEYPAD_TPE` (choix verrouillé, l'API juge).
  Envoi `createDeviceEnrollmentCode` par `useWrite`.
- `201` : le code (`XXXX-XXXX-XXXX`) s'affiche dans le dialogue avec l'expiration, bouton « J'ai noté le code » ; à la
  fermeture, effacé de l'état ; jamais dans l'URL, le stockage, la console ni le cache de requêtes.
- Erreur réseau ou 5xx après envoi : **pas de nouvel essai automatique ni manuel avec la même clé** (rejeu refusé par
  l'API) ; message « le code a peut-être été créé et perdu : créez-en un autre », nouveau formulaire. Vérifier que
  `useWrite` ne rejoue pas seul ; sinon le signaler (ne pas modifier `useWrite`).

## Subtask T036 — ORG-09 Liste et action

- Action « Code d'enrôlement » dans `devices-screen.tsx` (ouvre T035), visible si `can('createDeviceEnrollmentCode')`.
- Route `devices/enrollment-codes` : `listDeviceEnrollmentCodes` (résumés **sans code**), filtres du contrat.

## Subtask T037 — ORG-11 Personnel

- Route `staff` (`RequireOperation op="listUsers"`) : personnes (nom d'affichage, état, rôles actifs avec portée) ;
  retrait d'un rôle (`revokeRole`, confirmation, réauthentification) ; attribution (`grantRole` : rôle et portée
  admis par le contrat pour le rôle connecté ; `422`/`409` sous le champ).

## Subtask T038 — ORG-12 Nouveau membre

- Dialogue de création (`createUser` : champs du contrat) puis attribution d'un rôle (`grantRole`), enchaînés ;
  texte d'aide « le code d'activation viendra avec la connexion du personnel (mission E) ». E-mail et téléphone
  seulement dans le formulaire et la fiche, jamais dans la liste.

## Subtask T039 — Textes et tests

- `messages.{fr,en}.json` des deux fonctionnalités. Tests : code affiché une fois puis effacé à la fermeture ; absent
  de `window.location`, `localStorage`, `sessionStorage`, `console.*` (espions), du cache TanStack Query (inspection
  du `QueryClient`) ; erreur réseau → message « créez-en un autre » et **aucun second appel** ; `personal_phone`
  sans défaut ; `202` éventuel → bandeau ; double clic → un envoi ; personnel : attribution et retrait (corps exacts),
  liste sans e-mail ni téléphone ; rôle sans droit → accès refusé.

## Points de sécurité

- NFR-001 et SC-003 : un test par emplacement interdit. Un écart (ex. `useWrite` qui rejoue) se signale (règle 1).

## Definition of Done

- `npx jest test/ui/enrollment test/ui/staff test/ui/devices --selectProjects ui --runInBand` vert ; typecheck,
  eslint, prettier propres.

## Ce que le relecteur doit casser

- Le code présent après fermeture, dans le cache, l'URL ou une trace ; un nouvel envoi après erreur réseau.
- Un défaut à `personal_phone` ; un code d'activation inventé ; un e-mail dans la liste du personnel.
