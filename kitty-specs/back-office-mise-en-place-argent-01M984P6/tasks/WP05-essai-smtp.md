---
work_package_id: WP05
title: 'API : e-mail d’essai'
dependencies: [WP04]
requirement_refs:
- FR-016
- NFR-002
- NFR-003
- C-003
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 719d028304ce93833231349b2ec5b535f4e13576
created_at: '2026-12-07T15:17:44.609341+00:00'
subtasks: [T020, T021, T022, T023, T024, T025]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/operator-settings/mail/
create_intent:
- apps/api/src/operator-settings/mail/mail-sender.port.ts
- apps/api/src/operator-settings/mail/smtp-mail-sender.ts
- apps/api/src/operator-settings/mail/fake-mail-sender.ts
- apps/api/src/operator-settings/mail/smtp-host-guard.ts
- apps/api/src/operator-settings/mail/test-email.controller.ts
- apps/api/src/operator-settings/mail/test-email.service.ts
- apps/api/src/operator-settings/mail/mail.module.ts
- apps/api/test/unit/operator-settings/mail/smtp-host-guard.spec.ts
- apps/api/test/unit/operator-settings/mail/smtp-mail-sender.spec.ts
- apps/api/test/integration/operator-settings/test-email.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/test-email.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/operator-settings/mail/**
- apps/api/src/external-services/services.ts
- apps/api/src/processes/bootstrap.ts
- apps/api/package.json
- package-lock.json
- apps/api/test/unit/operator-settings/mail/**
- apps/api/test/integration/operator-settings/test-email.spec.ts
- apps/api/test/unit/processes.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/test-email.cases.ts
- docs/08-pile-logicielle.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — API : e-mail d’essai

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0.7, §0.8, §1, §4, §5 (fait foi), §9 bis ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` R5, R6 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US6, FR-016, C-003 ;
- code : `apps/api/src/external-services/services.ts`, `production-enabled.ts` (en-tête : procédure d'essai),
  `apps/api/src/kms/production-guard.ts` (`assertNoFakeInProduction`), `apps/api/src/processes/bootstrap.ts`
  (`assertProcessIsSafe`), un faux existant (`apps/api/src/customer-auth/otp-providers.ts`) ;
- tests : `apps/api/test/unit/processes.spec.ts` (l. 205-245), `apps/api/test/unit/external-services/production-enabled.spec.ts` ;
- `docs/08-pile-logicielle.md` (inscription d'une dépendance), `docs/SERVICES-EXTERNES.md`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Servir `sendOperatorTestEmail` : un e-mail d'essai part du compte d'envoi du prestataire vers la personne connectée,
par `nodemailer`, derrière une garde anti-SSRF, TLS exigé, avec un résultat sans détail du serveur. Le faux est
refusé en production ; le vrai aussi tant que `mail.smtp` n'a pas d'essai consigné.

## Subtask T020 — Dépendance

- `npm install --save-exact nodemailer -w @cashless/api` et `--save-dev --save-exact @types/nodemailer`.
- Contrôles de `research.md` R5, résultats **dans la note du lot** (commandes et sorties résumées) : `npm ls
  nodemailer` (aucune dépendance transitive), `npm audit --omit=dev` (aucun avis haut ou critique), `npm view
  nodemailer@<version> dist.attestations` (provenance), absence de scripts `install`/`postinstall`
  (`npm view nodemailer@<version> scripts`), licence. Ligne ajoutée dans `docs/08-pile-logicielle.md` (dépendances
  de l'API, « ADR-323, 14f »).
- Si un contrôle échoue : s'arrêter et le signaler (règle 1), ne pas contourner.

## Subtask T021 — Port et adaptateurs

- `mail-sender.port.ts`, `smtp-mail-sender.ts`, `fake-mail-sender.ts` (§5). Adaptateur réel : options exactes de §5,
  correspondance des erreurs, `close()` en `finally`, mot de passe (`Buffer`) mis à zéro après usage, aucun
  `console`/journal du message d'erreur. Faux : enregistre les envois (sans mot de passe), résultat programmable.
- `mail.module.ts` : fournit `MAIL_SENDER` = réel si `config.mailSmtpReal`, sinon faux ; importé par
  `operator-settings.module.ts` (retouche hors carte, §9 bis).

## Subtask T022 — Garde anti-SSRF

- `smtp-host-guard.ts` : `resolveAllowedSmtpAddress(host)` de §5 ; plages refusées dans une constante ; analyse des
  adresses par `node:net` (`BlockList` ou comparaison par préfixe), IPv4 et IPv6, IPv4 mappée en IPv6. Le service se
  connecte à l'IP rendue (SNI = nom).
- Tests unitaires : une ligne par plage (`127.0.0.1`, `10.1.2.3`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254`,
  `100.64.0.1`, `0.0.0.0`, `224.0.0.1`, `::1`, `fc00::1`, `fe80::1`, `::ffff:127.0.0.1`), nom résolvant vers une
  adresse privée parmi des publiques → refus, adresse publique → admise (résolveur simulé).

## Subtask T023 — Service, contrôleur, limite

- `test-email.controller.ts` : `POST operators/:operator_id/email-settings/test`, `OPERATOR_ADMIN`,
  réauthentification récente et idempotence comme le `PUT` de WP04.
- `test-email.service.ts` : ordre de §5 (réglages, mot de passe, destinataire, limite, garde, envoi) ; ouvre le mot de
  passe par `openSmtpPassword` (WP04) ; enregistre `last_test_*` ; audit `OPERATOR_TEST_EMAIL_SENT`. Limite 5 / 10 min
  / prestataire en mémoire du processus (noter la limite : multi-instances → OP par WP13). Réponse
  `OperatorTestEmailResult` (`recipient_masked`). Un échec d'envoi est un `200` avec `ok: false`.

## Subtask T024 — Service externe et refus en production

- `services.ts` : `'mail.smtp'` dans `EXTERNAL_SERVICES`. `bootstrap.ts` : le fournisseur `MAIL_SENDER` du processus
  public passe par `assertNoFakeInProduction`. `PRODUCTION_ENABLED_SERVICES` **reste vide** (pas d'essai réel).
- `processes.spec.ts` : faux en production → `FakeInProductionError` ; réel en production → refus « mail.smtp n'a pas
  été essayé ».

## Subtask T025 — Tests et matrice

- Intégration avec le faux : succès → `ok: true`, destinataire = e-mail de la personne, `last_test` enregistré ;
  échec programmé `AUTH_FAILED` → `200`, `ok: false`, aucun texte serveur ; sans mot de passe → `409
  SMTP_PASSWORD_MISSING` ; sans réglage → `409 EMAIL_SETTINGS_NOT_SET` ; hôte `127.0.0.1` → `422
  SMTP_HOST_NOT_ALLOWED` sans envoi ; 6e essai en 10 min → `429` ; sans réauthentification → `REAUTH_REQUIRED` ;
  le mot de passe n'apparaît ni dans les réponses, ni dans l'audit, ni dans les journaux capturés, ni dans les envois
  enregistrés par le faux.
- Unitaires de l'adaptateur réel (transport `nodemailer` simulé) : options passées (`requireTLS`, `servername`,
  délais, `logger: false`), correspondance des erreurs, `close()` appelé, tampon mis à zéro.
- `test-email.cases.ts` (isolement, une ligne au registre). Matrice `x-roles` : **entièrement verte**.

## Points de sécurité

- A1 à A6 de `research.md` R6 tous couverts par un test. Fichiers à faire relire par une personne :
  `smtp-host-guard.ts`, `smtp-mail-sender.ts`, `test-email.service.ts`.

## Definition of Done

- Tests du lot, `processes.spec.ts`, `production-enabled.spec.ts`, `x-roles-matrix.spec.ts`,
  `operator-console-isolation.spec.ts` verts (en série) ; `typecheck` à 0 ; note : contrôles DIRECTIVE_051.

## Ce que le relecteur doit casser

- Une connexion vers une adresse privée (littérale, par nom, mappée) ; une reconnexion par le nom après contrôle.
- Un envoi sans TLS ; un destinataire choisi par la requête ; plus de 5 essais acceptés.
- Le texte d'erreur du serveur rendu ou journalisé ; le mot de passe dans un journal ou chez le faux.
- `mail.smtp` ajouté à `PRODUCTION_ENABLED_SERVICES` ; un faux accepté en production ; version `^` dans `package.json`.
