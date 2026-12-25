---
work_package_id: WP14
title: Preuves de bout en bout
dependencies:
- WP13
requirement_refs:
- FR-007
- FR-014
- NFR-001
- NFR-002
- NFR-005
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: 186ca2ba01fa68e006c39366ac20f487913a3690
created_at: '2026-12-25T20:58:00.921136+00:00'
subtasks:
- T070
- T071
- T072
- T073
- T074
phase: Phase 5 - Fermeture
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/end-to-end/
create_intent:
- apps/api/test/integration/end-to-end/psp-settlement-journey.spec.ts
- docs/passation-MU/table-protection.md
- docs/passation-MU/preuves.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/test/integration/end-to-end/psp-settlement-journey.spec.ts
- docs/passation-MU/table-protection.md
- docs/passation-MU/preuves.md
role: implementer
---
# WP14 : Preuves de bout en bout

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/spec.md` : critères SC-001 à SC-007
- `docs/passation-MU/protection/*.md`
- `apps/api/test/integration/end-to-end/payment-latency.spec.ts` ; `payouts/payout-schedule.spec.ts`

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Chaque critère de succès a une preuve rejouable : l'argent d'une carte arrive jusqu'au versement du prestataire, aucune protection n'est perdue, les paiements ne ralentissent pas.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP13 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP14 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T070 : Parcours complet

- Par HTTP seulement : recharge par carte, ventes, fermeture, virement PSP à deux personnes, rapprochement, clôture dans l'ordre, versement unique préparé puis validé, résultat à deux (SC-003). Aucun accès direct au moteur ni à la base pour écrire l'argent.
- À la fin : somme nulle, couverture à zéro, banque égale à ce qui reste dû.

## Sous-tâche T071 : Refus

- SC-001 et SC-004 : table des essais, par l'API et en base sous `cashless_app` et sous le propriétaire, chacun avec le refus attendu.

## Sous-tâche T072 : Table de protection

- Réunis `protection/*.md` dans `table-protection.md`. Compare, fichier par fichier, les intitulés de tests du point de départ (`git merge-base main feat/modele-unique`) et ceux de la mission : tout intitulé disparu a sa ligne. Zéro règle sans test (NFR-005).

## Sous-tâche T073 : Latence

- Mesure le p95 du paiement en ligne au point de départ (worktree à part) et sur la mission, même machine, au repos, en alternant trois passages de chaque. Seuils : 200 ms et + 10 %. Écris les six valeurs, pas seulement la moyenne.

## Sous-tâche T074 : Rapport

- `preuves.md` : un tableau critère, preuve, commande, résultat, dont la comparaison des écrans faite par WP11 (FR-014). Ce qui n'a pas pu être vérifié est écrit comme tel.

## Definition of Done

- Parcours vert, table complète, mesures écrites
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Une protection manquante trouvée ici retourne au lot concerné ; elle ne se comble pas par une ligne de table.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un parcours qui écrit une étape en base « pour aller plus vite »
- Une ligne de table qui cite un test sans rapport : ouvre le test et vérifie
- Une mesure de latence faite pendant d'autres tests
