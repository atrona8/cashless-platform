---
work_package_id: WP13
title: "Suppression de la colonne et schéma consolidé"
dependencies:
- WP11
- WP12
requirement_refs:
- FR-002
- FR-003
- FR-016
- FR-017
- NFR-003
- C-004
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
subtasks:
- T065
- T066
- T067
- T068
- T069
phase: Phase 5 - Fermeture
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0149_drop_funds_model.sql
- packages/ledger-sql/schema_consolide.sql
- packages/ledger-sql/scripts/check-schema.sh
- docs/passation-MU/protection/WP13.md
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0149_drop_funds_model.sql
- packages/ledger-sql/schema_consolide.sql
- packages/ledger-sql/scripts/check-schema.sh
- packages/ledger-sql/package.json
- .github/workflows/ledger-tests.yml
- "tools/ci/**"
- docs/passation-MU/protection/WP13.md
role: implementer
---
# WP13 : Suppression de la colonne et schéma consolidé

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/plan.md` P1, P8 ; `<M>/research.md` R-06 ; ADR-400
- `packages/ledger-sql/scripts/check-generated.sh` : modèle de contrôle
- `.github/workflows/ledger-tests.yml`, `tools/ci/classer.mjs`, `tools/ci/local.mjs`
- `tests_single_funds_model.sql` (WP02), `tests_single_model_functions.sql` (WP07)

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

La colonne `funds_model` n'existe plus. Un fichier unique donne le schéma réel ; la CI refuse un fichier périmé ou modifié à la main.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP11, WP12 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T065 : Plus aucun lecteur

- `git grep -nE 'funds_?[mM]odel'` hors migrations, historique et `kitty-specs` : rien, sinon retourne le défaut au lot concerné. Même contrôle dans `pg_proc` et `pg_views`.

## Sous-tâche T066 : Migration

- `0149` : revérifie l'absence de ligne hors `PLATFORM`, retire déclencheur et fonction `event_funds_model_frozen`, puis les deux colonnes, sans `CASCADE`. Retire dans `post-roles.sql` les droits de colonne correspondants, s'il y en a (retouche hors carte), et vérifie qu'il se rejoue.
- Réécris les deux suites de WP02 et l'exception de WP07 : l'ancien modèle est refusé par le contrôle du titulaire, et la colonne est absente.

## Sous-tâche T067 : Schéma consolidé

- `check-schema.sh --write` produit, sans option compare. `pg_dump --schema-only` du client 17, sur une base juste migrée. Retire les lignes `\restrict` et `\unrestrict`, les commentaires de version et les propriétaires ; garde les droits.
- En-tête : produit, lecture seule, commande à lancer. Deux passages donnent des octets identiques ; `LC_ALL=C`. Le client du poste peut ne pas être en 17 : utilise celui du conteneur.

## Sous-tâche T068 : Contrôle en CI

- Script `check:schema` dans `package.json`, étape de `ledger-tests.yml` après « Base par les migrations », et `tools/ci/local.mjs`. Message d'échec : la commande exacte à lancer. Moins de 2 minutes.
- `tools/ci/classer.mjs` : un changement du fichier produit ou d'une migration déclenche ce contrôle.

## Sous-tâche T069 : Preuves

- Ajoute une migration vide de test, puis une ligne à la main dans le fichier : le contrôle échoue si le schéma change et si le fichier est modifié ; rétablis. Note la durée mesurée.

## Definition of Done

- `check:schema` et `check:generated` verts, batterie pgTAP verte
- Étape de CI décrite ; la CI distante ne tourne qu'au push, décidé par le porteur
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Supprimer une colonne est sans retour : la production part d'une base neuve (C-005), mais les bases locales doivent être régénérées.
- Aucune action tierce nouvelle dans la CI.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une sortie de `pg_dump` qui dépend de la machine, de la langue ou de l'ordre des rôles
- Un contrôle qui passe quand le fichier est absent
- Une vue ou une fonction cassée que rien n'appelle dans les tests
