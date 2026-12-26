---
work_package_id: WP01
title: Contrat d'API sans l'ancien modèle, virement PSP ajouté
dependencies: []
requirement_refs:
- FR-004
- FR-013
- FR-015
- C-003
- C-008
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: cb600111a367dca0d0dc40aa90f920ef1e7c99ee
created_at: '2026-12-24T20:12:41.221504+00:00'
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - Fondations
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- docs/notes/equipe-terminal-mission-MU.md
- docs/notes/equipe-festivalier-mission-MU.md
- apps/api/test/unit/contracts/mission-mu-contract.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/**
- tools/contract-stability/**
- apps/api/test/unit/contracts/**
- docs/notes/equipe-terminal-mission-MU.md
- docs/notes/equipe-festivalier-mission-MU.md
role: implementer
---
# WP01 : Contrat d'API sans l'ancien modèle, virement PSP ajouté

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/contracts/contract-delta.md` en entier : c'est la liste acceptée par le porteur ; rien de plus, rien de moins
- `packages/contracts/openapi.yaml` : `Event`, `FundsModel`, `FundsHolder`, `requestCashDeposit`, `listCashDeposits`, `CashDeposit`, `ApprovalAction`, les cinq opérations de versement citées
- `tools/contract-stability/check.mjs`, `contract-baseline.json`, `x-roles/roles.json`, `check-baseline-decision.mjs`
- `apps/api/test/unit/contracts/mission-rs-strip.ts` et `mission-rs-contract.json` : modèle pour neutraliser les ajouts d'une mission
- `docs/notes/equipe-terminal-mission-RS.md` : modèle de note

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Le contrat ne connaît plus que le modèle unique et décrit le virement PSP. Un retrait hors liste fait échouer la CI. Deux notes sont prêtes pour les équipes clientes, non envoyées.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Aucune dépendance.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T001 : Retraits R1 à R5

- Retire `Event.funds_model` et le schéma `FundsModel` ; `git grep -n FundsModel packages/contracts` ne rend plus rien après génération.
- Retire `ORGANIZER_ADMIN` de `requestPayoutBatch`, `exportPayoutBatch`, `listPayoutEntitlements`, `listPayouts`, `confirmPayout`, et `OPERATOR_ADMIN` de `confirmPayout`, dans `x-roles` et dans la description.
- Nettoie les textes listés dans « Textes seulement ». `OTHER_PAYMENT_NOT_ALLOWED` et `FundsHolder` restent : seul leur texte change.
- Contrôle : `git grep -nE 'LEGACY|funds_model' packages/contracts/openapi.yaml` ne rend rien.

## Sous-tâche T002 : Ajouts A1 à A4

- `requestPspSettlement` et `listPspSettlements` : reprends la forme de `requestCashDeposit` et `listCashDeposits` (en-têtes, idempotence, curseur, limites 1 à 200, réponses d'erreur), rôle `PLATFORM_ADMIN` seul.
- Corps : `channel`, `amount` (entier strictement positif), `bank_reference` (1 à 200 caractères), `additionalProperties: false`.
- `PspSettlement` : `approval_request_id`, `status`, `channel`, `amount`, `currency`, `bank_reference`, `requested_by`, `requested_at`, `decided_by`, `decided_at`, `transaction_id`. `PspSettlementPage` comme `CashDepositPage`.
- `ApprovalAction` : ajoute `PSP_SETTLEMENT` et sa charge utile à la correspondance de la description. Dis qu'une connexion récente est exigée (`REAUTH_REQUIRED`, code existant) et que la même personne reçoit `403`.
- Aucun `ProblemCode` nouveau. `info.version` reste `1.0.0`.

## Sous-tâche T003 : Génération et témoin de stabilité

- `npm run generate -w @cashless/contracts` puis `npm run generate:dart -w @cashless/contracts` ; `npm run check -w @cashless/contracts` vert ; le fichier Dart `funds_model.dart` disparaît.
- `contract-baseline.json` et `x-roles/roles.json` : retraits et ajouts, avec la décision. Le message du commit porte les lignes `Décision du porteur : 24/12/2026 ADR-428` et `Décision du porteur : 24/12/2026 ADR-429`.
- `node tools/contract-stability/check.mjs` et `node --test tools/contract-stability/*.test.mjs` verts.

## Sous-tâche T004 : Tests du contrat

- `mission-mu-contract.spec.ts` : `Event` sans `funds_model` ; rôles exacts des cinq opérations de versement ; rôles et corps des deux opérations nouvelles.
- Les tests des missions passées comparent le contrat à une ancienne version : neutralise les seuls écarts de MU, sur le modèle de `mission-rs-strip.ts`. N'élargis pas une exclusion au-delà de la liste.
- Mutation : retire un autre champ de `Event` ; le contrôle de stabilité et ce test échouent ; rétablis.

## Sous-tâche T005 : Notes aux équipes

- Une note pour le terminal, une pour le festivalier : ce qui est retiré, ce qui est ajouté, ce que l'équipe doit changer, dès quelle version. Phrases courtes, un tableau.
- Couvre chaque ligne de `contract-delta.md` (SC-005). En tête : « Non envoyée. Le porteur décide de l'envoi. »

## Definition of Done

- Contrat, types TypeScript et Dart, témoin et tests du contrat verts
- Écart avec `main` identique, ligne à ligne, à `contract-delta.md` ; copie du résultat dans la note de lane
- Rouge attendu ailleurs : opérations sans route jusqu'à WP10, back-office jusqu'à WP11
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Rupture pour les clients : la liste seule est autorisée. Un doute se signale, il ne se tranche pas ici.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un champ, un code ou un rôle retiré hors liste ; une exclusion de test trop large qui cacherait un futur retrait
- Une réponse d'erreur déclarée par `listCashDeposits` mais oubliée dans `listPspSettlements`
- Une note qui oublie une ligne de la liste
