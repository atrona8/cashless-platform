---
work_package_id: WP04
title: 'API : compte d’envoi des e-mails'
dependencies: [WP03]
requirement_refs:
- FR-015
- NFR-002
- NFR-003
- NFR-004
- C-003
- C-006
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 61f7914e8787a4de22a8cffe6069cefa88b8f0f5
created_at: '2026-12-07T13:47:49.434804+00:00'
subtasks: [T015, T016, T017, T018, T019]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/operator-settings/
create_intent:
- packages/ledger-sql/migrations/0111_operator_email_settings.sql
- apps/api/src/operator-settings/operator-settings.module.ts
- apps/api/src/operator-settings/email-settings.controller.ts
- apps/api/src/operator-settings/email-settings.service.ts
- apps/api/src/operator-settings/email-settings.repository.ts
- apps/api/src/operator-settings/smtp-vault.ts
- apps/api/test/unit/operator-settings/smtp-vault.spec.ts
- apps/api/test/integration/operator-settings/email-settings.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/email-settings.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0111_operator_email_settings.sql
- packages/ledger-sql/post-roles.sql
- apps/api/src/operator-settings/operator-settings.module.ts
- apps/api/src/operator-settings/email-settings.controller.ts
- apps/api/src/operator-settings/email-settings.service.ts
- apps/api/src/operator-settings/email-settings.repository.ts
- apps/api/src/operator-settings/smtp-vault.ts
- apps/api/src/config/config.ts
- apps/api/test/unit/operator-settings/smtp-vault.spec.ts
- apps/api/test/integration/operator-settings/email-settings.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/email-settings.cases.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — API : compte d’envoi des e-mails

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0.7, §0.8, §1, §4 (fait foi), §9 bis ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/data-model.md` §1 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` R1 ;
  `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US6, FR-015, NFR-002, NFR-004, C-003, C-006 ;
- code : `apps/api/src/common/iban-vault.ts` et son usage dans `apps/api/src/payouts/payouts.service.ts` ;
  `apps/api/src/config/config.ts` (`IBAN_KEYRING`, `IBAN_ACTIVE_KID`, refus en production) ;
  une écriture du personnel avec réauthentification et idempotence (ex. `apps/api/src/identity/users/users.controller.ts`
  `createUser`) ; l'audit (`audit_log`, service d'audit existant) ;
- base : `packages/ledger-sql/migrations/0093_iban_sealed.sql` (CHECK `enc:v1:%`), une migration récente avec RLS
  (`0108_platform_views_payout.sql` ou voisine), `packages/ledger-sql/post-roles.sql` (convention des droits) ;
- tests : `apps/api/test/unit/` du coffre IBAN s'il existe, `apps/api/test/unit/config.spec.ts`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Servir `getOperatorEmailSettings` et `setOperatorEmailSettings` : compte d'envoi du prestataire, mot de passe en
écriture seule, scellé par un anneau de clés applicatif (`SMTP_KEYRING`), jamais rendu, jamais journalisé. Écart de
sécurité **accepté par le porteur** (DM `01M985VDHS3K4H731M0WV60XRA`, au lieu du KMS) : ne pas aller au-delà.

## Subtask T015 — Migration et droits

- `0111_operator_email_settings.sql` : table de `data-model.md` §1, CHECK (port, `enc:v1:%`, nom affiché sans
  `\r`/`\n`, cohérence `password_sealed`/`password_set_at`), RLS selon la convention des tables voisines. Droits
  dans `post-roles.sql`. Ne touche à aucun `.sql` généré.
- Vérifier que la série de migrations s'applique sur une base neuve (commande de la fiche).

## Subtask T016 — Coffre et configuration

- `config.ts` : `smtpKeyring` (`SMTP_KEYRING`, `SMTP_ACTIVE_KID`) parsé comme les IBAN ; production sans anneau
  valide → erreur au chargement (même chemin que l'IBAN) ; `mailSmtpReal: boolean` (`MAIL_SMTP_REAL === '1'`) pour
  WP05.
- `smtp-vault.ts` : `sealSmtpPassword`, `openSmtpPassword` (§4), AAD liée au prestataire ; ouvrir avec un autre
  `operator_id` doit échouer. **Aucun import de `apps/api/src/kms/`.**

## Subtask T017 — Lecture et enregistrement

- Repository : `SELECT` explicite sans `password_sealed` pour la lecture ; `INSERT … ON CONFLICT (operator_id) DO
  UPDATE`, mot de passe mis à jour seulement s'il est fourni.
- Contrôleur `operators/:operator_id/email-settings` : `GET` → `200` ou `404 EMAIL_SETTINGS_NOT_SET` ; `PUT` →
  `OPERATOR_ADMIN`, réauthentification récente, idempotence (mécanismes existants, décorateurs identiques aux
  écritures du personnel), validation du contrat (`422 VALIDATION_FAILED` avec `violations`).
- Enregistrer `OperatorSettingsModule` dans `app.module.ts` (une ligne, §9 bis).

## Subtask T018 — Audit et journaux

- Audit `OPERATOR_EMAIL_SETTINGS_UPDATED` : champs changés nommés, `password: 'changed'` au plus.
- Vérifier le journal des requêtes de l'API : si le corps peut être journalisé, masquer `password` ; preuve par test
  (journal capturé, mot de passe absent). Idempotence : la réponse stockée pour rejeu ne contient pas le mot de passe
  (elle n'en contient jamais) ; le corps de requête stocké, s'il l'est, ne doit pas le contenir en clair — vérifier
  l'intercepteur et le noter.

## Subtask T019 — Tests

- Unitaires du coffre : aller-retour, AAD d'un autre prestataire refusée, `kid` inconnu refusé, format `enc:v1:`.
- Intégration : `GET` avant réglage → `404` ; `PUT` puis `GET` → valeurs, `password_set: true`, `password_set_at`,
  **aucune** occurrence du mot de passe dans le corps des réponses, l'audit, les journaux capturés et la colonne (qui
  commence par `enc:v1:`) ; `PUT` sans `password` → date inchangée ; port 26 → `422` ; nom avec `\n` → `422` ;
  sans réauthentification récente → `REAUTH_REQUIRED` ; `ORGANIZER_ADMIN` → `403`.
- Isolement : `email-settings.cases.ts` (2 cas) inscrit dans le registre de WP03 (une ligne, §9 bis).
- Production sans `SMTP_KEYRING` → refus au démarrage (test sur le chargement de la configuration).
- Test de borne : `smtp-vault.ts` et `operator-settings/*.ts` n'importent rien de `kms/` (lecture des sources).

## Points de sécurité

- Règle 1 : l'anneau est l'écart accepté ; tout autre affaiblissement (mot de passe en clair, relu, journalisé) est à
  soumettre. Fichiers à faire relire par une personne : `smtp-vault.ts`, migration `0111`, `post-roles.sql`.

## Definition of Done

- Tests du lot verts, `typecheck` à 0 ; matrice `x-roles` : seule `sendOperatorTestEmail` reste « non servie ».

## Ce que le relecteur doit casser

- Le mot de passe dans une réponse, l'audit, un journal, le rejeu d'idempotence ou en clair en base.
- Un `PUT` sans mot de passe qui l'efface ; un `GET` qui lit `password_sealed`.
- Un démarrage en production sans anneau ; un import de `kms/`.
