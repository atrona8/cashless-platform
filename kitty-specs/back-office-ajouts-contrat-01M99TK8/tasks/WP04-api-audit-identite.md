---
work_package_id: WP04
title: "API : journal d'audit et réglages d'identité"
dependencies: [WP01]
requirement_refs:
- FR-007
- FR-010
- NFR-001
- NFR-002
- NFR-003
- NFR-005
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: 10e84a0d33b34d354ac15bc63d2b27431d905257
created_at: '2026-12-08T10:18:18.345373+00:00'
subtasks: [T015, T016, T017, T018, T019]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/audit/
create_intent:
- apps/api/src/audit/audit-read.controller.ts
- apps/api/src/audit/audit-read.service.ts
- apps/api/src/audit/audit-read.dto.ts
- apps/api/src/organization/platform/identity-settings.controller.ts
- apps/api/src/organization/platform/identity-settings.service.ts
- apps/api/test/integration/audit/audit-read.spec.ts
- apps/api/test/integration/platform/identity-settings.spec.ts
- apps/api/test/integration/end-to-end/x-roles-cases/audit.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/identity-settings.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/audit/audit-read.*.ts
- apps/api/src/audit/audit.module.ts
- apps/api/src/organization/platform/identity-settings.*.ts
- apps/api/src/organization/platform/platform.module.ts
- apps/api/test/integration/audit/**
- apps/api/test/integration/platform/identity-settings.spec.ts
- apps/api/test/integration/end-to-end/x-roles-cases/audit.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/identity-settings.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/audit.cases.ts
role: implementer
tags: []
---

# Work Package Prompt: WP04 — API : journal d'audit et réglages d'identité

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`listAuditEvents`, `AuditEvent`, `getPlatformIdentitySettings`,
`PlatformIdentitySettings`), §2, §3, ce prompt, puis seulement :

- `research.md` R4, R5 ; `spec.md` US3, US4 ; la décision `decisions/DM-01M99W4RCQD91JYKEYFFJ2E096.md` ;
- `packages/ledger-sql/migrations/0004_audit_log.sql` l. 1-32 et 72-78 ; `packages/ledger-sql/post-roles.sql`
  l. 100-135 (droits de `cashless_platform`, politique `operator_id IS NULL`) ;
- `apps/api/src/organization/platform/platform-access.ts` (`reader`) et `platform.module.ts` ;
- `apps/api/src/audit/audit.module.ts` ;
- `apps/api/src/config/config.ts` (`issuer` ~l. 234-273) ; `apps/api/src/identity/oidc-verifier.ts`
  (`APPROVAL_TOKEN_MAX_SECONDS`) ; `apps/api/src/device-tokens/token-signer.port.ts` (`kid`, `isFake`) ;
  `apps/api/src/customer-auth/otp-providers.ts` et `otp-chain.ts` (fournisseurs SMS et leur caractère faux).

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Deux lectures : le journal d'audit de **son** périmètre (prestataire : ses lignes par la RLS ; plateforme : les lignes
de la plateforme seulement, décision du porteur), et les réglages d'identité de la plateforme, liste fermée sans
aucun secret.

## Subtask T015 — `listAuditEvents`

- `apps/api/src/audit/audit-read.{controller,service,dto}.ts`, déclarés dans `audit.module.ts` (importer les modules
  fournissant `PlatformAccess` si besoin, sans cycle ; si un cycle apparaît, déclarer le contrôleur dans
  `platform.module.ts` et le dire).
- Lecteur : `platformAccess.reader(req, ['OPERATOR_ADMIN'])` — `PLATFORM_ADMIN` → transaction de plateforme
  (`cashless_platform` voit `operator_id IS NULL` seulement) ; sinon transaction du prestataire de la personne.
  **Aucune politique ni droit de base ajouté** ; ajoute `WHERE operator_id IS NULL` (plateforme) ou
  `WHERE operator_id = $operator` (prestataire) en plus de la RLS (deux barrières).
- Filtres : `from` (inclus), `to` (exclu), `actor_id` (uuid), `action`, `object_type` (égalité), `object_id`
  (égalité) ; valeur mal formée (date, uuid, longueur) → `422 VALIDATION_FAILED`. Les filtres sont dans le SQL
  (paramétré), jamais appliqués après lecture.
- Curseur `(occurred_at desc, id desc)` §2 ; limite 50/200.
- Colonnes SÉLECTIONNÉES nommément (pas de `SELECT *`) : celles d'`AuditEvent` ; `id::text AS audit_id`. Jamais
  `chain_key`, `seq`, `prev_hash`, `row_hash`, `operator_id`.
- `exercisedRole` posé sur la requête (fait par `reader`).

## Subtask T016 — Tests du journal

`apps/api/test/integration/audit/audit-read.spec.ts` (base `cashless_wp04`), lignes semées par le rôle propriétaire
(`withOwner`) ou par une action réelle :
- prestataire A voit ses lignes, jamais celles de B ni de la plateforme ;
- plateforme voit les lignes `operator_id IS NULL`, jamais celles de A ou B (décision ADR-327) ;
- chaque filtre réduit le résultat attendu ; `to` exclu ; combinaison de filtres ;
- `from=abc`, `actor_id=x`, `action` de 65 caractères → 422 ; curseur forgé → 422 ;
- pagination sans perte ni doublon sur des lignes de même `occurred_at` ;
- réponse : aucune clé `chain_key`, `seq`, `prev_hash`, `row_hash`, `operator_id` (parcours des clés) ;
- `ORGANIZER_ADMIN`, `SUPERVISOR`, `MERCHANT_ADMIN` → 403 ;
- latence p95 < 300 ms sur 20 appels (sauté sous `SKIP_LATENCY`).

## Subtask T017 — `getPlatformIdentitySettings` [P]

- `apps/api/src/organization/platform/identity-settings.{controller,service}.ts`, dans `platform.module.ts`.
- `PLATFORM_ADMIN` seul (`assertPlatformAdmin` ou `PlatformAccess.platform(req)`), aucune lecture de base.
- Valeurs, **liste fermée** construite champ par champ (jamais un étalement d'objet de configuration) :
  `issuer` (config OIDC), `vendor_pin_max_attempts` (constante existante de la règle des 5 essais — cherche-la ; si
  elle n'existe qu'en SQL, une constante TS commentée avec renvoi à `0031`), `approval_token_max_seconds`
  (`APPROVAL_TOKEN_MAX_SECONDS`), `approval_token_single_use: true` (vérifie que le `jti` est bien consommé une fois ;
  sinon `false` et le dire), `device_token_signer` (`provider` `'FAKE'` si `isFake`, sinon `'KMS'` ; `key_id` = `kid`),
  `sms_providers` (noms et `fake` de la chaîne OTP dans l'ordre), `per_operator_sms_account: false`.
- Si un port (signataire, chaîne OTP) n'est pas injectable dans le processus de l'API du personnel, **ne pas
  l'importer de force** : lire l'information depuis la configuration chargée (`config.ts`) et le dire dans le rapport.

## Subtask T018 — Tests des réglages [P]

`apps/api/test/integration/platform/identity-settings.spec.ts` : 200 pour `PLATFORM_ADMIN` avec exactement les clés
du schéma ; aucune valeur ne ressemble à une clé ou un secret (pas de `-----BEGIN`, pas de JWK `d`, pas de chaîne de
plus de 200 caractères, pas de clé `secret`, `password`, `private`) ; `OPERATOR_ADMIN` et autres → 403.

## Subtask T019 — Cas de la matrice et d'isolement

`x-roles-cases/audit.cases.ts`, `x-roles-cases/identity-settings.cases.ts`, `backoffice-isolation-cases/audit.cases.ts`
(personnel de B : aucune ligne de A ; identifiants de A absents).

## Definition of Done

- `PGDATABASE=cashless_wp04 npx jest --runInBand test/integration/audit test/integration/platform/identity-settings.spec.ts` vert ;
  typecheck API à 0 ; eslint du lot à 0.
- Aucune migration ni politique ajoutée ; `post-roles.sql` intact.

## Risques et consignes au relecteur (à faire relire par une personne : OP-N289)

- Vérifier que `PLATFORM_ADMIN` passe par `PlatformTx` et `OPERATOR_ADMIN` par la transaction de **son** prestataire,
  sans paramètre qui permette de choisir un autre prestataire.
- Chercher toute colonne de chaîne ou de prestataire rendue ; tout filtre appliqué hors SQL.
- Réglages : aucun champ issu d'un étalement de configuration ; aucun secret.
