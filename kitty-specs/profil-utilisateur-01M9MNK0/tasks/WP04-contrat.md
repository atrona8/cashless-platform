---
work_package_id: WP04
title: 'Contrat : 23 opérations du profil'
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-005
- FR-007
- FR-008
- FR-011
- NFR-006
- C-003
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-profil-utilisateur-01M9MNK0
base_commit: 55671025d9ff12a3afe1791d7f4ac0fae1a0a2bc
created_at: '2026-12-12T09:22:03.070936+00:00'
subtasks: [T016, T017, T018, T019, T020]
phase: Phase 3 - Contrat et coffre
agent: claude
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent: [tools/contract-stability/pii-params.test.mjs]
execution_mode: code_change
model: sonnet
owned_files: [packages/contracts/openapi.yaml, packages/contracts/generated/**, packages/contracts/dart/**, tools/contract-stability/contract-baseline.json, tools/contract-stability/pii-params.test.mjs, package.json, apps/api/src/http/messages.fr.json, apps/api/src/http/messages.en.json, apps/back-office/src/lib/api/types.ts, apps/back-office/src/generated/operation-roles.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP04 : Contrat : 23 opérations du profil

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/contracts/contract-delta.md` (liste, schémas, codes) et `<M>/interfaces.md` §0 (E2, E3), §2 ;
- `packages/contracts/openapi.yaml` : `/me` (`getMe`, ~l. 7136) et `/me/media` (forme d'une route festivalier,
  `humanBearer`), `/staff/me` (`getStaffProfile`, ~l. 13313), une route sous `/operators/{operator_id}` récente
  (`getOperatorDeskDebt`), une écriture idempotente avec PUT (chercher `put:` et `Idempotency-Key`), une route à
  limite de corps propre (`importDeviceJournal`, `PAYLOAD_TOO_LARGE`), le schéma `ProblemCode` et `components/responses` ;
- `/customer-auth/otp` (~l. 6978) pour `OTP_RATE_LIMITED`, `OTP_INVALID` et l'en-tête `Retry-After` ;
- `apps/api/src/http/language.ts` (le `satisfies` sur `ProblemCode`) et `messages.fr.json` / `messages.en.json` ;
- `tools/contract-stability/check.mjs`, `contract-baseline.json`, `check-baseline-decision.mjs` (comment un ajout est
  déclaré et quelle ligne de décision le message de commit doit porter) ;
- `packages/contracts/package.json` (`generate`), `apps/back-office/package.json` (`gen:roles`),
  `apps/back-office/src/lib/api/types.ts` (en-tête : liste fermée des opérations du relais).

## Objective

Ajouter au contrat les 23 opérations de `contract-delta.md`, leurs schémas et trois `ProblemCode`, **sans changer
une seule opération existante**, puis régénérer ce qui en dépend et ajouter un contrôle qui interdit toute donnée
personnelle dans un chemin ou une requête.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Aucune dépendance.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission profil-utilisateur-01M9MNK0`.
- Message de commit : contient la ligne `Décision du porteur : 12/12/2026 DM-01M9MQ08S21VQCBJQ9D0NP6RSR`.

## Périmètre et arbitrages

- **Ajouts seulement** : `git diff` sur `openapi.yaml` ne doit montrer aucune ligne retirée hors des listes que tu
  complètes (`ProblemCode`, tags). `getMe` et `getStaffProfile` inchangées.
- Vérifie qu'aucun chemin ne collisionne (`/users/{user_id}` existe-t-il déjà pour le personnel ? Si oui, garde le
  chemin de `contract-delta.md` s'il est libre, sinon prends `/users/{user_id}/profile` sous la même racine et
  signale-le). Un renommage de forme n'est pas un changement de droit.
- `x-process: public` partout. `x-roles` exactement ceux de `contract-delta.md` : les rôles du personnel pour
  `/staff/me/*` = ceux de `getStaffProfile`.
- Le x-roles matrix (`x-roles-matrix.spec.ts`) rougira tant que WP09 n'a pas ajouté les cas : c'est attendu, ne
  l'exécute pas et ne le modifie pas.

## Subtask T016 : chemins de soi-même

- `/me/profile` (GET `getMyProfile`, PUT `putMyProfile`), `/me/profile/photo` (GET, PUT, DELETE),
  `/me/phone-change` (POST), `/me/phone-change/confirm` (POST) ; mêmes sept sous `/staff/me/…` avec
  `/staff/me/phone-verification` et `/confirm`. Écritures : `Idempotency-Key` requis ; dépôt de photo : `413` au-delà
  de 3 Mio ; `422 PROFILE_PHOTO_INVALID`. Changement et vérification : `202` ou `200` avec `PhoneChallenge`
  (`challenge_id`, `expires_in` = 300) ; `409 PHONE_UNAVAILABLE` ; `429 OTP_RATE_LIMITED` avec `Retry-After` ;
  confirmation : `422 OTP_INVALID`. DELETE de la photo : `204`, idempotent (aucune photo : `204` aussi).
- Descriptions courtes en français : finalité du champ (ADR-353), « jamais bloquant ».

## Subtask T017 : chemins du support et des statistiques

- `/customers/{customer_id}/profile(+/photo)`, `/users/{user_id}/profile(+/photo)` : `OPERATOR_ADMIN` ;
  `/operators/{operator_id}/customers/{customer_id}/profile(+/photo)` et `…/users/{user_id}/profile(+/photo)` :
  `PLATFORM_ADMIN`. Description : « chaque lecture est journalisée (`PROFILE_VIEWED`, `PROFILE_PHOTO_VIEWED`) ;
  inconnu ou d'un autre prestataire : 404 ; la personne de la plateforme n'est jamais lue ici ».
- `/events/{event_id}/audience-stats` : `ORGANIZER_ADMIN`, `OPERATOR_ADMIN` ; `AudienceStats`.

## Subtask T018 : schémas, codes, messages

- Schémas de `interfaces.md` §2, `additionalProperties: false` sur les corps reçus, `format: date` pour
  `birth_date`, `maxLength: 80` pour `city`/`district`, `enum` pour `sex`, `age_band`, `media_type`, `channel`.
- `ProblemCode` += `PROFILE_BIRTH_DATE_INVALID`, `PROFILE_PHOTO_INVALID`, `PHONE_UNAVAILABLE` ; messages fr et en
  **dans le même commit** (`PHONE_UNAVAILABLE` : neutre, « Ce numéro ne peut pas être utilisé. », jamais « déjà
  pris par … »).

## Subtask T019 : stabilité, génération, types

- Déclarer les ajouts dans `contract-baseline.json` selon `check.mjs` ; `node tools/contract-stability/check.mjs`
  vert ; `npm run generate` (racine) puis `npm run gen:roles -w @cashless/back-office` ; `types.ts` : ajouter les 23
  opérations à la liste du relais **et** mettre à jour le nombre dans son en-tête si le fichier l'énonce.
- `npx tsc --noEmit -p apps/api/tsconfig.json` et `-p apps/back-office` : code de sortie 0.

## Subtask T020 : contrôle « aucune donnée personnelle dans l'URL »

- `tools/contract-stability/pii-params.test.mjs` (`node --test`) : parcourt `openapi.yaml` ; échoue si un paramètre
  `in: path` ou `in: query` (direct ou par `$ref`) s'appelle `phone`, `birth_date`, `sex`, `city`, `district`,
  `photo`, ou contient `phone`/`birth`. Ajoute-le au script `check:stability` de `package.json`.
- Mutation : ajoute temporairement un paramètre `?phone=` à une route, constate l'échec, retire, `cmp`.

## Definition of Done

- `npm run check:stability` vert (sauf le matrix d'exécution, non lancé) ; typecheck API et back-office à 0 ;
  `jest test/ui/i18n` du back-office non concerné.
- Commit unique avec la ligne de décision ; `mark-status T016 … T020` ; `align-lane` ; `move-task --to for_review`.

## Reviewer Guidance

- Diff : aucune opération existante modifiée ; 23 `operationId` nouveaux exactement ; `x-roles` fidèles ; aucun
  paramètre personnel en chemin ou requête ; messages fr/en présents ; `PHONE_UNAVAILABLE` neutre.
