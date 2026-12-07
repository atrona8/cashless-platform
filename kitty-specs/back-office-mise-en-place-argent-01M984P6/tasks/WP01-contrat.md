---
work_package_id: WP01
title: 'Contrat : cinq opérations du prestataire'
dependencies: []
requirement_refs:
- C-001
- C-002
- FR-014
- FR-015
- FR-016
- FR-017
- NFR-002
- NFR-003
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 3ef5a89394fa0e140941308f7e4b53e6f4e73e7e
created_at: '2026-12-07T12:43:21.333880+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Contrat
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/integration/end-to-end/x-roles-cases/operator-console.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- packages/contracts/dart/**
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/x-roles/roles.json
- apps/back-office/src/generated/operation-roles.ts
- apps/api/test/integration/end-to-end/x-roles-cases/operator-console.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/registry.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Contrat : cinq opérations du prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0, §1 (fait foi), §9 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/contracts/api-additions.md` ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/data-model.md` §1 à §3 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : C-001, C-002, FR-014 à FR-017, NFR-002, NFR-003 ;
- outils : `tools/contract-stability/check.mjs` (en-tête, `subtreeHash`, `canonical`), `tools/contract-stability/x-roles/apply.mjs`,
  `tools/contract-stability/check-baseline-decision.mjs`, la fin de `contract-baseline.json` (`_comment`, dernières entrées de la mission J) ;
- modèle d'opérations voisines : `listUsers` (`GET /operators/{operator_id}/users`) et une écriture du personnel avec
  `Idempotency-Key` et réauthentification (chercher `REAUTH_REQUIRED` dans `openapi.yaml`) ;
- `apps/api/test/integration/end-to-end/x-roles-matrix.spec.ts` (garde des cas) et un fichier de cas voisin
  (`x-roles-cases/people.cases.ts`).

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Ajouter au contrat, de façon rétrocompatible, les cinq opérations du prestataire de `interfaces.md` §1 et leurs
schémas, les inscrire (rôles, base de stabilité, décision du porteur) et régénérer les types. **Aucune opération ni
aucun schéma existant n'est modifié.** Décision du porteur : accord du 07/12/2026, ADR-321 (écrit par WP13).

## Subtask T001 — Opérations et schémas

- Dans `packages/contracts/openapi.yaml`, ajouter les chemins `/operators/{operator_id}/dashboard`,
  `/app-ledger`, `/email-settings` (`get`, `put`) et `/email-settings/test` (`post`), près des autres chemins
  `/operators/{operator_id}/…`. Chaque opération : `operationId`, `summary` et `description` en français (règles :
  rôle, cloisonnement « autre prestataire → 404 », absence du mot de passe dans toute réponse, garde anti-SSRF,
  limite 5 essais / 10 min, destinataire = personne connectée, TLS exigé), `x-roles: [OPERATOR_ADMIN]` (écrit par
  `apply.mjs`, T002), `x-process: public`, paramètres et réponses par `$ref` existantes.
- Schémas `OperatorDashboard`, `OperatorAppLedger`, `OperatorEmailSettings`, `OperatorEmailSettingsUpdate`,
  `OperatorTestEmailResult` exactement comme `interfaces.md` §1 ; `additionalProperties: false` ; réutiliser les
  schémas existants (`Timestamp`, montant, devise, `EventStatus`) — vérifier leur nom exact. `password` :
  `writeOnly: true`, seulement dans `OperatorEmailSettingsUpdate`.
- Codes d'erreur nouveaux (`EMAIL_SETTINGS_NOT_SET`, `SMTP_PASSWORD_MISSING`, `RECIPIENT_MISSING`,
  `SMTP_HOST_NOT_ALLOWED`, `RATE_LIMITED` s'il n'existe pas, `APP_MODE_NOT_ALLOWED_IN_PRODUCTION` comme code de
  violation si les codes de violation sont énumérés) : les ajouter à l'énumération des codes si elle existe (sinon
  les citer dans les descriptions).

## Subtask T002 — `x-roles`

- `tools/contract-stability/x-roles/roles.json` : 5 entrées `{roles: ["OPERATOR_ADMIN"], source: "packages/contracts/openapi.yaml:<ligne>", note: "14f, ADR-321"}`.
- `node tools/contract-stability/x-roles/apply.mjs` puis `--check`.

## Subtask T003 — Base de stabilité

- `contract-baseline.json` : une entrée `admitted_additions` par pointeur ajouté (`path` pour chaque chemin,
  `schema` pour chaque schéma, `extension` pour `x-roles`/`x-process` si le vérificateur l'exige, `enum-value` pour
  chaque code ajouté), empreinte par `subtreeHash` (importer depuis `check.mjs`, ne pas recalculer à la main).
- Ajouter à `_comment` le paragraphe de `interfaces.md` §1. Lancer `npm run check:stability` (code 0 attendu).
- Message de commit : contient la ligne `Décision du porteur : 07/12/2026 ADR-321` (lue par
  `check-baseline-decision.mjs`) ; lancer ce script avant de rendre.

## Subtask T004 — Types générés

- `npm run generate -w @cashless/contracts`, `npm run generate:dart -w @cashless/contracts`, `npm run check -w
  @cashless/contracts` ; `npm run gen:roles -w @cashless/back-office` puis `-- --check`.
- `npm run typecheck -w @cashless/back-office` et `npm run typecheck -w @cashless/api` : codes de sortie à 0.

## Subtask T005 — Cas de la matrice `x-roles`

- `x-roles-cases/operator-console.cases.ts` : un cas par opération, sur le modèle des fichiers voisins (corps
  minimal valide via `schema-body.ts` pour le `PUT`) ; inscrit dans `registry.ts`.
- **Rouge attendu** : la matrice signale « route non servie » pour les 5 opérations tant que WP03 à WP05 ne sont pas
  faits (`interfaces.md` §1). Lance-la une fois et note dans la note du lot les seules lignes en échec ; toute autre
  ligne rouge est une faute à corriger.

## Points de sécurité

- Aucune réponse ne doit pouvoir porter le mot de passe : `OperatorEmailSettings` n'a **aucune** propriété de mot de
  passe, pas même facultative. Aucun rôle autre que `OPERATOR_ADMIN` (pas de `PLATFORM_ADMIN` : C-002).

## Definition of Done

- `npm run check:stability`, `check-baseline-decision.mjs`, `npm run check -w @cashless/contracts`,
  `gen:roles --check`, deux `typecheck` : codes 0. Matrice `x-roles` : seulement les 5 « route non servie ».
- Note : pointeurs ajoutés, codes ajoutés, nom des schémas réutilisés.

## Ce que le relecteur doit casser

- Une opération ou un schéma existant modifié (diff du YAML hors ajouts) ; une empreinte recopiée à la main.
- Une propriété de mot de passe dans un schéma de réponse ; un `PLATFORM_ADMIN` ajouté.
- Un code d'erreur utilisé dans une description mais absent de l'énumération (si elle existe).
- Une ligne rouge de la matrice autre que « route non servie » pour les 5 opérations.
