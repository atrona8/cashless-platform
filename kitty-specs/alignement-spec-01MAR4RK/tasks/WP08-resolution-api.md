---
work_package_id: WP08
title: 'Serveur : demander et valider une résolution'
dependencies:
- WP02
- WP07
requirement_refs:
- FR-003
- FR-004
- NFR-003
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T035
- T036
- T037
- T038
- T039
phase: Phase 3 - Résolution et vendeurs
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/anomalies/
create_intent:
- apps/api/src/anomalies/resolution/anomaly-resolution-action.ts
- apps/api/test/integration/end-to-end/x-roles-cases/mission-al.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/mission-al.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/anomalies/**
- apps/api/src/ledger/types.ts
- apps/api/src/errors/sqlstate-map.ts
- apps/api/src/audit/audit.service.ts
- apps/api/src/app.module.ts
- apps/api/test/integration/anomalies/**
- apps/api/test/integration/end-to-end/x-roles-cases/mission-al.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/mission-al.cases.ts
role: implementer
tags: []
tracker_refs: []
---
# WP08 : Serveur : demander et valider une résolution

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `apps/api/src/psp-settlements/` : modèle ; `other-payments/other-payment-loss-action.ts`
- SPEC §5.3, §9.6, §12.1 ; cas 14 du tableau §5

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Deux administrateurs du prestataire soldent un écart et l’événement se clôt.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP02, WP07 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T035 : Tests qui échouent d’abord

- Par HTTP : les trois formes, autre rôle, même personne (`403`, toujours `PENDING`), connexion ancienne, anomalie d’un autre prestataire (`404`), champ `amount` envoyé (`422`).

## Sous-tâche T036 : Demande

- Calcule montant, partie débitée et comptes ; refuse un type non admis. La réponse montre ce qui sera écrit.

## Sous-tâche T037 : Exécution

- Relit tout sous verrou. `LATE_SALE` : portefeuille selon `spend_order` dans la limite du solde, reste à `offline_loss_bearer`, commission et taxe d’une vente. `INDEMNITY` : deux lignes, sans commission ; `software_fault` impute au prestataire ; `MERCHANT` sans défaut : close sans écriture.

## Sous-tâche T038 : Versement du commerçant

- Vente tardive après son versement : le crédit rend un nouveau versement possible ; prouve-le jusqu’à la clôture.

## Sous-tâche T039 : Lecture et balayages

- `resolvable`, `resolution` dans `Anomaly` ; 20 validations simultanées = 1 écriture ; matrices `x-roles` et isolement.

## Definition of Done

- Parcours complet : écart, résolution, clôture
- `anomalies-classification` inchangée pour les autres types
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne.** Un seul administrateur chez le prestataire : la résolution est impossible, sans contournement.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Contrat changé entre demande et validation
- Solde du portefeuille changé entre demande et validation
