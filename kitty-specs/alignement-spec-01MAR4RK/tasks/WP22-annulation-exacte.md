---
work_package_id: WP22
title: Annulation exacte exigée par la base
dependencies:
- WP15
- WP20
requirement_refs:
- FR-034
- NFR-001
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T093
- T094
- T095
- T096
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-28T14:00:00Z'
  by: claude
  action: ajouté en cours de mission, décision du porteur du 28/12/2026
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0163_reversal_exact_mirror.sql
create_intent:
- packages/ledger-sql/migrations/0163_reversal_exact_mirror.sql
- packages/ledger-sql/tests/tests_al_reversal_mirror.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0163_reversal_exact_mirror.sql
- packages/ledger-sql/tests/tests_al_reversal_mirror.sql
role: implementer
tags: []
tracker_refs: []
---
# WP22 : Annulation exacte exigée par la base

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-447, OP-N417 ; SPEC §5.3, §5.4, §5.5 ; `0154_anomaly_resolution.sql` (`manual_transaction_reversal_guard`,
  `manual_transaction_reversal_commit`) ; `apps/api/src/ledger/builders/festival/reversal.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`.

## Objectif

Aucune annulation ne passe si elle n’est pas l’inverse exact de l’écriture d’origine, quelle que soit la voie.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP15, WP20 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP22 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T093 : Inventaire des voies d’annulation

- Toutes les voies qui écrivent un `REVERSAL` : terminal, back-office, jeton sur place, synchronisation hors ligne, passerelle, PSP,
  résolution d’anomalie, compensation, clôture, montages de test et scénario de référence. Pour chacune : inverse exact ou non.
- Si une voie légitime n’écrit pas l’inverse exact : **arrête ce point et signale-le**. N’affaiblis pas le contrôle pour elle.

## Sous-tâche T094 : Tests qui échouent d’abord

- Sous `cashless_app`, par `post_transaction` : compte différent, montant différent, ligne en plus, en moins, dédoublée ou regroupée,
  autre grand livre, transaction d’un autre prestataire. Tous refusés. L’inverse exact passe, dans tout ordre de lignes.

## Sous-tâche T095 : Contrôle en base

- Au `COMMIT`, sur le modèle de `0154` : déclencheur de contrainte différé, pour tout `REVERSAL`. `SECURITY DEFINER`, `search_path` fixé,
  aucun droit nouveau. Le miroir du manque soldé garde son comportement ; une seule définition du miroir.
- Vérifie qu’un appelant ne contourne pas le contrôle : insertion directe, `SET CONSTRAINTS`, `session_replication_role`, lignes ajoutées
  après coup à une annulation déjà écrite.
- Sous un propriétaire soumis à la RLS, le contrôle ne doit pas laisser passer en silence une origine qu’il ne voit pas : il refuse.
- `fee_rule_id` et les autres colonnes d’une ligne : dis si l’API les recopie, et si le contrôle doit les comparer.
- Code d’erreur : `CL001`, comme `0154`, sauf raison à signaler.

## Sous-tâche T096 : Preuve

- Coût mesuré d’une annulation, avant et après ; aucun coût sur une vente. Suites `scenario/`, `invariants-cloture/`, annulations, hors
  ligne et PSP ; toutes les suites pgTAP ; mutations ; `schema_consolide.sql` régénéré.

## Definition of Done

- OP-N417 peut être levé : l’essai qui le prouvait échoue désormais
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : grand livre, migration.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Deux annulations simultanées de la même vente ; annulation d’une annulation
- Deux lignes du même compte dans l’écriture d’origine
