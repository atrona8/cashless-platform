---
work_package_id: WP10
title: Fiches modifiables et administrateurs du commerçant
dependencies: [WP06]
requirement_refs:
- FR-012
- FR-020
- FR-002
- FR-003
- NFR-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: db113bc7fe2bec9144910bbc601e9ecc37d09b89
created_at: '2026-12-16T09:53:44.965181+00:00'
subtasks: [T042, T043, T044, T045, T046, T047]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/operators/
create_intent: [apps/back-office/src/features/operators/edit-operator-dialog.tsx, apps/back-office/src/features/organizers/edit-organizer-dialog.tsx, apps/back-office/src/features/merchants/edit-merchant-dialog.tsx, apps/back-office/src/features/events/participation-detail.tsx, apps/back-office/src/features/merchants/pos-detail.tsx, apps/back-office/test/ui/operators/edit-operator.test.tsx, apps/back-office/test/ui/organizers/edit-organizer.test.tsx, apps/back-office/test/ui/merchants/edit-merchant.test.tsx, apps/back-office/test/ui/events/participation-detail.test.tsx, apps/back-office/test/ui/merchants/pos-detail.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/operators/**, apps/back-office/src/features/organizers/**, apps/back-office/src/features/merchants/**, apps/back-office/src/features/events/**, apps/back-office/src/features/merchant-admins/**, apps/back-office/src/features/staff/**, 'apps/back-office/src/app/[locale]/(staff)/operators/**', 'apps/back-office/src/app/[locale]/(staff)/organizers/**', 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/merchants/**', 'apps/back-office/src/app/[locale]/(staff)/merchant/admins/**', apps/back-office/test/ui/operators/**, apps/back-office/test/ui/organizers/**, apps/back-office/test/ui/merchants/**, apps/back-office/test/ui/events/**, apps/back-office/test/ui/merchant-admins/**, apps/back-office/test/ui/staff/**]
role: implementer
tags: []
---
# Work Package Prompt: WP10 : Fiches modifiables et administrateurs du commerçant

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A1 (invitations déjà livrées), §1 (`update*`, `getParticipation`, `getPointOfSale`,
  `renamePointOfSale`), §3 ; `<M>/spec.md` FR-012, FR-020, FR-002, FR-003, récits 1 et 3, cas limites « Écriture
  concurrente », « Dernier administrateur ».
- Contrat : schémas d'écriture de `updateOperator`, `updateOrganizer`, `updateMerchant`, `updateParticipation` (`202`
  possible), `renamePointOfSale` ; `x-roles` de chacune.
- Code : `src/features/operators/operator-detail.tsx`, `organizers/organizer-detail.tsx`,
  `merchants/` (`merchants-screen.tsx`, `pos-screen.tsx`, `fields-dialog.tsx`), `events/` (participation),
  `merchant-admins/merchant-admins-screen.tsx`, `staff/entity-admins.tsx` (modèle livré par la PR #68 : invitation,
  renvoi, retrait, réactivation, `single-admin-warning`) ; route `events/[eventId]/merchants/[participationId]`.

## Objective

Les fiches se modifient là où on les lit, au rôle que prévoit le contrat (FR-012) ; participation et point de vente ont
leur détail (FR-020) ; le `MERCHANT_ADMIN` invite, renvoie et retire les administrateurs de son commerçant (MCH-08, reste
de FR-002 et FR-003).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP06. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T042 à T044 — Fiches du prestataire, de l'organisateur, du commerçant

- Un dialogue « Modifier » par fiche (`edit-operator-dialog.tsx`, `edit-organizer-dialog.tsx`,
  `edit-merchant-dialog.tsx`) : seuls les champs du schéma d'écriture du contrat, préremplis par la lecture ; envoi du
  seul changement si le contrat est un PATCH partiel.
- Bouton affiché seulement si `operation-roles.ts` donne l'opération au rôle actif (`updateOperator` :
  `PLATFORM_ADMIN` ; `updateOrganizer` : `OPERATOR_ADMIN` ; `updateMerchant` : `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`).
- `409` : « La fiche a changé entre-temps » ; la fiche est relue et la saisie reste dans le dialogue pour être
  reprise (jamais écrasée en silence). `422` : erreurs sous les champs.

### T045 — Participation

- `participation-detail.tsx` sur la route `events/[eventId]/merchants/[participationId]` : `getParticipation` (tous les
  lecteurs du contrat) ; « Modifier » pour l'`ORGANIZER_ADMIN` (`updateParticipation`) ; `202` → demande en attente
  (même présentation que WP09) ; `409` comme T042.

### T046 — Point de vente

- `pos-detail.tsx` : `getPointOfSale` depuis la liste des points de vente (`pos-screen.tsx`) ; renommage par
  l'`ORGANIZER_ADMIN` (`renamePointOfSale`), mêmes règles.

### T047 — MCH-08

- `merchant-admins-screen.tsx` : le `MERCHANT_ADMIN` invite (invitation par lien), renvoie une invitation expirée et
  retire un administrateur de son commerçant, en réutilisant `EntityAdmins` (ou ses briques) ; confirmation qui dit les
  conséquences ; avertissement avant de retirer le dernier administrateur. Les boutons suivent `managed`,
  `can_disable` et `operation-roles.ts` (règle « qui gère qui » de E : rien de recopié).
- Vérifie les quatre emplacements de FR-002 (PLT-03, OPE-04, ORG-07, MCH-08) et liste dans la note ce qui manquait.

## Tests (dans `test/ui/<dossier>/`)

- Par écriture : réussite au bon rôle ; bouton absent pour un autre rôle ; `404` d'un autre prestataire ou organisateur
  (réponse simulée) affichée comme « introuvable » ; `409` avec relecture et saisie gardée ; `202` pour la participation ;
  états vide, chargement, erreur, lecture seule. MCH-08 : invitation, renvoi, retrait, dernier administrateur.
- Textes en cinq langues.

## Points de sécurité du lot

- Aucun écart. Aucun champ hors schéma ; aucune règle de droit recopiée.

## Ce que le relecteur doit tenter de casser

Un champ modifiable absent du schéma ; un bouton pour un rôle que `x-roles` refuse ; un `409` qui perd la saisie ou
écrase l'autre ; un `202` présenté comme appliqué ; un dernier administrateur retiré sans avertissement ; un
`MERCHANT_ADMIN` qui agit sur un autre commerçant (le bouton existe-t-il ?) ; une clé de texte manquante.

## Definition of Done

- T042 à T047 faits ; `npx jest test/ui/operators test/ui/organizers test/ui/merchants test/ui/events
  test/ui/merchant-admins test/ui/staff test/ui/i18n-* --runInBand` vert.
- Note pour WP07 : aucune route nouvelle (détails sur routes existantes ou en panneau).
- Commit `feat(WP10): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
