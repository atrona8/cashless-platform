---
work_package_id: WP05
title: Coffre de la photo du profil
dependencies: []
requirement_refs:
- FR-006
- NFR-001
- NFR-002
- C-005
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-profil-utilisateur-01M9MNK0
base_commit: 8230555cb8801e031ac32535ae963e674ab63c5a
created_at: '2026-12-12T09:22:54.309530+00:00'
subtasks: [T021, T022, T023, T024]
phase: Phase 3 - Contrat et coffre
agent: claude
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/profile/vault/
create_intent: [apps/api/src/profile/vault/profile-photo-format.ts, apps/api/src/profile/vault/profile-photo-vault.ts, apps/api/test/unit/profile/vault/profile-photo-format.spec.ts, apps/api/test/unit/profile/vault/profile-photo-vault.spec.ts, apps/api/test/unit/profile/vault/profile-config.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/profile/vault/**, apps/api/src/config/config.ts, apps/api/test/unit/profile/vault/**]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP05 : Coffre de la photo du profil

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §3.1 ; `<M>/research.md` R-01, R-02 ; ADR-354 si WP01 l'a déjà écrit ;
- modèle de chiffrement : `apps/api/src/common/iban-vault.ts` (erreur nommée à message fixe, AAD, `seal`/`open`,
  module global) et `apps/api/src/operator-settings/smtp-vault.ts` ; leurs tests unitaires ;
- configuration : `apps/api/src/config/config.ts` (champs `ibanKeyring`/`smtpKeyring` vers l. 158-168, `STRICT_BASE64`
  et `ibanKeyring()` vers l. 842-888, `smtpKeyring()` vers l. 891-930 « dupliqué, non factorisé », propagation dans
  `loadConfig`) ; `apps/api/test/support/tls.ts` (`DEVICE_PRODUCTION`).
- Si la mission C a déjà livré `apps/api/src/receipts/receipt-vault.ts` dans la lane, lis-le pour l'alignement, mais
  **ne le réutilise pas et ne le modifie pas** (plan, IC-02 : rapprochement après les deux fusions).

## Objective

Un module autonome qui contrôle une photo (format, taille), la chiffre et la déchiffre pour un propriétaire donné, et
une configuration qui refuse de démarrer en production sans anneau `PROFILE_KEYRING`. Aucune route ici (WP06, WP08).

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Aucune dépendance.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Retouches hors carte admises (une ligne chacune, dans la note) : `apps/api/src/app.module.ts` (importer
  `ProfileVaultModule`), `apps/api/test/support/tls.ts` (`PROFILE_KEYRING`, `PROFILE_ACTIVE_KID` dans
  `DEVICE_PRODUCTION`, sinon tous les tests de production rougissent).
- Le coffre sert des **octets**, pas une chaîne : n'utilise pas le format `enc:v1:` d'`IbanVault`.
- Aucune dépendance nouvelle (`node:crypto` seulement).

## Subtask T021 : `profile-photo-format.ts`

- `checkProfilePhoto(base64)` (§3.1) : base64 strict (ré-encodage identique, comme `STRICT_BASE64`), borne
  **2 097 152 octets décodés** vérifiée sur la longueur base64 **avant** décodage, octets magiques JPEG `FF D8 FF` et
  PNG `89 50 4E 47 0D 0A 1A 0A` ; les octets font foi sur tout `media_type` annoncé (l'appelant compare).
- Erreur nommée `ProfilePhotoRejectedError` (message fixe, sans octet ni longueur exacte).
- Tests : JPEG et PNG minimaux générés dans le test ; 2 097 152 accepté, 2 097 153 refusé ; base64 invalide ; vide ;
  GIF, WebP, PDF, SVG, HTML déguisé refusés.

## Subtask T022 : `profile-photo-vault.ts`

- `ProfilePhotoVault.seal(clear, owner)`, `open(ciphertext, kid, owner)` ; AES-256-GCM, IV aléatoire de 12 octets,
  `iv ‖ chiffré ‖ tag(16)` ; AAD `CASHLESS/PROFILE-PHOTO/v1|<operatorId ?? 'platform'>|<type>|<id>`.
- Erreurs nommées à message fixe (`PROFILE_VAULT_CONFIG`, `_UNKNOWN_KID`, `_OPEN_FAILED`), `toString`/`toJSON`
  neutres.
- Tests : aller-retour ; deux `seal` du même clair diffèrent ; un octet changé (IV, chiffré, tag), un autre `kid`, un
  autre propriétaire (type, id, prestataire, plateforme au lieu d'un prestataire) → échec ; rotation à deux clés.

## Subtask T023 : `PROFILE_KEYRING`

- Champs `profileKeyring`, `profileActiveKid` ; fonction `profileKeyring(env, production)` **dupliquée** de
  `smtpKeyring()` (ne factorise pas : les messages des autres sont figés par des tests) ; clé de test distincte
  `TEST_PROFILE_KEY` (32 octets) ; propagation dans `loadConfig`.
- Production : anneau et `kid` actif obligatoires, clé de test refusée, `PROFILE_ACTIVE_KID` dans l'anneau ; messages
  « PROFILE_KEYRING manquant : … » sans reproduire de clé.

## Subtask T024 : module et tests de configuration

- `ProfileVaultModule` global, fourni au processus public seulement (comme `IbanVaultModule`) ; le processus
  `maintenance` ne l'importe pas (la purge n'ouvre aucune photo).
- `profile-config.spec.ts` : **production sans `PROFILE_KEYRING` → `loadConfig` lève** ; avec la clé de test → lève ;
  sans `PROFILE_ACTIVE_KID` → lève ; `kid` actif absent de l'anneau → lève ; hors production sans variable → clé de
  test. C'est la preuve de C-005 (règle 2).
- Mutations : retire le refus de production, constate l'échec, rétablis ; idem l'AAD du propriétaire.

## Definition of Done

- Tests unitaires du lot verts ; tests unitaires existants de `config` verts sans changement d'attente
  (`npx jest test/unit/config --runInBand`) ; typecheck API à 0.
- Commit, `mark-status T021 … T024`, `align-lane`, `move-task --to for_review`. **À faire relire par une personne** :
  `profile-photo-vault.ts`, la partie `PROFILE_KEYRING` de `config.ts`.

## Reviewer Guidance

- Une photo s'ouvre-t-elle pour un autre propriétaire ? Un message d'erreur cite-t-il une clé, un octet, une taille ?
  La production démarre-t-elle sans anneau ou avec la clé de test ?
