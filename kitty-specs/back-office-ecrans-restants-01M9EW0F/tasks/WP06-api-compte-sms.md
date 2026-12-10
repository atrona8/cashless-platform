---
work_package_id: WP06
title: "Compte SMS par prestataire (PLT-09), API"
dependencies: ["WP01", "WP02"]
requirement_refs:
- FR-012
- C-005
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T029, T030, T031, T032]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/operator-settings/sms/
create_intent:
- apps/api/src/operator-settings/sms/sms-sender.port.ts
- apps/api/src/operator-settings/sms/sms-vault.ts
- apps/api/src/operator-settings/sms/sms.module.ts
- apps/api/test/integration/end-to-end/x-roles-cases/sms-account-14m.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/operator-settings/sms/**'
- 'apps/api/test/integration/operator-settings/sms/**'
- 'apps/api/test/unit/operator-settings/sms/**'
- 'apps/api/test/integration/end-to-end/x-roles-cases/sms-account-14m.cases.ts'
role: implementer
tags: []
---
# Work Package Prompt: WP06 — Compte SMS par prestataire (PLT-09), API

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/research.md` R4, `<M>/contracts/contract-additions.md` lignes 10 à 13, interfaces § 5
- modèles : `apps/api/src/operator-settings/smtp-vault.ts` (ne pas changer son AAD), `email-settings.*`, `mail/test-email.*` (limite, `nonFinal`), `apps/api/src/organization/platform/operators.controller.ts` (`PlatformTx`, `@Roles([...], PLATFORM)`)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP06 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01, WP02.

## Objective

Compte SMS par prestataire (PLT-09), API : voir les sous-tâches ; exigences FR-012, C-005.

## Subtasks

### T029 — Coffre et port

`sms-vault.ts` : même noyau que le coffre SMTP, AAD `CASHLESS/SMS/v1|<operator_id>` ; aucun import de `kms/`.
`SmsSender` (§ 5) et `FakeSmsSender` (enregistre sans secret). Fournisseurs en liste fermée avec URL fixe : pas d'URL
saisie (pas de surface SSRF).

### T030 — Lecture et réglage

`getOperatorSmsAccount` (jamais le secret ni l'enveloppe : SELECT explicite) ; `setOperatorSmsAccount`
(réauthentification, idempotence `plt:`, secret absent = conservé, tout changement désactive et incrémente
`config_version`, audit sans valeur).

### T031 — Activation et essai

`setOperatorSmsAccountState` (activer exige un essai réussi sur la version courante, sinon 409
`SMS_ACCOUNT_NOT_TESTED` ; secret absent : 409 `SMS_SECRET_MISSING`) ; `testOperatorSmsAccount` (destinataire
**toujours** le téléphone de l'appelant, 409 `RECIPIENT_MISSING` sinon ; limite 5 / 10 min / prestataire **en base** ;
échec du fournisseur : 200 `ok:false` avec code seul ; numéro masqué en réponse).

### T032 — Tests et cas

Secret jamais retrouvé (réponse, audit, journaux, idempotence rejouée) ; enveloppe SMTP refusée par le coffre SMS et
inversement ; autres rôles 403 ; sans réauthentification 401 sans effet ; 6e essai 429 ; cas `x-roles`.

## Owned files

- `apps/api/src/operator-settings/sms/**`
- `apps/api/test/integration/operator-settings/sms/**`
- `apps/api/test/unit/operator-settings/sms/**`
- `apps/api/test/integration/end-to-end/x-roles-cases/sms-account-14m.cases.ts`

## Definition of Done

- Compte SMS réglable et testable par la plateforme seule ; secret jamais relu en clair
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
