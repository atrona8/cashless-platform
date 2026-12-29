---
work_package_id: WP21
title: Une clé de bracelets, un seul prestataire
dependencies:
- WP12
requirement_refs:
- FR-033
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T090
- T091
- T092
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T19:00:00Z'
  by: claude
  action: ajouté en cours de mission, décision du porteur du 26/12/2026
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0161_tag_key_single_operator.sql
create_intent:
- packages/ledger-sql/migrations/0161_tag_key_single_operator.sql
- packages/ledger-sql/tests/tests_al_key_single_operator.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0161_tag_key_single_operator.sql
- packages/ledger-sql/tests/tests_al_key_single_operator.sql
role: implementer
tags: []
tracker_refs: []
---
# WP21 : Une clé de bracelets, un seul prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-442, ADR-439 ; SPEC §7.7 ; `0159_tag_key_deletion_guard.sql` ; `tag_key` (colonnes `kms_key_ref`, `wrapping_kms_key_ref`)

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`.

## Objectif

La base refuse qu’une même référence de clé du service de clés soit portée par deux prestataires.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépendances : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP21 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T090 : Tests qui échouent d’abord

- Même référence pour deux prestataires : refus, y compris deux insertions simultanées et une modification. Même prestataire, plusieurs
  versions ou événements : inchangé.

## Sous-tâche T091 : Garde et contrôle de l’existant

- Vérifie d’abord les références que ce code partage légitimement (clé d’enveloppe `wrapping_kms_key_ref`, clés de test) : si l’une est
  commune par conception, **arrête et signale**, ne la bloque pas.
- La migration échoue avec un message clair si un partage existe déjà ; elle ne corrige rien seule. Le contrôle voit tous les prestataires
  malgré la RLS (modèle `0146`). Le refus ne révèle ni la référence ni l’autre prestataire. Aucun droit de lecture nouveau.

## Sous-tâche T092 : Preuve

- Suites clés, bracelets et personnalisation ; mutations ; `schema_consolide.sql`.

## Definition of Done

- Deux prestataires ne peuvent pas porter la même référence, même par une écriture directe des rôles applicatifs
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** (clés, migration).
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Deux insertions simultanées ; variante d’écriture d’une même référence (ARN, alias, identifiant court)
