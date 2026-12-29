---
work_package_id: WP12
title: Clés détruites à terme, réglages sûrs
dependencies: []
requirement_refs:
- FR-019
- FR-020
- C-005
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: d13a49dac69c1d5909557c2a87503af948d1c111
created_at: '2026-12-26T16:29:51.626879+00:00'
subtasks:
- T052
- T053
- T054
- T055
- T056
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/kms/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/kms/**
- apps/api/src/media/keys/**
- apps/api/src/config/config.ts
- apps/api/src/psp/psp.providers.ts
- apps/api/src/sealing/sealing.module.ts
- apps/api/test/unit/kms/**
- apps/api/test/unit/config.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP12 : Clés détruites à terme, réglages sûrs

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/plan.md` P9 ; SPEC §7.7 ; `key-admin.worker.ts`, `aws-kms.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Une clé retirée et sans bracelet en service est détruite 30 jours plus tard. La production ne démarre pas sur un réglage oublié.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T052 : Tests qui échouent d’abord

- Production sans `AWS_REGION` ou avec plus de 10 codes par adresse et par heure : refus. Clé avec un bracelet actif : non programmée.

## Sous-tâche T053 : Port KMS

- `scheduleKeyDeletion(ref, jours)` : AWS et faux ; faux toujours refusé en production ; une clé déjà programmée n’est pas une erreur.

## Sous-tâche T054 : Travail

- Après `DisableKey`, si aucun bracelet en service n’en dépend ; repris plus tard sinon ; audit. Une date de programmation se garde en base : si une colonne manque, demande un numéro de migration.

## Sous-tâche T055 : Réglages

- Retire `eu-west-3` des six endroits ; développement et tests posent leur région explicitement ; plafond de 10 en production.

## Sous-tâche T056 : Déploiement

- Note courte pour le DevOps dans `docs/passation-AL/` : variable désormais obligatoire. Non envoyée.

## Definition of Done

- Suites KMS, clés, configuration, garde de production vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : la destruction est irréversible après 30 jours.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Bracelet réactivé pendant les 30 jours
- Clé partagée entre lots ; clé de production visée depuis un poste
