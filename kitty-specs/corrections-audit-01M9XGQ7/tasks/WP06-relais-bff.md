---
work_package_id: WP06
title: Relais du BFF pour toutes les opérations servies par AU
dependencies: []
requirement_refs:
- NFR-005
- C-002
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 40adae8544dd978008fe04aadfcfc6b1648bbd50
created_at: '2026-12-15T21:46:07.802158+00:00'
subtasks: [T023, T024, T025, T026, T027]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/bff/
create_intent: [apps/back-office/test/server/bff/added-au.ts, apps/back-office/test/server/bff/text-params.test.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit-corrections.cases.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/server/bff/operations.ts, apps/back-office/src/server/bff/validate.ts, apps/back-office/src/server/api-client.ts, apps/back-office/test/server/bff/**, apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit-corrections.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/registry.ts]
role: implementer
tags: []
---
# Work Package Prompt: WP06 : Relais du BFF pour toutes les opérations servies par AU

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A2, §1 (liste et forme, fait foi), §4 ; `<M>/spec.md` NFR-005, C-002.
- `apps/back-office/src/server/bff/operations.ts` (forme `get`/`post`, `upstream`, `write`, `idempotent`, `body`,
  `enumParams`, `intParams`), `validate.ts`, `write-guard.ts`, `apps/back-office/src/server/api-client.ts` (construction
  du chemin vers l'API), `src/app/api/bff/[operation]/route.ts` (lecture seule pour toi).
- Tests : `apps/back-office/test/server/bff/` (`added-e.ts` comme modèle, `operations-contract.test.ts`,
  `operations-list.test.ts`, `contract-match.test.ts`, `route-write.test.ts`, `upstream-method.test.ts`,
  `validate-int.test.ts`, `no-secret-body-log.test.ts`).
- API : `apps/api/test/integration/end-to-end/backoffice-isolation-cases/` (`registry.ts`, un fichier de cas modèle),
  `x-roles-cases/` (présence de cas par opération).

## Objective

Le relais du back-office passe les 25 opérations du §1 d'`interfaces.md`, avec les gardes du contrat (écriture,
idempotence, réauthentification, méthode amont, corps), en une seule fois, avant tout écran (A2). Aucun droit jugé par le
relais. Chaque opération nouvellement servie a un cas d'isolement côté API (NFR-005).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : aucune.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T023 — Lectures

- `getParticipation`, `getPointOfSale`, `listPlatformFeeRules`, `listAccountMappings` (requête `entity_party_id`),
  `listTagKeyCheckRuns` (pagination si le contrat en a), `getOperatorPayoutJustification` (requête `payout_id`),
  `getPayment`, `getPspTopup`, `getVendor`. Paramètres de chemin et de requête **exactement** ceux du contrat.

### T024 — Écritures

- `setOfflineCeiling`, `setOrganizerOfflinePolicy` (PUT), `updateOperator`, `updateOrganizer`, `updateMerchant`,
  `updateParticipation`, `renamePointOfSale`, `updateMediaBatch` (PATCH), `createPlatformFeeRule`,
  `createAccountMappingVersion` (POST json), `retryTagKeyJob`, `issueClaimCodeOrder`, `catchUpBatchPreload` (POST
  `none`), `importClaimCodeAssociations` (POST `csv`), `upsertPhoneModel` (PUT), `deletePhoneModel` (DELETE).
- Toutes : `write: true` ; `idempotent: true` **seulement** si le contrat déclare `Idempotency-Key` (pas pour
  `upsertPhoneModel` ni `deletePhoneModel` : vérifie dans `openapi.yaml`). `202` relayé tel quel.
- `issueClaimCodeOrder` : réponse secrète (A11) ; vérifie que `cache-control: no-store` s'applique et qu'aucun corps de
  réponse n'est journalisé (`no-secret-body-log.test.ts` : ajoute ce cas). Mets à jour le compte de la liste fermée en
  tête de fichier.

### T025 — Paramètres texte

- `textParams?: Record<string, { maxLength: number }>` dans `BffOperation` ; `manufacturer` et `model` (1 à 100).
  Refus `404` (comme une opération inconnue) de `/`, `\`, `..`, `?`, `#`, `%`, de tout caractère de contrôle ou de
  saut de ligne, du vide et du trop long ; valeur transmise par `encodeURIComponent`.
- `text-params.test.ts` : un test par refus, un test du chemin amont encodé (espace, accent, `+`).

### T026 — Liste des ajouts et tests du relais

- `added-au.ts` (forme d'`added-e.ts`) : les 25 opérations, pour `operations-contract.test.ts` et
  `operations-list.test.ts` (inscris la liste là où ces tests l'attendent ; retouche hors carte déclarée si un autre
  fichier de test le demande).
- Tous les tests de `test/server/bff/` verts.

### T027 — Isolement (NFR-005)

- Pour chaque opération du §1, vérifie qu'un cas existe dans les balayages de l'API (`x-roles-cases/*` pour les rôles,
  `backoffice-isolation-cases/*` pour le cloisonnement : autre prestataire, organisateur ou commerçant → `404`).
- Les cas manquants vont dans `backoffice-isolation-cases/audit-corrections.cases.ts`, inscrit dans `registry.ts`.
  Lance `backoffice-isolation.spec.ts` sur ta base.
- Note du lot : tableau opération → fichier de cas (pour WP15, SC-002).

## Points de sécurité du lot

- Aucun écart : liste fermée étendue aux seules opérations du contrat listées au §1. Une opération ajoutée hors §1 est
  une faute.
- `textParams` est un nouveau chemin d'entrée : un test par refus ; mutation vérifiée (retirer le refus de `/` ou `..`).
- Fichiers à faire relire par une personne : `operations.ts`, `validate.ts`, `api-client.ts` (si modifié).

## Ce que le relecteur doit tenter de casser

Une opération relayée hors §1 ; un chemin ou un paramètre différent du contrat ; une écriture sans `write` ou sans
clé quand le contrat l'exige ; un PATCH envoyé en POST à l'API ; un paramètre texte qui atteint un autre chemin
(`a/../b`, `%2F`, saut de ligne) ; la réponse de `issueClaimCodeOrder` journalisée ou mise en cache ; une opération du
§1 sans cas d'isolement.

## Definition of Done

- T023 à T027 faits ; `npx jest test/server/bff --runInBand` vert ; `backoffice-isolation.spec.ts` vert ; lint, format,
  types du back-office propres.
- Commit `feat(WP06): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
