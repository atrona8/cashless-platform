---
work_package_id: WP05
title: Calculs et relevés
dependencies:
- WP02
requirement_refs:
- FR-012
- FR-016
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-annulation-recharge-especes-01MB1AQJ
base_commit: 6f2bc7f4b8a82d538a456422734fa322262ac36f
created_at: '2026-12-29T19:57:21.532193+00:00'
subtasks:
- T017
- T018
- T019
- T020
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/closing/calculators/operator-fee.ts
create_intent:
- apps/api/test/integration/topups/corrected-topup-reports.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/closing/calculators/operator-fee.ts
- apps/api/src/operator-console/operator-console.sql.ts
- apps/api/src/event-charts/event-charts.sql.ts
- apps/api/src/customer-app/me.service.ts
- apps/api/src/statements/statement-categories.ts
- apps/api/test/integration/topups/corrected-topup-reports.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP05 : Calculs et relevés

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/research.md` R7, R11 ; SPEC sur les frais du partenaire et les relevés

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

Une recharge annulée ne compte plus nulle part comme une recharge.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T017 : Inventaire des lecteurs de recharges

- Cherche tout lecteur de `TOPUP_CASH` : API, vues et fonctions SQL, back-office, exports. Tableau dans le compte rendu : lecteur, compte
  les annulées ou non, corrigé ou déjà juste. Un lecteur SQL à changer se signale : la migration `0165` est à WP02.

## Sous-tâche T018 : Frais du partenaire et console

- `readBases` d'`operator-fee.ts` et le total du jour d'`operator-console.sql.ts` : excluent une recharge annulée. Test avec une correction et
  une annulation totale, montants exacts. Une recharge du jour annulée le jour même ne compte plus.

## Sous-tâche T019 : Relevés, graphiques et couverture

- Vérifie `event-charts.sql.ts` (l. 101, 113 : déjà exclues ; l. 204 : somme des mouvements), les catégories de relevé et la couverture
  (`0147`) : un test par lecteur, une correction seulement si le test échoue.

## Sous-tâche T020 : Historique du festivalier

- Les trois lignes apparaissent, liées entre elles (FR-016), avec les champs déjà au contrat. S'il manque un champ, **arrête ce point et
  signale-le** : aucun ajout au contrat hors de la liste acceptée. Libellés dans les langues déjà servies.

## Definition of Done

- Aucun total ne diffère entre le relevé, la console, les graphiques et le grand livre, sur un même jeu de données
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- Un calcul oublié fausse des frais facturés.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Correction d'une correction ; annulation un autre jour que la recharge
- Événement clos avant et après la mission : mêmes chiffres
