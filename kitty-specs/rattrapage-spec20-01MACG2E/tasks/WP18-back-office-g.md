---
work_package_id: WP18
title: 'Back-office : alertes du tableau de bord, enrôlement, plafonds hors ligne (G)'
dependencies:
- WP06
- WP17
- WP11
requirement_refs:
- FR-402
- FR-404
- NFR-007
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: 937c4832fa8b9aaccc6975ae6e5ee755298e02ff
created_at: '2026-12-22T14:58:31.944941+00:00'
subtasks:
- T096
- T097
- T098
phase: Phase 4 - Back-office
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/operator-dashboard/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/operator-dashboard/**
- apps/back-office/src/features/offline-policy/**
- apps/back-office/src/features/operator-preferences/**
- apps/back-office/test/ui/operator-dashboard/**
- apps/back-office/test/ui/offline-policy/**
- apps/back-office/test/ui/operator-preferences/**
role: implementer
---
# Work Package Prompt: WP18 : Back-office : alertes du tableau de bord, enrôlement, plafonds hors ligne (G)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP06, WP17, WP11.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP18 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Montrer les trois nouvelles alertes au tableau de bord du prestataire (avec un lien vers l'événement ou le versement),
les deux réglages d'enrôlement (bornes 3 à 10 et 5 à 200), et vérifier que l'écran des plafonds hors ligne présente bien
chaque changement comme une demande à deux personnes. Cinq langues.

## Lire
- `<M>/interfaces.md` §2 (`getOperatorDashboard`, réglages), §5 ; `features/operator-dashboard/dashboard-screen.tsx`,
  `features/offline-policy/*`, l'écran des réglages du prestataire (`features/operator-preferences/*` ; si les
  réglages `OPERATOR` vivent dans `features/config/**`, c'est le fichier de WP11 : retouche annoncée).

## Subtasks

### T096 — Alertes du tableau de bord
- `CLOSING_LATE` (nom de l'événement, état, depuis quand), `PAYOUT_BLOCKED` (motif), `ENROLLMENT_FAILURES` (nombre,
  dernière heure) ; liens ; tests d'écran.

### T097 — Réglages d'enrôlement et plafonds hors ligne
- Champs avec bornes et aide ; un changement des plafonds hors ligne affiche « en attente d'une seconde personne »
  (`202`) ; tests.

### T098 — Langues et vérifications
- Textes fr, en, es, it, pt ; `npx jest test/ui/operator-dashboard test/ui/offline-policy test/ui/operator-preferences`
  verts ; `i18n:status` sans clé manquante ; `tsc` du back-office (code de sortie).

## Definition of Done
- Les trois alertes s'affichent avec les données de l'API ; aucune clé de langue manquante.
