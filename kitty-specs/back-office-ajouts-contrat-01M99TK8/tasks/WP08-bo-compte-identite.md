---
work_package_id: WP08
title: 'Back-office : Mon compte (COM-07) et Identité et SMS (PLT-09)'
dependencies: [WP01]
requirement_refs:
- FR-009
- FR-010
- NFR-002
- NFR-004
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: ca6660e6e9a183757b3a00a70f86833574e72323
created_at: '2026-12-08T10:37:55.664483+00:00'
subtasks: [T033, T034, T035]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/account/
create_intent:
- apps/back-office/src/features/account/account-screen.tsx
- apps/back-office/src/features/account/messages.fr.json
- apps/back-office/src/features/account/messages.en.json
- apps/back-office/src/features/account/messages.ts
- apps/back-office/src/features/platform-identity/identity-screen.tsx
- apps/back-office/src/features/platform-identity/messages.fr.json
- apps/back-office/src/features/platform-identity/messages.en.json
- apps/back-office/src/features/platform-identity/messages.ts
- apps/back-office/src/app/[locale]/(staff)/account/page.tsx
- apps/back-office/src/app/[locale]/(staff)/platform/identity/page.tsx
- apps/back-office/test/ui/account/account.test.tsx
- apps/back-office/test/ui/platform-identity/identity.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/account/**
- apps/back-office/src/features/platform-identity/**
- apps/back-office/src/app/[locale]/(staff)/account/**
- apps/back-office/src/app/[locale]/(staff)/platform/identity/**
- apps/back-office/test/ui/account/**
- apps/back-office/test/ui/platform-identity/**
role: implementer
tags: []
---

# Work Package Prompt: WP08 — Back-office : Mon compte (COM-07) et Identité et SMS (PLT-09)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`PlatformIdentitySettings`) et §4, ce prompt, puis seulement :

- `spec.md` US4, FR-009, FR-010 ; `research.md` R5, R6 ;
- `src/lib/staff/staff-context.tsx` (profil, rôles, `can`), `src/lib/nav/profile.ts` (espaces, périmètres),
  `src/features/staff/role-scope.ts` (libellés de périmètre) ;
- `src/server/config.ts` (`oidcIssuer`, lu côté serveur seulement) ;
- un écran voisin de la plateforme (`src/app/[locale]/(staff)/platform/`) et son test.

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Une page Mon compte pour toute personne connectée, et la lecture des réglages d'identité pour la plateforme, sans
aucun secret affiché ni demandé.

## Subtask T033 — Mon compte (`/[locale]/account`)

- Données : profil déjà chargé par la coque (`useStaff().profile`, issu de `getStaffProfile`) — aucune lecture
  nouvelle. Nom affiché, prestataire (ou « Plateforme »), rôles et périmètres (libellés de `role-scope.ts` ; nom du
  périmètre seulement si déjà connu, sinon identifiant court).
- Liens vers la console de compte du serveur d'identité : `<issuer>/account` (mot de passe :
  `#/security/signingin`, double authentification : même page, sessions : `#/security/device-activity` — vérifie
  les ancres de la version de Keycloak du dépôt dans `exports/keycloak` ou la doc du thème ; sinon un seul lien
  `<issuer>/account`). L'émetteur vient de `src/server/config.ts` : la page `page.tsx` est un **composant serveur**
  qui lit `config.oidcIssuer` et passe l'URL au composant client ; aucune variable d'environnement exposée au
  navigateur. Liens `rel="noopener noreferrer"`, même onglet ou nouvel onglet : nouvel onglet.

## Subtask T034 — Identité et SMS PLT-09 (`/[locale]/platform/identity`)

- `useQuery` + `bffGet('getPlatformIdentitySettings')` si `can('getPlatformIdentitySettings')`, sinon page « accès
  réservé à la plateforme » sans appel.
- Affichage en liste de définitions : émetteur, essais avant blocage du PIN, durée maximale et usage unique des jetons
  d'approbation, signataire des jetons d'appareil (fournisseur, identifiant de clé), fournisseurs SMS dans l'ordre
  (badge « faux » si `fake` — signal fort, ton `warn`), et une ligne « Compte SMS par prestataire : n'existe pas »
  quand `per_operator_sms_account` est faux.
- Lecture seule : aucun champ éditable, aucun bouton.

## Subtask T035 — Textes et tests

- `messages.{fr,en}.json` complets pour les deux dossiers.
- `test/ui/account/account.test.tsx` : nom, rôles et périmètres de profils de démonstration (plateforme,
  prestataire, superviseur) ; liens construits depuis l'émetteur donné en prop ; aucun appel au relais.
- `test/ui/platform-identity/identity.test.tsx` : rendu des champs ; badge « faux » ; ligne du compte SMS absent ;
  autre rôle → aucun appel, message d'accès réservé.
- Commande : `cd apps/back-office && npx jest test/ui/account test/ui/platform-identity test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- Tests verts ; typecheck du back-office à 0 ; eslint du lot à 0 ; aucun `style=`.

## Risques et consignes au relecteur

- Aucune configuration serveur autre que l'émetteur n'atteint le navigateur.
- Rien n'invite à saisir un mot de passe dans le back-office.
