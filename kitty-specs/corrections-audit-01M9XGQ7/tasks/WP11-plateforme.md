---
work_package_id: WP11
title: 'Plateforme : règles de redevance et modèles de téléphone'
dependencies: [WP01, WP06]
requirement_refs:
- FR-014
- FR-017
- NFR-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: f610abcfb61b544358d118cb14f542dab13bb349
created_at: '2026-12-16T10:17:18.064039+00:00'
subtasks: [T048, T049, T050, T051]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/platform-fee-rules/
create_intent: [apps/back-office/src/features/platform-fee-rules/fee-rules-screen.tsx, 'apps/back-office/src/app/[locale]/(staff)/platform/fee-rules/page.tsx', apps/back-office/src/features/phone-models/phone-models-screen.tsx, apps/back-office/test/ui/platform-fee-rules/fee-rules.test.tsx, apps/back-office/test/ui/phone-models/phone-models.test.tsx, apps/back-office/src/features/platform-fee-rules/messages.fr.json, apps/back-office/src/features/platform-fee-rules/messages.en.json, apps/back-office/src/features/platform-fee-rules/messages.es.json, apps/back-office/src/features/platform-fee-rules/messages.it.json, apps/back-office/src/features/platform-fee-rules/messages.pt.json, apps/back-office/src/features/platform-fee-rules/messages.ts, apps/back-office/src/features/phone-models/messages.fr.json, apps/back-office/src/features/phone-models/messages.en.json, apps/back-office/src/features/phone-models/messages.es.json, apps/back-office/src/features/phone-models/messages.it.json, apps/back-office/src/features/phone-models/messages.pt.json, apps/back-office/src/features/phone-models/messages.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/platform-fee-rules/**, apps/back-office/src/features/royalty/**, apps/back-office/src/features/phone-models/**, apps/back-office/src/features/devices/phone-models-screen.tsx, 'apps/back-office/src/app/[locale]/(staff)/platform/fee-rules/**', 'apps/back-office/src/app/[locale]/(staff)/platform/royalty/**', 'apps/back-office/src/app/[locale]/(staff)/royalty/**', 'apps/back-office/src/app/[locale]/(staff)/phone-models/**', apps/back-office/test/ui/platform-fee-rules/**, apps/back-office/test/ui/royalty/**, apps/back-office/test/ui/phone-models/**]
role: implementer
tags: []
---
# Work Package Prompt: WP11 : Plateforme : règles de redevance et modèles de téléphone

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A10, §1 (`listPlatformFeeRules`, `createPlatformFeeRule`, `upsertPhoneModel`,
  `deletePhoneModel`, `getRoyaltyLine`), §3 ; `<M>/spec.md` FR-014, FR-017 ; décision « règles de redevance comme le
  contrat » (DM-01M9XHA3…) : `PLATFORM_ADMIN` seul, **aucune** règle à deux.
- Fiches WP01 : PLT-12, BO-05. Contrat : schémas `PlatformFeeRule*`, `replaceFeeRule` (remplacement d'une règle),
  `PhoneModel*`.
- Code : `src/features/fee-rules/` (formulaire de règle du prestataire : modèle, **ne pas le modifier**),
  `src/features/royalty/` (PLT-07), `src/features/devices/phone-models-screen.tsx` et ses textes dans
  `devices/messages.*.json` ; routes `platform/royalty`, `phone-models`.

## Objective

Le `PLATFORM_ADMIN` liste, crée et remplace les règles de redevance d'un prestataire (PLT-12) et ouvre une ligne de
redevance (FR-014) ; il ajoute, modifie et retire un modèle de téléphone (FR-017).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP01, WP06. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T048 — PLT-12

- `features/platform-fee-rules/fee-rules-screen.tsx` et route `platform/fee-rules` : choix du prestataire, liste
  (`listPlatformFeeRules`), création (`createPlatformFeeRule`) avec les champs du contrat (portée
  `PLATFORM_CONTRACT`, payeur, bénéficiaire, assiette, taux, montant fixe, minimum, maximum, validité) ; montants en
  FCFA (décision du porteur). `409` d'une règle en vigueur de même portée, payeur, bénéficiaire et assiette : proposer
  le **remplacement** par l'opération du contrat prévue pour cela (`replaceFeeRule`, si ses `x-roles` et sa portée
  l'admettent pour une règle de plateforme ; sinon, message qui l'explique, et le signaler dans la note).
- Réutilise les briques de `features/fee-rules/` par import (sans les modifier).

### T049 — PLT-07

- Dans `features/royalty/`, une ligne de redevance s'ouvre en détail (`getRoyaltyLine`). Le lien « Justificatif » du
  versement unique **n'apparaît pas** pour le `PLATFORM_ADMIN` tant qu'OP-N237 est ouvert (A10) : un test le prouve.

### T050 — BO-05

- Déplace l'écran dans `features/phone-models/` (avec ses textes dans `phone-models/messages.*.json`) ; ajoute
  « Ajouter », « Modifier » (`upsertPhoneModel`, fabricant et modèle dans le chemin) et « Retirer »
  (`deletePhoneModel`, confirmation). `devices/phone-models-screen.tsx` devient une réexportation ou est retiré si plus
  rien ne l'importe ; les clés devenues inutiles dans `devices/messages.*.json` restent (WP13 les possède).
- Fabricant et modèle : 1 à 100 caractères ; le relais refuse `/` et caractères de contrôle (WP06) : l'écran le dit
  avant l'envoi.

### T051 — Tests et textes

- `fee-rules.test.tsx` : liste, création, `409` → proposition de remplacement, `422`, bouton absent pour un autre rôle,
  états. `royalty` : détail d'une ligne ; justificatif absent pour la plateforme. `phone-models.test.tsx` : ajout,
  modification, retrait, refus d'un nom avec `/`. Textes en cinq langues.
- Note pour WP07 : PLT-12, route `platform/fee-rules`, profil PLT, thème Argent ; BO-05 inchangé de route.

## Points de sécurité du lot

- Aucun écart. Pas de règle à deux sur la redevance (hors périmètre) ; justificatif masqué pour la plateforme (A10).

## Ce que le relecteur doit tenter de casser

Une règle créée par un autre rôle que `PLATFORM_ADMIN` (bouton) ; une règle à deux ajoutée ; un `409` sans
proposition ; le justificatif visible pour la plateforme ; un nom de modèle avec `/` envoyé ; un fichier de
`features/fee-rules/` modifié ; un montant affiché autrement qu'en FCFA.

## Definition of Done

- T048 à T051 faits ; `npx jest test/ui/platform-fee-rules test/ui/royalty test/ui/phone-models test/ui/devices
  test/ui/i18n-* --runInBand` vert.
- Commit `feat(WP11): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
