---
work_package_id: WP10
title: 'Serveur : virement PSP à deux administrateurs'
dependencies:
- WP08
- WP09
requirement_refs:
- FR-008
- FR-009
- FR-010
- FR-011
- NFR-004
- C-002
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: 3dbb13c57495e7c700c99c8039d925117c49334f
created_at: '2026-12-25T17:54:58.200204+00:00'
subtasks:
- T049
- T050
- T051
- T052
- T053
- T054
phase: Phase 4 - Virement PSP
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/psp-settlements/
create_intent:
- apps/api/src/psp-settlements/psp-settlements.module.ts
- apps/api/src/approval/approval-target.ts
- apps/api/test/integration/psp-settlements/psp-settlement.spec.ts
- apps/api/test/support/mission-mu-operations.ts
- apps/api/test/integration/end-to-end/x-roles-cases/mission-mu.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/mission-mu.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/psp-settlements/**
- apps/api/src/approval/approval.controller.ts
- apps/api/src/approval/approval-target.ts
- apps/api/src/approval/approval.module.ts
- apps/api/src/app.module.ts
- apps/api/src/audit/audit.service.ts
- apps/api/src/errors/sqlstate-map.ts
- apps/api/test/unit/errors/**
- apps/api/test/integration/psp-settlements/**
- apps/api/test/support/mission-mu-operations.ts
- apps/api/test/integration/end-to-end/x-roles-cases/mission-mu.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/mission-mu.cases.ts
role: implementer
---
# WP10 : Serveur : virement PSP à deux administrateurs

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §3 et §4 ; `<M>/plan.md` P4, P5, P6, P10
- `cash-sessions/cash-deposit-action.ts`, `cash-deposit.controller.ts`, `cash-deposit-list.service.ts` : modèle de la demande et de la liste
- `cash-sessions/desk-debt-writeoff-action.ts` : `guardDecision`, deux `PLATFORM_ADMIN`
- `payouts/payout-target.ts`, `identity/identity-tenant-context.ts`, `approval/approval.controller.ts` : prestataire désigné par le serveur

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Un administrateur de la plateforme demande l'enregistrement d'un virement, un autre l'approuve, et l'argent passe une seule fois du compte du PSP à la banque. Tout le reste est refusé.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP08, WP09 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T049 : Tests qui échouent d'abord

- Par HTTP, avec deux vraies personnes de la plateforme sans prestataire : demande `202`, rien d'écrit ; approbation par la même personne `403` et demande toujours `PENDING` ; par la seconde `EXECUTED` ; soldes 60 000 et 40 000.
- Refus : `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` sur la demande, la liste et l'approbation ; montant supérieur au solde : `FAILED`, soldes intacts ; même référence `409` ; PSP sans compte, montant nul, référence vide ou champ inconnu `422` ; grand livre inconnu `404` ; connexion ancienne `401 REAUTH_REQUIRED`.

## Sous-tâche T050 : Demande

- Garde de route : `PLATFORM_ADMIN`, connexion récente, prestataire retrouvé en base depuis le grand livre, sur le procédé de `PlatformPayoutGuard`. Tout refus précède l'idempotence.
- `psp-settlement-action.ts` : `request` lit l'événement en base, vérifie que `A-PSP-<channel>` existe et que la référence est libre, crée la demande, audite `PSP_SETTLEMENT_REQUESTED`. `channel` : valeur du compte, jamais un code de compte arbitraire.

## Sous-tâche T051 : Approbation

- `definition()` : `requiredRole` `PLATFORM_ADMIN` seul ; `guardDecision` refuse l'auteur ; `execute` relit le grand livre, écrit par le moteur, puis appelle `record_psp_settlement` dans la même transaction. Un échec annule l'écriture et passe la demande à `FAILED` avec un motif lisible.
- Refus de la base traduits : `CL007`, `CL003`, `CL004`, `CL005`, `CL103`, `CL104`.

## Sous-tâche T052 : Accès de la plateforme à la demande

- Aujourd'hui `/approval-requests/{id}` ne sert à la plateforme que ses propres demandes. `approval-target.ts` cherche la demande chez les prestataires, **seulement si son action est `PSP_SETTLEMENT`**, et désigne le prestataire au serveur pour `get`, `approve` et `reject`.
- Toute autre action rend la même réponse qu'aujourd'hui : un test par action du registre, `DESK_DEBT_WRITEOFF` compris (OP-N237 reste ouvert). La liste `/approval-requests` ne change pas : l'écran utilise `listPspSettlements`.
- Clé d'idempotence : garde la portée de la plateforme ; vérifie qu'un rejeu rend la même réponse sans seconde écriture.

## Sous-tâche T053 : Liste

- `listPspSettlements` : demandes du grand livre visé, filtre `status`, curseur validé (`isCursorTime`), liste blanche des champs, `404` neutre.

## Sous-tâche T054 : Concurrence, rapprochement, balayages

- 20 approbations simultanées : 1 écriture (NFR-004), suite seule en série. Deux demandes de même référence approuvées ensemble : une seule réussit.
- Le virement se rapproche du relevé du PSP et de celui de la banque avec l'existant (`account-mappings.service.ts` connaît déjà `PSP_SETTLEMENT`) : un test pour chaque côté (FR-011).
- Ajoute les deux opérations aux balayages : `mission-mu-operations.ts`, cas `x-roles` et cas d'isolement ; retouche hors carte des suites et registres qui lisent les listes.

## Definition of Done

- Suites `psp-settlements`, `approval`, `x-roles-matrix`, isolement et `sqlstate-map` vertes
- Mutations vérifiées : même personne, action seule ouverte, rôle, connexion récente, unicité
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : `approval-target.ts`, `approval.controller.ts`, `psp-settlement-action.ts`.
- **Accès P10 accepté par le porteur le 24/12/2026 (ADR-430, OP-N388)**, dans ces bornes exactes ; tout élargissement lui est soumis avant d'être codé.
- L'accès P10 est le point sensible : il ne doit ouvrir aucune autre demande d'un prestataire. S'il faut un droit de base nouveau, arrête et signale.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une personne de la plateforme qui lit ou décide une demande `CASH_DEPOSIT`, `PAYOUT` ou `DESK_DEBT_WRITEOFF` d'un prestataire
- Une réponse qui révèle l'existence d'une demande d'une autre action
- Un montant changé entre la demande et l'exécution ; un `channel` forgé (apostrophe, `../`, code d'un autre grand livre)
