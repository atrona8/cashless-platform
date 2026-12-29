---
work_package_id: WP04
title: 'Base : vues qui appliquent les droits du lecteur'
dependencies:
- WP03
requirement_refs:
- FR-017
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-alignement-spec-01MAR4RK
base_commit: 76f693ec50e31338535371ed5c683dfbe37369c4
created_at: '2026-12-26T17:26:10.239351+00:00'
subtasks:
- T016
- T017
- T018
- T019
phase: Phase 2 - Base et argent
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0151_views_security_invoker.sql
create_intent:
- packages/ledger-sql/migrations/0151_views_security_invoker.sql
- packages/ledger-sql/tests/tests_al_security_invoker.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0151_views_security_invoker.sql
- packages/ledger-sql/tests/tests_al_security_invoker.sql
role: implementer
tags: []
tracker_refs: []
---
# WP04 : Base : vues qui appliquent les droits du lecteur

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `0031_vendors.sql`, `0129_staff_login.sql`, `0063_edge_replication.sql` ; `<M>/plan.md` P8
- Droits actuels de `vendor` dans `post-roles.sql`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Toutes les vues du schéma sont en `security_invoker`, et aucune empreinte de code secret ne devient lisible.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP03 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T016 : Tests qui échouent d’abord

- Balayage : aucune vue sans l’option. Sous `cashless_app`, lire `vendor.pin_hash` échoue (`42501`) ; un autre prestataire ne voit rien ; le filtre `app.gateway_id` tient.

## Sous-tâche T017 : `vendor_public`

- Droits de lecture par colonne sur `vendor`, sans `pin_hash` ni compteur d’échecs ; la vue rend les mêmes lignes et colonnes qu’avant.

## Sous-tâche T018 : `edge_device_seq_acked`

- Même procédé. Si le rôle de la passerelle devait lire plus qu’aujourd’hui : **arrête et signale**.

## Sous-tâche T019 : Preuve

- Comparaison des droits avant et après, colonne par colonne, dans le compte rendu.

## Definition of Done

- `tests_execute_grants`, suites vendeurs et passerelle vertes
- Table des droits avant et après
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne.** Une exception à `security_invoker` affaiblit la règle : elle revient au porteur, jamais décidée ici.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- `SELECT *` sur `vendor`, `RETURNING pin_hash`, ordre ou filtre sur `pin_hash`
