---
work_package_id: WP04
title: Demandes, annulation et liste
dependencies:
- WP02
- WP03
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-007
- FR-008
- FR-009
- FR-011
- FR-013
- NFR-001
- NFR-002
planning_base_branch: feat/pertes-autre
merge_target_branch: feat/pertes-autre
branch_strategy: Planning artifacts for this mission were generated on feat/pertes-autre. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/pertes-autre unless the human explicitly redirects the landing branch.
subtasks:
- T012
- T013
- T014
- T015
- T016
history:
- at: '2026-12-30T00:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/other-payments/
create_intent:
- apps/api/test/integration/other-payments/group-loss.spec.ts
- apps/api/test/integration/other-payments/loss-cancellation.spec.ts
- apps/api/test/integration/other-payments/losses-list.spec.ts
- apps/api/test/integration/other-payments/loss-concurrency.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/other-payments/**
- apps/api/src/ledger/status-matrix.ts
- apps/api/test/integration/other-payments/group-loss.spec.ts
- apps/api/test/integration/other-payments/loss-cancellation.spec.ts
- apps/api/test/integration/other-payments/losses-list.spec.ts
- apps/api/test/integration/other-payments/loss-concurrency.spec.ts
- apps/api/test/integration/other-payments/loss.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP04 : Demandes, annulation et liste

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-PE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §3 et §4 ; `other-payment-loss-action.ts` (modèle), `other-payment-gaps.service.ts`, `anomalies/resolution/anomaly-resolution-action.ts`

`<M>` = `kitty-specs/pertes-autre-01MB24S9`.

## Objectif

Deux personnes passent en perte ou annulent une perte par l'API, et chaque refus dit quoi faire.

## Branch Strategy

Planification et fusion finale : `feat/pertes-autre`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02, WP03 : `bash <R>/docs/passation-PE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission pertes-autre-01MB24S9
```

## Sous-tâche T012 : Tests qui échouent d'abord

- Parcours du tableau « Exemple chiffré » du plan, comptes vérifiés à chaque étape. Achat rapproché entre demande et validation : `FAILED`, rien
  d'écrit. Même personne : `403`, demande toujours `PENDING`. Autre organisateur ou partenaire : `404`. Même clé rejouée : même réponse.

## Sous-tâche T013 : Perte simple et perte groupée

- Perte simple : refus de FR-001 à la demande et à l'exécution ; `detail` dit combien d'achats restent et propose rapprochement ou demande groupée.
- Perte groupée : `interfaces.md` §3. Une seule demande `PENDING` par session et moyen. 500 achats acceptés dans la charge.

## Sous-tâche T014 : Annulation

- `interfaces.md` §3. `status-matrix.ts` : `REVERSAL` d'une perte, source `BACKOFFICE`, admis en `LIVE` et `RECONCILING` seulement ; aucun autre `REVERSAL` élargi : la matrice lit `reversesType` (`ADJUSTMENT`), avec un test pour chaque autre type.

## Sous-tâche T015 : Listes et trace

- `listOtherPaymentLosses` : pertes en vigueur seulement, par pages. `listOtherPaymentGaps` : `loss_mode`, `loss_max_amount`, `remaining_count`,
  sans une requête par ligne.
- Refus d'une demande tracé à l'audit après l'annulation de la transaction, sans donnée du payeur (modèle : refus de la correction de RE).

## Sous-tâche T016 : Concurrence et mesure

- `loss-concurrency.spec.ts` : 50 demandes, validations, annulations et rapprochements mêlés ; invariants 1 à 4 de `data-model.md`.
- p95 d'une demande et d'une validation à 500 achats : moins de 1 s, mesure écrite dans le compte rendu.

## Definition of Done

- `other-payments/`, `scenario/`, `invariants-cloture/`, `end-to-end/` (rôles, isolement) verts
- `mission-pe-operations.ts` vide
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## À tenter de casser (relecture)

- Un montant ou une liste d'achats pris dans le corps de la requête.
- Une demande faite avant un rapprochement, validée après.
- Une annulation admise en `RECONCILING` pour autre chose qu'une perte.
- Une réponse différente entre un identifiant inconnu et celui d'un autre partenaire.
