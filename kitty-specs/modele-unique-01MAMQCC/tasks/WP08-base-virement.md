---
work_package_id: WP08
title: 'Base : virement PSP vers la banque'
dependencies:
- WP07
requirement_refs:
- FR-008
- FR-009
- FR-010
- FR-011
- NFR-004
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: a79fe1546fbb8dc3ce06d4681d29f934d851d91f
created_at: '2026-12-25T16:38:02.781988+00:00'
subtasks:
- T038
- T039
- T040
- T041
- T042
phase: Phase 4 - Virement PSP
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/
create_intent:
- packages/ledger-sql/migrations/0148_psp_settlement.sql
- packages/ledger-sql/tests/tests_psp_settlement.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0148_psp_settlement.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/tests/tests_psp_settlement.sql
role: implementer
---
# WP08 : Base : virement PSP vers la banque

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §3 ; `<M>/data-model.md`
- `0138` et `post-roles.sql` §28 : table écrite par une fonction seule, RLS forcée, droits retirés
- `0017` : `decide_approval_request` ; règle « deux personnes » de `approval_request`
- `post_transaction` : statuts admis et source d'une `PSP_SETTLEMENT`, solde négatif (`CL007`)

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

La base garantit seule qu'un virement est enregistré une fois, par deux personnes, avec le bon montant, et ne se modifie plus.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP07 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T038 : Tests qui échouent d'abord

- Cas nominal : 100 000 chez le PSP, virement de 60 000, banque + 60 000, reste 40 000 ; ligne `psp_settlement` complète.
- Refus : référence déjà prise (`CL103`), y compris avec espaces ou casse différents ; même référence dans un autre grand livre ou pour un autre PSP : acceptée.
- Refus `CL104` : demande d'une autre action, non approuvée, d'un autre grand livre ou d'une autre charge utile ; écriture d'un autre type, montant ou PSP. Solde dépassé : `CL007`, rien n'est écrit. Statut hors `LIVE` et `RECONCILING`, grand livre verrouillé : refus existants.

## Sous-tâche T039 : Table

- `psp_settlement` selon `data-model.md` : contraintes, trois index uniques, clés étrangères, `CHECK (created_by <> approved_by)`, RLS activée et forcée, politique par prestataire.
- Déclencheur d'immuabilité : ni `UPDATE`, ni `DELETE`, ni `TRUNCATE`, pour tout rôle.

## Sous-tâche T040 : Fonction d'écriture

- `record_psp_settlement` : contrôle `app.operator_id`, verrouille la demande, relit auteur, valideur et charge utile, vérifie l'écriture par ses lignes, insère, traduit la violation d'unicité en `CL103`.
- Statut de la demande pendant l'exécution : lis `approval.service.ts` (`approve`) avant de l'exiger.

## Sous-tâche T041 : Droits

- `post-roles.sql` section 31 : `REVOKE ALL` sur la table pour `PUBLIC` et tous les rôles applicatifs ; `SELECT` et `EXECUTE` à `cashless_app` seul ; rejouable. Vérifie les droits hérités du `GRANT` générique de `roles.sql`, piège déjà rencontré sur `other_payment`.
- Complète `tests_execute_grants.sql` et les inventaires de droits (retouche hors carte).

## Sous-tâche T042 : Concurrence et mutations

- Deux sessions enregistrent la même référence avec deux demandes : une seule réussit. Mutation vérifiée de chaque contrôle.

## Definition of Done

- `tests_psp_settlement.sql`, `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql` vertes
- `post-roles.sql` rejouable deux fois sans écart
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : `0148`, `post-roles.sql` §31.
- La liste des statuts admis ne change pas (C-001).
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une insertion directe sous `cashless_app` ; une modification après coup
- Une demande approuvée servant deux fois ; une écriture d'un autre prestataire
- Une référence en double par un caractère invisible : dis ce qui est couvert et ce qui ne l'est pas
