---
work_package_id: WP11
<<<<<<< HEAD
title: "Notifications (COM-08) et compte SMS (PLT-09), écrans"
dependencies: ["WP01"]
=======
title: Notifications (COM-08) et compte SMS (PLT-09), écrans
dependencies: [WP01]
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
requirement_refs:
- FR-007
- FR-012
- NFR-003
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
<<<<<<< HEAD
=======
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: 859b5ad56aa65eccb6134fa4900b9d464ddf8b83
created_at: '2026-12-10T04:40:32.303754+00:00'
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
subtasks: [T047, T048, T049, T050]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/notifications/
create_intent:
- apps/back-office/test/ui/field-inventory/wp11-14m.json
execution_mode: code_change
model: sonnet
owned_files:
<<<<<<< HEAD
- 'apps/back-office/src/features/notifications/**'
- 'apps/back-office/src/features/sms-account/**'
- 'apps/back-office/src/app/[locale]/(staff)/notifications/**'
- 'apps/back-office/test/ui/notifications/**'
- 'apps/back-office/test/ui/sms-account/**'
- 'apps/back-office/test/ui/field-inventory/wp11-14m.json'
=======
- apps/back-office/src/features/notifications/**
- apps/back-office/src/features/sms-account/**
- apps/back-office/src/app/[locale]/(staff)/notifications/**
- apps/back-office/test/ui/notifications/**
- apps/back-office/test/ui/sms-account/**
- apps/back-office/test/ui/field-inventory/wp11-14m.json
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
role: implementer
tags: []
---
# Work Package Prompt: WP11 — Notifications (COM-08) et compte SMS (PLT-09), écrans

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- interfaces § 0, § 3, § 7 ; maquettes `html/COM-08.html`, `html/PLT-09.html`, `screens.json` (COM-08, PLT-09)
- modèles : coque du back-office (en-tête : emplacement de la cloche, une ligne hors lot admise), `features/platform-identity/` (page « Identité et SMS »), `features/operator-preferences/` (réglages d'e-mail : secret jamais réaffiché)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP11 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01.

## Objective

Notifications (COM-08) et compte SMS (PLT-09), écrans : voir les sous-tâches ; exigences FR-007, FR-012, NFR-003.

## Subtasks

### T047 — Cloche

Composant `NotificationBell` (nombre non lu, rafraîchi toutes les 60 s, lien vers la page) inséré dans l'en-tête de la
coque (une ligne hors lot, notée) ; personne de la plateforme : cloche vide sans erreur.

### T048 — Page COM-08

Listes « Non lues » et « Lues » (maquette), libellés « Rappel n sur 3 » et « Escalade », lien vers l'écran de clôture
de l'événement, « Marquer comme lu » ; vide expliqué.

### T049 — PLT-09

Dans « Identité et SMS » : choix d'un prestataire (liste), état du compte, formulaire (fournisseur par liste, expéditeur,
secret jamais réaffiché : « secret enregistré le … »), essai (vers son propre téléphone, numéro masqué), activer et
désactiver ; réauthentification ; refus expliqués (`SMS_ACCOUNT_NOT_TESTED`, `SMS_SECRET_MISSING`, 429).

### T050 — Tests, inventaire, langues

Tests UI ; `wp11-14m.json` ; cinq langues.

## Owned files

- `apps/back-office/src/features/notifications/**`
- `apps/back-office/src/features/sms-account/**`
- `apps/back-office/src/app/[locale]/(staff)/notifications/**`
- `apps/back-office/test/ui/notifications/**`
- `apps/back-office/test/ui/sms-account/**`
- `apps/back-office/test/ui/field-inventory/wp11-14m.json`

## Definition of Done

- Cloche et page servies ; compte SMS réglable ; aucun secret affiché
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
