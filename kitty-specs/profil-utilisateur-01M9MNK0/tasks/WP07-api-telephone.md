---
work_package_id: WP07
title: "Téléphone vérifié par code"
dependencies: [WP03, WP04]
requirement_refs:
- FR-005
- NFR-004
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
subtasks: [T031, T032, T033, T034]
phase: Phase 4 - Serveur
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
owned_files: [apps/api/src/profile/phone/**, apps/api/src/customer-auth/customer-auth.service.ts, apps/api/test/integration/profile/phone/**]
authoritative_surface: apps/api/src/profile/phone/
create_intent: [apps/api/src/profile/phone/profile-phone.module.ts, apps/api/src/profile/phone/customer-phone.controller.ts, apps/api/src/profile/phone/staff-phone.controller.ts, apps/api/src/profile/phone/staff-phone-verification.service.ts, apps/api/test/integration/profile/phone/customer-phone-change.spec.ts, apps/api/test/integration/profile/phone/staff-phone-verification.spec.ts]
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---
# Work Package Prompt: WP07 : Téléphone vérifié par code

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E2, E6), §1.1 (`otp_challenge`), §1.3 (`staff_phone_challenge_*`), §3.3 ; `<M>/spec.md`
  récit 3 ;
- `apps/api/src/customer-auth/customer-auth.service.ts` : constantes l. 27-31, `ChallengePurpose` l. ~57, `requestOtp`
  l. ~105, `createChallenge` l. ~134-184 (verrou du numéro, `waitBeforeRequest`, remplacement du code vivant, envoi
  après insertion), `verifyChallengeOnly` et `consumeChallenge` l. ~266-320, `codeHash`, `checkCode` ;
  `customer-auth.controller.ts` (ce qui est rendu au client : le code n'est jamais renvoyé en production) ;
- `otp-sender.ts`, `otp-chain.ts` (`OTP_SENDER`, canaux) ; `apps/api/src/customer-app/me.controller.ts`
  (`@CustomerAuth()`) ;
- les tests existants `apps/api/test/integration/customer-auth/**` (fournisseur de code de test, lecture du code).

## Objective

Le festivalier change son numéro par un code envoyé **au nouveau numéro** ; le membre du personnel (personne de la
plateforme comprise) fait vérifier le sien de même. Le numéro ne change qu'après confirmation ; un numéro pris est
refusé sans révéler le titulaire.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Dépend de WP03, WP04 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Retouche hors carte admise : `apps/api/src/app.module.ts` (importer `ProfilePhoneModule`). WP07 ne dépend pas de
  WP06 : écris tes fixtures dans `apps/api/test/integration/profile/phone/` (n'importe pas `profile-fixtures.ts`).
- **Constantes existantes réutilisées** (E2) : 300 s, 3 demandes par 15 min et par numéro, 5 essais, blocage 30 min.
  Ne change aucune constante ni aucun comportement de la connexion (`LOGIN`) : les tests `customer-auth` existants
  restent verts **sans changement d'attente**.
- Si la mission C a changé `customer-auth.service.ts` dans la lane : rebase mentalement, ne retire rien.

## Subtask T031 : usage `PHONE_CHANGE`

- `ChallengePurpose = 'LOGIN' | 'PHONE_CHANGE'` ; `createChallenge` accepte `subjectId` (requis pour
  `PHONE_CHANGE`, interdit pour `LOGIN`) et l'insère dans `subject_id`. Méthode publique
  `requestPhoneChange({ operatorId, customerId, phone, channel })` : `perAddressLimit: false`, limite du numéro
  inchangée ; **avant** l'envoi, si le numéro est déjà celui d'un autre compte du prestataire → `PHONE_UNAVAILABLE`
  (409, neutre) ; numéro identique au sien → `422 VALIDATION_FAILED`.
- `consumeChallenge` vérifie aussi `subject_id` pour `PHONE_CHANGE` (un code d'un autre compte est refusé).

## Subtask T032 : `/me/phone-change` et `/confirm`

- POST `/me/phone-change` (`@CustomerAuth()`, idempotent) → `{ challenge_id, expires_in }` (`challenge_id` au format
  `otp_<uuid>` existant) ; le code n'est **jamais** dans la réponse en production (même règle que la connexion).
- POST `/confirm` : `verifyChallengeOnly` (transaction propre : l'essai faux survit) puis, dans la transaction de
  l'appelant, `consumeChallenge` + `UPDATE customer_identity SET phone, verified_at` ; violation d'unicité →
  `PHONE_UNAVAILABLE`. Réponse : le profil à jour (forme de `getMyProfile`) ou `204` selon le contrat.

## Subtask T033 : `/staff/me/phone-verification` et `/confirm`

- `StaffPhoneVerificationService` : code par `randomInt`, empreinte HMAC comme `codeHash` (même secret, préfixe de
  domaine distinct `staff-phone:` pour qu'une empreinte de connexion ne vaille jamais ici), envoi par `OTP_SENDER`
  **après** `staff_phone_challenge_create` ; NULL → `429 OTP_RATE_LIMITED` (`Retry-After` = 900) ; CL084 →
  `PHONE_UNAVAILABLE`.
- Confirmation : `staff_phone_challenge_check` dans une transaction propre ; `'INVALID'` → `422 OTP_INVALID` ;
  `'BLOCKED'` → `429` ; `'OK'` → profil du personnel à jour.

## Subtask T034 : tests d'intégration

- Festivalier : bon code → numéro changé, connexion par le nouveau numéro possible ; code faux → ancien numéro ; code
  de connexion (`LOGIN`) présenté ici → refusé ; code d'un autre compte → refusé ; 4e demande en 15 min → 429 ;
  numéro d'un autre compte → 409 au message neutre (comparer le corps à celui d'un 409 sur un numéro inexistant :
  impossible, donc vérifier qu'il ne contient ni le numéro ni un identifiant) ; rejeu de la confirmation → refusé.
- Personnel : mêmes cas, plus personne de la plateforme ; personne d'un autre prestataire avec le même numéro →
  accepté (unicité par prestataire, E6).
- Aucune régression : `npx jest test/integration/customer-auth --runInBand`.
- Mutations : retire la vérification de `subject_id` ; retire le préfixe de domaine de l'empreinte du personnel.

## Definition of Done

- Tests du lot et de `customer-auth` verts ; typecheck à 0. Commit, `mark-status T031 … T034`, `align-lane`,
  `move-task --to for_review`. **À faire relire par une personne** : `customer-auth.service.ts` (diff).

## Reviewer Guidance

- Un numéro changé sans code, avec un code d'un autre usage, d'un autre compte ou expiré ? Un 409 qui révèle un
  titulaire ? Une constante de la connexion modifiée ?
