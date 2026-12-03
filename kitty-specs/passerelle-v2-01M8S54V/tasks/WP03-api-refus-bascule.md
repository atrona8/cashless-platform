---
work_package_id: WP03
title: API, bascule vers une passerelle refusée
dependencies: [WP01, WP02]
requirement_refs:
- FR-002
- FR-003
- FR-006
- NFR-001
- NFR-002
- SC-002
- SC-004
planning_base_branch: feat/passerelle-v2
merge_target_branch: feat/passerelle-v2
branch_strategy: Planning artifacts for this mission were generated on feat/passerelle-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/passerelle-v2 unless the human explicitly redirects the landing branch.
subtasks: [T011, T012, T013, T014, T015]
phase: Phase 2 - API et démarrage
agent: claude
history:
- timestamp: '2026-12-02T06:43:12Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/debit-authority/
create_intent: [apps/api/test/integration/debit-authority/gateway-v2-refused.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/errors/sqlstate-map.ts, apps/api/test/unit/errors/sqlstate-map.spec.ts, apps/api/src/debit-authority/**, apps/api/test/integration/debit-authority/**, apps/api/test/support/edge-fixtures.ts, apps/api/test/integration/edge/routes/**, apps/api/test/integration/edge/journal/**, apps/api/test/integration/edge/sync/**, apps/api/test/integration/edge/packs/**, apps/api/test/integration/edge/*.spec.ts, apps/api/test/integration/end-to-end/x-roles-cases/edge.cases.ts, apps/api/test/integration/transverse/errors.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 : API, bascule vers une passerelle refusée

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-A/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1.5, §2.1, §2.2 (font foi) ;
- `<M>/spec.md` US1, US2, US4, FR-002, FR-003, FR-006, NFR-001, NFR-002 ; `<M>/plan.md` IC-02 ;
- `apps/api/src/debit-authority/debit-authority.service.ts` (en-tête l. 1-13, `change` l. ~72-160) ;
- `apps/api/src/errors/sqlstate-map.ts` (forme des entrées) et `test/unit/errors/sqlstate-map.spec.ts` ;
- `apps/api/test/support/edge-fixtures.ts` (`seedEdgeWorld` l. ~252, insertion de passerelle l. ~309-335),
  `test/integration/edge/routes/support.ts` (l. ~130-145, `edge_grant_authority`),
  `test/integration/debit-authority/debit-authority-world.ts` (l. ~180-195, `edge_ack_handover`).

## Objective

L'API refuse la demande de bascule de l'autorité de débit vers une passerelle par `422 GATEWAY_V2_ONLY`, en amont,
sans aucun effet ; `CL070` de la base se traduit par la même réponse ; la lecture de l'autorité répond toujours
`CENTRAL`. Les suites existantes de la passerelle et de la bascule restent vertes en ouvrant l'interrupteur de **leur**
prestataire (tests de la V2 gardés, C-001).

## Branch Strategy

- Branche de planification et de fusion : `feat/passerelle-v2`. Worktree alloué par lane (`lanes.json`).
- Dépend de WP01 et WP02 : `bash <R>/docs/passation-A/scripts/merge-deps.sh <lettre>` avant de commencer.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission passerelle-v2-01M8S54V`.

## Périmètre et arbitrages

- Le refus en amont passe par `gateway_v2_enabled(operator)` (EXECUTE accordé à `cashless_app` par WP01), sur la
  connexion de la transaction du service. **Pas** de lecture de `NODE_ENV`, **pas** de constante « toujours refusé » :
  la base reste la source unique de l'état de l'interrupteur.
- Place du refus : **après** la résolution du grand livre et le contrôle du rôle (un appelant sans droit reçoit
  toujours son 403/404 d'avant, aucune information sur la V2), **en tête** de la branche `target === 'EDGE'`, avant la
  validation de `edge_gateway_id`, la lecture de `edge_gateway`, `edge_grant_authority`,
  `edge_expose_device_token_families` et l'audit.
- La reprise forcée (`force`) et les branches `CENTRAL` ne changent pas.
- Fixtures : ouvrir l'interrupteur **du prestataire du test seulement** (`interfaces.md` §1.5), jamais d'un
  prestataire fixe partagé ; ne jamais refermer ni supprimer la ligne d'un autre prestataire. Les suites parallèles
  sur base partagée ne doivent pas s'influencer.
- FR-006 (recharge en espèces hors ligne) est **déjà** refusée depuis la mission 7 : aucun code. Tu en apportes la
  preuve (T015).

## Subtask T011 — `CL070` → `422 GATEWAY_V2_ONLY`

- Entrée `CL070: { code: 'GATEWAY_V2_ONLY', status: 422 }` dans `sqlstate-map.ts`, à sa place numérique.
- Le code doit être une valeur du type `ProblemCode` généré par WP02 ; si le type n'est pas encore fusionné dans ta
  lane, lance `merge-deps.sh` et arrête-toi si ça ne suffit pas.
- Cas ajouté dans `sqlstate-map.spec.ts` ; si une matrice vérifie que chaque `CLxxx` levé par les migrations a une
  entrée (ou l'inverse), elle doit rester verte.

## Subtask T012 — Refus en amont dans le service

- Dans `change` : `SELECT gateway_v2_enabled($1) AS open` avec `operatorId` ; `false` → `ProblemException` qui produit
  `422` et `code: 'GATEWAY_V2_ONLY'` (regarde comment `sqlstate-map` construit l'erreur pour garder la même forme de
  corps), avec un `detail` qui nomme le report en V2 (ADR-304).
- Mets à jour l'en-tête du fichier (tableau des branches) : `EDGE` → refus `GATEWAY_V2_ONLY` tant que l'interrupteur
  du prestataire est fermé (mission A).

## Subtask T013 — Fixtures des suites existantes

- `edge-fixtures.ts` : dans `seedEdgeWorld` (et toute fabrique qui crée un prestataire pour une passerelle), ouvrir
  l'interrupteur du prestataire juste après sa création, par la connexion propriétaire.
- `edge/routes/support.ts`, `debit-authority-world.ts`, et toute autre fixture de `owned_files` qui appelle
  `edge_grant_authority`, `edge_ack_handover`, `register_edge_gateway` ou la route de bascule vers `EDGE` : idem, pour
  leur prestataire.
- **Aucune attente d'un test existant ne change.** Si un test ne peut rester vert qu'en changeant son attente,
  arrête-toi sur ce test et signale-le.
- Recense les suites qui n'utilisent pas ces fixtures et qui tombent quand même (lance tout
  `test/integration/edge/` et `test/integration/debit-authority/`) ; corrige dans `owned_files`, ou signale.

## Subtask T014 — Suite `gateway-v2-refused.spec.ts`

Dans `test/integration/debit-authority/`, avec un prestataire **neuf** dont l'interrupteur n'est jamais ouvert :

1. `POST /ledgers/{id}/debit-authority` `{target: 'EDGE', edge_gateway_id}` par un `OPERATOR_ADMIN` →
   `422`, `code: 'GATEWAY_V2_ONLY'`.
2. NFR-002 : après le refus, `get_debit_authority` rend `CENTRAL` et la même époque ; aucune ligne
   `debit_authority_handover`, aucun audit `EDGE_AUTHORITY_*`, aucune demande d'approbation, aucune exposition de
   jetons pour ce grand livre (comptages limités au prestataire du test).
3. Un appelant sans le rôle exigé reçoit le même refus de droit qu'avant (pas `422`).
4. `GET /ledgers/{id}/debit-authority` → `authority: 'CENTRAL'`.
5. Défense de dernier rang : appel direct de `edge_grant_authority` par la connexion `cashless_app` (passerelle posée
   en propriétaire, interrupteur fermé) → l'erreur levée se traduit en `422 GATEWAY_V2_ONLY` par `sqlstate-map`
   (test au niveau de la traduction, ou par une route si une route passe la garde du service).
6. Même prestataire, interrupteur ouvert ensuite par le propriétaire → la bascule passe (preuve que le refus vient
   bien de l'interrupteur).
- Mutations : refus en amont retiré → cas 1 rouge par CL070 traduit ? (note ce que tu observes : la garde en base doit
  alors produire la même réponse, cas 2 doit rester vert) ; entrée `CL070` retirée → cas 5 rouge.

## Subtask T015 — Matrices transverses et non-régression

- `test/integration/transverse/errors.spec.ts`, `end-to-end/x-roles-cases/edge.cases.ts` : mets à jour ce qui recense
  les codes d'erreur ou les cas de la bascule (ajout de `GATEWAY_V2_ONLY`, interrupteur ouvert pour le prestataire des
  cas existants), sans changer leurs attentes.
- NFR-001 et FR-006 : relance `test/integration/offline/processing.spec.ts` (cas l. ~155 : lot mixte, `TOPUP_CASH`
  rejeté `OFFLINE_NOT_ALLOWED` sans mouvement, les autres opérations passent) et `batches-run.spec.ts` ; cite-les
  comme preuve de FR-006 dans ta note.

## Validation (base `cashless_wp03`)

- `reset-db`, puis, en série : `test/unit/errors/`, `test/integration/debit-authority/`, `test/integration/edge/`
  (hors `edge/process/`, à WP04), `test/integration/transverse/errors.spec.ts`, `test/integration/offline/`.
- `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p apps/api/tsconfig.json`.

## Definition of Done

- Refus en amont, traduction CL070, fixtures, nouvelle suite et matrices commités ; suites listées vertes.
- Compte rendu : liste des suites retouchées (avec la nature exacte : ouverture d'interrupteur seulement) ; mutations ;
  fichiers à faire relire : `debit-authority.service.ts`.

## Reviewer Guidance

- Le refus est-il atteint avant **tout** effet ? Lire la branche ligne à ligne.
- Une fixture ouvre-t-elle l'interrupteur d'un prestataire partagé ou d'un autre test ? Bloquant.
- Une attente existante changée ? Bloquant, sauf accord écrit de l'orchestrateur.
- Relancer `test/integration/edge/` complet et `debit-authority/` sur une base neuve.
