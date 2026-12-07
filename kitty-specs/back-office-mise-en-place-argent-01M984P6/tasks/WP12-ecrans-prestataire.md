---
work_package_id: WP12
title: Écrans nouveaux du prestataire
dependencies: [WP06]
requirement_refs:
- FR-014
- FR-015
- FR-016
- FR-017
- NFR-001
- NFR-002
- NFR-006
- SC-004
- SC-005
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: d430508e92b0c41e2e337eea8f60798ee9b5e9fd
created_at: '2026-12-07T13:43:05.915038+00:00'
subtasks: [T056, T057, T058, T059, T060]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/operator-preferences/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/dashboard/page.tsx
- apps/back-office/src/app/[locale]/(staff)/preferences/page.tsx
- apps/back-office/src/app/[locale]/(staff)/app-ledger/page.tsx
- apps/back-office/src/features/operator-dashboard/dashboard-screen.tsx
- apps/back-office/src/features/operator-preferences/email-settings-form.tsx
- apps/back-office/src/features/app-ledger/app-ledger-screen.tsx
- apps/back-office/test/ui/operator-dashboard/dashboard.test.tsx
- apps/back-office/test/ui/operator-preferences/email-settings.test.tsx
- apps/back-office/test/ui/app-ledger/app-ledger.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/operator-dashboard/**
- apps/back-office/src/features/operator-preferences/**
- apps/back-office/src/features/app-ledger/**
- apps/back-office/src/app/[locale]/(staff)/dashboard/**
- apps/back-office/src/app/[locale]/(staff)/preferences/**
- apps/back-office/src/app/[locale]/(staff)/app-ledger/**
- apps/back-office/test/ui/operator-dashboard/**
- apps/back-office/test/ui/operator-preferences/**
- apps/back-office/test/ui/app-ledger/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP12 — Écrans nouveaux du prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US5, US6, US7, FR-014 à FR-017, NFR-002, SC-004, SC-005 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/data-model.md` §2, §3 ;
  `kitty-specs/back-office-mise-en-place-argent-01M984P6/contracts/api-additions.md` ; schémas générés `OperatorDashboard`, `OperatorAppLedger`, `OperatorEmailSettings`,
  `OperatorEmailSettingsUpdate`, `OperatorTestEmailResult` (`@cashless/contracts`) ;
- code : `apps/back-office/src/features/platform/cash-position.tsx` (chiffres clés), `apps/back-office/src/features/kyc/kyc-form.tsx`
  (formulaire multi-champs avec `useWrite`) ;
- PNG et HTML : `OPE-01`, `OPE-11`, `OPE-12` (`docs/maquettes-backoffice-v2/png/` et `html/`).

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Trois écrans nouveaux du prestataire sur les opérations ajoutées par WP01 (servies par WP03 à WP05 ; ici, relais
simulé) : tableau de bord (OPE-01), onglet E-mails des préférences (OPE-11), grand livre de l'app partiel (OPE-12).

## Subtask T056 — OPE-01 Tableau de bord

- Route `dashboard` (`RequireOperation op="getOperatorDashboard"`) : `KeyFigures` (événements en cours et
  organisateurs ; achats d'UV du jour par devise, dont app ; terminaux en ligne / hors ligne ; versements à valider /
  à payer) ; alertes (`APP_TOPUP_TO_REFUND` → lien vers `app-ledger` ; `EVENT_ENDED_STILL_LIVE` → lien vers la fiche
  de l'événement) ; tableau des événements en cours (`ObjectLabel`). Date « au … » = `generated_at`. Vide → message.

## Subtask T057 — OPE-11 Compte d'envoi

- Route `preferences`, un seul onglet « E-mails » (les autres onglets de la maquette ne sont pas créés : C-007) ;
  formulaire `email-settings-form.tsx` : adresse, nom affiché, serveur, port (liste du contrat), identifiant, mot de
  passe (§0.5 : `type="password"`, `autoComplete="new-password"`, vide à l'ouverture, envoyé seulement s'il est
  rempli, vidé après la réponse). « Enregistré le … » depuis `password_set_at`. `404 EMAIL_SETTINGS_NOT_SET` →
  formulaire vide + « aucun compte d'envoi réglé ». `setOperatorEmailSettings` par `useWrite` ; `422` sous le champ.

## Subtask T058 — OPE-11 Essai

- Bouton « Envoyer un e-mail d'essai » (`sendOperatorTestEmail`) : `ok: true` → « e-mail envoyé à
  `recipient_masked` » ; `ok: false` → message par `failure_code` (5 textes), jamais d'autre détail ; `409`
  (mot de passe, réglage, destinataire), `422 SMTP_HOST_NOT_ALLOWED`, `429` → messages dédiés. Dernier essai affiché
  depuis `last_test`.

## Subtask T059 — OPE-12 Grand livre de l'app

- Route `app-ledger` : mode de l'app, chiffres clés (par moyen, à rembourser : total et nombre), tableau par
  événement, liste « à rembourser à la main » (`phone_masked` tel quel). **Aucun bouton d'action** ; bandeau « liaisons
  et remboursements notés : mission H ».

## Subtask T060 — Textes et tests

- Messages des trois fonctionnalités (fr, en). Tests : chiffres affichés tels que rendus (pas de somme locale) ;
  alertes et liens ; listes vides ; mot de passe : absent du formulaire à l'ouverture, non envoyé si vide, vidé après
  `200` et après `422`, jamais dans `localStorage`, `sessionStorage`, URL, cache ni `console.*` ; corps exact du `PUT`
  (via le relais `POST`) ; essai : chaque `failure_code`, `429` ; OPE-12 : aucun bouton ; rôle autre que
  `OPERATOR_ADMIN` → accès refusé.

## Definition of Done

- `npx jest test/ui/operator-dashboard test/ui/operator-preferences test/ui/app-ledger --selectProjects ui --runInBand`
  vert ; typecheck, eslint, prettier.

## Ce que le relecteur doit casser

- Un mot de passe prérempli, renvoyé vide ou conservé ; un texte d'erreur SMTP brut affiché.
- Une somme calculée dans le navigateur ; une action d'argent sur OPE-12 ; un onglet SMS ou Versements créé.
