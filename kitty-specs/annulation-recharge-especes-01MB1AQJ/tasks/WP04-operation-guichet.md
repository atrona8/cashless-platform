---
work_package_id: WP04
title: Opération de guichet
dependencies:
- WP02
- WP03
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-005
- FR-006
- FR-007
- FR-008
- FR-009
- FR-010
- FR-017
- FR-019
- NFR-001
- NFR-003
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-annulation-recharge-especes-01MB1AQJ
base_commit: 6f2bc7f4b8a82d538a456422734fa322262ac36f
created_at: '2026-12-29T19:57:21.544916+00:00'
subtasks:
- T012
- T013
- T014
- T015
- T016
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/topups/correction/
create_intent:
- apps/api/src/topups/correction/desk-correction.service.ts
- apps/api/test/integration/topups/desk-correction.spec.ts
- apps/api/test/integration/topups/desk-correction-concurrency.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/topups/correction/**
- apps/api/src/approval/issue/approval-binding.ts
- apps/api/test/integration/topups/desk-correction.spec.ts
- apps/api/test/integration/topups/desk-correction-concurrency.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP04 : Opération de guichet

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §3 ; `apps/api/src/topups/desk/` (modèle) ; `apps/api/src/reversals/reversal.service.ts` ; `apps/api/src/approval/onsite/`

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

Le terminal corrige ou annule une recharge en espèces en une seule requête.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02, WP03 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T012 : Tests qui échouent d'abord

- Parcours des User Stories 1 à 3 par l'API réelle, avec les montants exacts de `spec.md` : solde payé, caisse théorique, frais, caution.
- Chaque refus a son test et vérifie que rien n'est écrit.

## Sous-tâche T013 : Accès et validation

- Terminal `TOPUP_DESK`, caissier de la session, `X-Approval-Token` toujours exigé (`@RequiresOnsiteApproval`, rôle `SUPERVISOR`).
- `correctDeskTopup` entre dans `APPROVAL_OPERATIONS`. L'empreinte couvre la recharge visée (chemin) et le corps entier : prouve qu'un jeton
  donné pour un montant est refusé pour un autre.
- Autorité de débit à la passerelle, ou voie hors ligne : refus.

## Sous-tâche T014 : Transaction

- Ordre d'`interfaces.md` §3, une seule transaction, écritures par le moteur. Réutilise les services du guichet ; ne recopie pas leurs
  contrôles. Bonne recharge sans frais ni caution.
- `CLOSING` : `CANCEL` admis, `CORRECT` refusé (`EVENT_CLOSING`).

## Sous-tâche T015 : Refus, rejeu et audit

- Correspondance des erreurs SQL avec les codes existants. Solde insuffisant en `CANCEL` : le message propose la correction.
- Même clé d'idempotence : même réponse, aucune écriture. Autre clé sur une recharge déjà annulée : `ALREADY_REVERSED`.
- Audit de la réussite et du refus d'un superviseur (FR-017), sans jeton ni PIN. Retire l'opération de `mission-re-operations.ts` et
  écris les cas d'isolement et de rôles.

## Sous-tâche T016 : Concurrence et mesure

- 100 corrections et ventes concurrentes sur un portefeuille : aucun solde négatif, aucune double annulation, grand livre équilibré.
- Correction contre fermeture de caisse. Mesure p95 avec 50 terminaux ; donne le chiffre et la machine.

## Definition of Done

- Suites `topups/`, `cash-sessions/`, `approval/`, `scenario/` et `invariants-cloture/` vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : service de correction.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Jeton du caissier lui-même, jeton d'un autre terminal, jeton rejoué
- Coupure réseau entre la validation et la réponse
- Recharge d'un autre partenaire ou d'un autre événement
