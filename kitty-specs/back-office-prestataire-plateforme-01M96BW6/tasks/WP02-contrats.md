---
work_package_id: WP02
title: Contrats partagés
dependencies: [WP01]
requirement_refs:
- FR-004
- FR-007
- FR-015
- FR-017
- SC-002
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-prestataire-plateforme-01M96BW6
base_commit: c572e15da347fbb56c4e0d22c15393415288935d
created_at: '2026-12-06T19:30:29.831091+00:00'
subtasks: [T005, T006, T007, T008]
phase: Phase 2 - Composants partagés
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/contracts/
create_intent:
- apps/back-office/src/features/contracts/contracts-panel.tsx
- apps/back-office/test/ui/contracts/contracts-panel.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/contracts/**
- apps/back-office/test/ui/contracts/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Contrats partagés

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §0 et §2 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/research.md` R-03, R-04, R-05 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : US2, FR-004, FR-007, FR-015, FR-017 ;
- schémas `Contract`, `ContractVersionCreate`, `PlatformContractCreate`, `OrganizerContractCreate` de `packages/contracts/openapi.yaml` ;
- modèles : `apps/back-office/src/features/psp/change-request-dialog.tsx` (202), `apps/back-office/src/features/psp/create-psp-dialog.tsx` et
  `apps/back-office/src/features/kyc/kyc-form.tsx` (formulaire à plusieurs champs + `useWrite` + `ReauthPrompt`) ; PNG
  `docs/maquettes-backoffice-v2/png/PLT-04.png`, `OPE-05.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Un composant `ContractsPanel` (signature d'interfaces §2) partagé par la fiche d'un prestataire (contrat
plateforme–prestataire) et celle d'un organisateur (contrat prestataire–organisateur) : versions, premier contrat,
nouvelle version à deux personnes.

## Subtask T005 — Versions

- Lecture `listPlatformContracts` (`operator_id`) ou `listOrganizerContracts` (`operator_id`, `organizer_id`) ; tableau
  des versions (version, date d'effet `DateTime long`, mode de redevance, porteurs, part des soldes en points de base
  affichée en pourcentage avec la valeur brute, base des frais, porteur des rétrofacturations). État vide : « Aucun
  contrat ».

## Subtask T006 — Premier contrat

- Sans contrat et avec `can(createPlatformContract|createOrganizerContract)` : bouton « Créer le contrat » ; formulaire
  des champs requis du schéma de création (date d'effet, mode de redevance, etc.), listes fermées pour les énumérés
  (valeurs des types du contrat). Réponse `201` : liste invalidée. Refus sous le champ.

## Subtask T007 — Nouvelle version

- Avec un contrat : « Nouvelle version » (si `can(...Version)`), formulaire `ContractVersionCreate` prérempli depuis la
  version la plus récente, date d'effet obligatoire. Réponse `202` : `Banner` `gold` « Demande créée, en attente d'une
  seconde personne » + lien vers la demande ; la liste des versions ne change pas.

## Subtask T008 — Tests

- `test/ui/contracts/contracts-panel.test.tsx` : liste ; état vide + création (corps envoyé, clé d'idempotence stable au
  second envoi) ; nouvelle version préremplie, corps envoyé, 202 → bandeau et lien, liste inchangée ; refus sous le
  champ ; actions absentes sans droit ; réauthentification (`REAUTH_REQUIRED`) puis reprise avec la même clé ; aucun
  attribut `style`. **Contrôle positif** : si le bandeau 202 est remplacé par un message de succès, un test échoue.

## Definition of Done

- `npx jest test/ui/contracts test/ui/i18n-keys.test.ts --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier.

## Ce que le relecteur doit casser

- Une version affichée comme faite après un 202 ; un énuméré saisi en texte libre ; une clé d'idempotence régénérée au
  nouvel essai ; un appel hors `useWrite`.
