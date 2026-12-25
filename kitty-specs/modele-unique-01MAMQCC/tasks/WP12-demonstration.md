---
work_package_id: WP12
title: Démonstration et activité simulée
dependencies:
- WP10
requirement_refs:
- FR-018
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: baf4a0f40e8be79e43c9f26b9f1a7de306ffe705
created_at: '2026-12-25T19:04:24.429867+00:00'
subtasks:
- T061
- T062
- T063
- T064
phase: Phase 5 - Fermeture
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- tools/demo-data/**
- tools/activite-simulee/**
role: implementer
---
# WP12 : Démonstration et activité simulée

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `tools/activite-simulee/generer.ts:640-700, 900-945` et `controles.sql`
- `tools/demo-data/seed-demo.ts`, `seed-platform-demo.ts`, `README-plateforme.md`
- `docs/passation-MU/fiche-implementation.md`, section base

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Une base vide donne une démonstration entière dans le modèle unique, carte comprise. Les virements PSP passent par la nouvelle opération, avec deux personnes.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP10 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T061 : Semis

- `seed-demo.ts` et les semis dépendants : grand livre conforme, recharges converties. `seed-platform-demo.ts` : plus de colonne ni de contrôle `funds_model` ; garde ce qu'il démontre.

## Sous-tâche T062 : Activité simulée

- Retire l'exception « carte seulement sur l'événement de démo » : la carte sert pour tous les événements. Remplace `virementsPsp`, qui écrit par le moteur, par la demande et l'approbation HTTP de deux administrateurs de la plateforme.
- Le virement se fait avant `SETTLING`, avec une référence lisible par PSP et par événement.

## Sous-tâche T063 : Contrôles

- `controles.sql` : titulaire de l'argent, conversion à zéro, couverture à zéro, une ligne `psp_settlement` par écriture `PSP_SETTLEMENT`, versement égal au justificatif.

## Sous-tâche T064 : Génération depuis zéro

- Sur `cashless_mu12` du port 5433 ou un conteneur jetable à toi, jamais 5434 ni 5435. Génère deux fois ; tous les contrôles passent. Note la durée et la commande exacte pour le porteur.
- Ouvre les écrans d'argent sur cette base et décris ce qui est vu.

## Definition of Done

- Génération depuis une base vide, contrôles verts, commande documentée dans `README-plateforme.md`
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Une base de démonstration existante refusera la mise à jour (WP02) : écris-le en tête du README, avec la marche à suivre. Le porteur régénère la sienne.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une écriture directe en base qui reste là où une route existe
- Un contrôle qui passe parce qu'il ne lit aucune ligne
- Un chemin qui viserait 5434 ou 5435 par défaut
