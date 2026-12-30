---
work_package_id: WP02
title: Preuves et gardes en base
dependencies:
- WP01
requirement_refs:
- FR-001
- FR-003
- FR-004
- FR-005
- FR-006
- FR-007
- FR-008
- FR-009
- FR-010
- FR-011
- FR-012
- NFR-001
- C-001
- C-003
- C-005
planning_base_branch: feat/pertes-autre
merge_target_branch: feat/pertes-autre
branch_strategy: Planning artifacts for this mission were generated on feat/pertes-autre. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/pertes-autre unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-pertes-autre-01MB24S9
base_commit: 12a23f93d7f7aa0bbd7b6ed37c765d3553177d76
created_at: '2026-12-30T00:33:48.058255+00:00'
subtasks:
- T004
- T005
- T006
- T007
- T008
history:
- at: '2026-12-30T00:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0168_other_loss_group_and_cancel.sql
create_intent:
- packages/ledger-sql/migrations/0168_other_loss_group_and_cancel.sql
- packages/ledger-sql/tests/tests_pe_other_loss.sql
- packages/ledger-sql/tests/tests_pe_loss_cancellation.sql
- apps/api/test/integration/other-payments/loss-locks.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0168_other_loss_group_and_cancel.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/schema_consolide.sql
- packages/ledger-sql/tests/tests_pe_other_loss.sql
- packages/ledger-sql/tests/tests_pe_loss_cancellation.sql
- packages/ledger-sql/tests/tests_cash_close_by_method.sql
- packages/ledger-sql/tests/tests_receipts_gaps_loss.sql
- packages/ledger-sql/tests/tests_execute_grants.sql
- apps/api/test/integration/other-payments/loss-locks.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP02 : Preuves et gardes en base

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-PE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §2, `<M>/data-model.md`, `<M>/research.md` ; migrations `0138` (parties 3 à 5), `0145`, `0154`, `0163`, `0165` (modèle de preuve)

`<M>` = `kitty-specs/pertes-autre-01MB24S9`.

## Objectif

Quelle que soit la voie d'écriture, la base ne laisse jamais une perte dépasser le reste imputable, ni une perte s'annuler sans preuve.

## Branch Strategy

Planification et fusion finale : `feat/pertes-autre`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP01 : `bash <R>/docs/passation-PE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission pertes-autre-01MB24S9
```

## Sous-tâche T004 : Tests qui échouent d'abord

- Sous `cashless_app` : perte simple avec un autre achat restant et un manque (100 et 100, déclaré 100) ; la même sans manque, acceptée ; après
  rapprochement de l'autre, dans la limite du reste.
- Perte groupée après une perte partielle ancienne (A, B, C de 100, déclaré 290, perte de 10 sur A) : 200, pas 280 ; montant plus petit ou plus grand que le reste ; achat oublié, en trop, d'un autre moyen, d'une autre session ; un seul
  achat ; reste nul ; demande non approuvée, d'une autre action, d'une autre cible, même personne, personne au rôle retiré, d'un autre organisateur.
- Annulation : directe sans preuve ; preuve laissée ouverte au `COMMIT` ; seconde annulation ; d'un `ADJUSTMENT` d'anomalie ou de
  compensation ; d'une annulation ; événement `CLOSING`, `SETTLING`, `CLOSED` ; grand livre `LOCKED` ; autre partenaire ; perte écrite avant `0168`.

## Sous-tâche T005 : Règle et perte groupée

- `other_payment_loss_state`, `other_payment_session_lock`, tables de `data-model.md` (RLS forcée, ajout seul), `record_other_payment_group_loss`.
- `record_other_payment_loss` : verrou de la session en premier, puis la règle de FR-001 (`CL082`).
- Remplace l'index `other_payment_loss_tx_once` par une garde équivalente : une écriture sert un seul achat, sauf perte groupée prouvée.
- `other_payment_loss_room` compte chaque écriture une fois.
- Actions `OTHER_PAYMENT_GROUP_LOSS` et `OTHER_PAYMENT_LOSS_CANCELLATION` dans la contrainte d'`approval_request`.

## Sous-tâche T006 : Annulation sous preuve

- `begin` et `finish` ; `manual_transaction_reversal_guard` et `manual_transaction_reversal_commit` admettent un `ADJUSTMENT` seulement si la
  preuve ouverte dans cette transaction le désigne ; miroir exact jugé par la fonction existante.
- `other_payment_immutable` : `loss_tx_id` rempli → nul admis seulement sous cette preuve.
- Déclencheur différé : preuve complète, achats libérés, inverse présent. Essaie `SET CONSTRAINTS ALL IMMEDIATE`.
- Photo : `purge_after` remis à nul si la photo existe et si son effacement n'est pas réservé (`receipt_upload.claimed_at`) ; vois
  `receipt_photo_immutable`.

## Sous-tâche T007 : Verrous

- Rapprochement : verrou partagé de la session avant l'achat. Perte et annulation : exclusif, avant tout.
- `loss-locks.spec.ts` (deux connexions) : perte contre rapprochement, perte groupée contre perte simple, annulation contre rapprochement,
  deux imports sur deux sessions en ordre inverse. Aucun interblocage, aucune somme au-delà du reste.

## Sous-tâche T008 : Droits et preuve

- `post-roles.sql` section 44 : `SELECT` des deux tables et `EXECUTE` des fonctions appelées par l'API, à `cashless_app` seul.
- `schema_consolide.sql` régénéré par son outil. Mutation de chaque contrôle.

## Definition of Done

- Toutes les suites pgTAP vertes, `scenario/` et `invariants-cloture/` en entier
- Migrations `0001` à `0167` inchangées
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## À tenter de casser (relecture)

- Une perte groupée comptée plusieurs fois, ou zéro fois, dans le plafond.
- Une preuve d'une transaction antérieure réutilisée.
- Un `ADJUSTMENT` d'anomalie annulé en le faisant passer pour une perte.
- Un interblocage entre l'import d'un relevé et une perte.
