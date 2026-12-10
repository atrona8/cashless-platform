---
work_package_id: WP07
title: "Processus d'envoi des e-mails et SMS (COM-08)"
dependencies: ["WP05", "WP06"]
requirement_refs:
- FR-008
- C-004
- C-005
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T033, T034, T035, T036]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/notifier/
create_intent:
- apps/api/src/main.notifier.ts
- apps/api/src/processes/notifier.module.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/notifier/**'
- 'apps/api/src/main.notifier.ts'
- 'apps/api/src/processes/notifier.module.ts'
- 'apps/api/src/processes/bootstrap.ts'
- 'apps/api/src/external-services/services.ts'
- 'apps/api/src/operator-settings/mail/mail-sender.port.ts'
- 'apps/api/src/operator-settings/mail/smtp-mail-sender.ts'
- 'apps/api/src/operator-settings/mail/fake-mail-sender.ts'
- 'apps/api/test/integration/notifier/**'
- 'apps/api/test/unit/notifier/**'
- 'apps/api/test/unit/production-guard.spec.ts'
- 'apps/api/test/unit/processes.spec.ts'
- 'apps/api/package.json'
role: implementer
tags: []
---
# Work Package Prompt: WP07 — Processus d'envoi des e-mails et SMS (COM-08)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/research.md` R3 et R4, interfaces § 4 et § 5, `<M>/plan.md` écart « anneau copié »
- modèles : `apps/api/src/main.psp-poller.ts`, `processes/psp-poller.module.ts`, `processes/bootstrap.ts` (`assertProcessIsSafe`), `operator-settings/mail/smtp-mail-sender.ts`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP07 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP05, WP06.

## Objective

Processus d'envoi des e-mails et SMS (COM-08) : voir les sous-tâches ; exigences FR-008, C-004, C-005.

## Subtasks

### T033 — `sendMessage`

`MailSender.sendMessage({…TestMailInput, subject, text})` : même transport TLS, mêmes délais, garde anti-SSRF
`resolveAllowedSmtpAddress`, mot de passe ouvert puis effacé ; CR/LF retirés du sujet ; faux : enregistre sans mot de
passe. Le mail d'essai inchangé.

### T034 — Processus et travailleur

`main.notifier.ts`, `notifier.module.ts`, connexion en `cashless_notifier` (aucun `TenantTx` ni `PlatformTx`) ;
travailleur `notification-dispatch` : `ops_claim_deliveries`, ouverture des secrets scellés (coffre SMTP, coffre SMS),
envoi, `ops_finish_delivery` ; canaux indépendants ; textes fr et en (langue de la personne, sinon fr) : nom de
l'événement, étape attendue, lien vers l'écran de clôture ; jamais de donnée de festivalier ; SMS ≤ 160 caractères.
Script `npm run start:notifier` (ou équivalent des autres processus).

### T035 — Gardes de production

`assertProcessIsSafe` : libellés « l’envoi des SMS du prestataire » (port `SMS_SENDER` faux) et « l’horloge des
rappels » (port `REMINDER_CLOCK` faux) ; service `sms.operator` hors `PRODUCTION_ENABLED_SERVICES`. Démarrage refusé
en production avec chaque faux (un cas par libellé).

### T036 — Tests

Un canal en échec n'empêche pas l'autre ; compte inactif : `SKIPPED` ; reprise après bail expiré ; 5 tentatives au
plus ; architecture : `notifier` n'importe ni `kms/` ni `PlatformTx` ; aucun texte de fournisseur journalisé.

## Owned files

- `apps/api/src/notifier/**`
- `apps/api/src/main.notifier.ts`
- `apps/api/src/processes/notifier.module.ts`
- `apps/api/src/processes/bootstrap.ts`
- `apps/api/src/external-services/services.ts`
- `apps/api/src/operator-settings/mail/mail-sender.port.ts`
- `apps/api/src/operator-settings/mail/smtp-mail-sender.ts`
- `apps/api/src/operator-settings/mail/fake-mail-sender.ts`
- `apps/api/test/integration/notifier/**`
- `apps/api/test/unit/notifier/**`
- `apps/api/test/unit/production-guard.spec.ts`
- `apps/api/test/unit/processes.spec.ts`
- `apps/api/package.json`

## Definition of Done

- Le processus démarre hors production avec les faux et refuse de démarrer en production avec un faux
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
