---
work_package_id: WP02
title: Preuve et gardes en base
dependencies:
- WP01
requirement_refs:
- FR-002
- FR-004
- FR-005
- FR-006
- FR-007
- FR-008
- FR-010
- FR-011
- FR-012
- FR-013
- NFR-002
- C-003
- C-007
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-annulation-recharge-especes-01MB1AQJ
base_commit: e10926d3ae1abc1c4da9fffbd0e0c2f74cfe070a
created_at: '2026-12-29T17:10:32.022658+00:00'
subtasks:
- T004
- T005
- T006
- T007
- T008
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0165_cash_topup_correction.sql
create_intent:
- packages/ledger-sql/migrations/0165_cash_topup_correction.sql
- packages/ledger-sql/tests/tests_re_cash_correction.sql
- packages/ledger-sql/tests/tests_re_wallet_limits.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0165_cash_topup_correction.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/tests/tests_re_cash_correction.sql
- packages/ledger-sql/tests/tests_re_wallet_limits.sql
- apps/api/test/integration/invariants-cloture/consignation.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP02 : Preuve et gardes en base

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/data-model.md`, `<M>/research.md` ; migrations `0163` (modèle), `0036` (caisse), `0129` §6 et §7 (jetons), `0136` et `0150` (plafonds)

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

La base refuse toute annulation d'une recharge en espèces qui n'est pas une correction complète et prouvée.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP01 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T004 : Tests qui échouent d'abord

- Sous `cashless_app` : annulation directe sans correction ; correction laissée incomplète au `COMMIT` ; montant égal, supérieur, nul,
  négatif ; session fermée, d'un autre caissier, autre terminal ; bracelet d'un autre portefeuille, bloqué, perdu ou remplacé ; jeton absent, expiré, déjà
  lié à une correction, d'une autre opération ou empreinte ; superviseur = caissier ; superviseur retiré ; autre partenaire.
- Acceptés : 100 000 corrigés à 10 000 après 1 500 de frais et caution (8 500), puis avec 6 000 dépensés (2 500) ; annulation totale de
  5 000 ; correction d'une correction.

## Sous-tâche T005 : Table et fonctions

- Table de `data-model.md`, RLS forcée, ajout seul : seul `finish` remplit, une fois, les deux colonnes nulles.
- `begin` et `finish` : signatures d'`interfaces.md` §2, `SECURITY DEFINER`, `search_path` fixé, `REVOKE … FROM PUBLIC`.
- Verrous dans l'ordre d'une recharge ; vérifie le code réel de `lock_own_cash_session` et du guichet avant de choisir.
- Contrainte `approval_token_use_one_caller` (`0129` §7) : `correctDeskTopup` est appelé par une personne connectée ; ne l'élargis pas.

## Sous-tâche T006 : Annulation admise sous preuve

- `manual_transaction_reversal_commit` : pars de sa définition réelle ; `TOPUP_CASH` admis seulement si une correction complète porte
  `reversal_tx_id = NEW.id`. Le miroir exact reste jugé par la même fonction.
- Déclencheur différé sur la correction : annulation présente ; bonne recharge présente si un montant est donné, `TOPUP_CASH`, même
  portefeuille, même session, même montant, même transaction. Échec fermé si une ligne est invisible.
- Essaie `SET CONSTRAINTS ALL IMMEDIATE` et des lignes ajoutées après coup.

## Sous-tâche T007 : Plafonds sur le net

- `check_wallet_limits` et `wallet_topup_headroom` : définitions réelles, puis exclusion des recharges annulées et de celle visée par une
  correction en cours **de la transaction courante**. Le plafond de solde se juge sur le net.
- Une correction en cours d'une autre transaction n'ouvre rien. Aucune variable de session.
- `TOPUP_OTHER` annulé : même règle, puisqu'il s'annule déjà ; signale l'effet dans le compte rendu.

## Sous-tâche T008 : Droits et preuve

- `post-roles.sql` section 41 : `EXECUTE` des deux fonctions pour `cashless_app`, lecture de la table, aucune écriture.
- `consignation.spec.ts` : déclare OP-N454 à N456. `schema_consolide.sql` régénéré par son outil.
- Mesure d'une vente et d'une recharge avant et après (NFR-002, moins de 5 %). Mutation de chaque contrôle.

## Definition of Done

- Toutes les suites pgTAP vertes, `scenario/` et `invariants-cloture/` en entier
- `0163` et les migrations antérieures inchangées
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : grand livre, droits, plafonds.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Deux corrections simultanées ; correction pendant une vente ou une fermeture de caisse
- Forger la ligne de correction avec le rôle applicatif ; réutiliser un jeton pour un autre montant
- Dépasser le plafond mensuel en corrigeant puis en rechargeant
