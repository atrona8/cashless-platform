---
work_package_id: WP13
title: 'Terrain : lots de bracelets, import de journal, détails'
dependencies: [WP01, WP06]
requirement_refs:
- FR-016
- FR-019
- FR-020
- NFR-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: d4ba470549618fd7faebbca290c0079055251d49
created_at: '2026-12-15T22:05:34.905429+00:00'
subtasks: [T057, T058, T059, T060, T061]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/media-batches/
create_intent: [apps/back-office/src/features/devices/journal-import.tsx, apps/back-office/src/features/media-batches/claim-codes.tsx, apps/back-office/src/features/topups-psp/psp-topup-detail.tsx, 'apps/back-office/src/app/[locale]/(staff)/topups/psp/[topupId]/page.tsx', apps/back-office/test/ui/devices/journal-import.test.tsx, apps/back-office/test/ui/media-batches/claim-codes.test.tsx, apps/back-office/test/ui/topups-psp/psp-topup-detail.test.tsx, apps/back-office/src/features/topups-psp/messages.fr.json, apps/back-office/src/features/topups-psp/messages.en.json, apps/back-office/src/features/topups-psp/messages.es.json, apps/back-office/src/features/topups-psp/messages.it.json, apps/back-office/src/features/topups-psp/messages.pt.json, apps/back-office/src/features/topups-psp/messages.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/media-batches/**, apps/back-office/src/features/devices/device-detail.tsx, apps/back-office/src/features/devices/device-actions.tsx, apps/back-office/src/features/devices/devices-screen.tsx, apps/back-office/src/features/devices/supervisor-actions.tsx, apps/back-office/src/features/devices/use-device-action.ts, apps/back-office/src/features/devices/nfc-badge.tsx, apps/back-office/src/features/devices/journal-import.tsx, apps/back-office/src/features/devices/messages.fr.json, apps/back-office/src/features/devices/messages.en.json, apps/back-office/src/features/devices/messages.es.json, apps/back-office/src/features/devices/messages.it.json, apps/back-office/src/features/devices/messages.pt.json, apps/back-office/src/features/devices/messages.ts, apps/back-office/src/features/sales/**, apps/back-office/src/features/topups-psp/**, apps/back-office/src/features/anomalies/**, 'apps/back-office/src/app/[locale]/(staff)/media/batches/**', 'apps/back-office/src/app/[locale]/(staff)/devices/[deviceId]/**', 'apps/back-office/src/app/[locale]/(staff)/sales/**', 'apps/back-office/src/app/[locale]/(staff)/topups/**', apps/back-office/test/ui/media-batches/**, apps/back-office/test/ui/devices/device-actions.test.tsx, apps/back-office/test/ui/devices/devices.test.tsx, apps/back-office/test/ui/devices/devices-supervisor.test.tsx, apps/back-office/test/ui/devices/journal-import.test.tsx, apps/back-office/test/ui/sales/**, apps/back-office/test/ui/topups-psp/**, apps/back-office/test/ui/anomalies/**]
role: implementer
tags: []
---
# Work Package Prompt: WP13 : Terrain : lots de bracelets, import de journal, détails

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A11 (secrets), §1 (`updateMediaBatch`, `issueClaimCodeOrder`, `importClaimCodeAssociations`,
  `catchUpBatchPreload`, `getPayment`, `getPspTopup` ; `getDeviceJournalImport` déjà relayé), §3 ; `<M>/spec.md`
  FR-016, FR-019, FR-020, récit 4, cas limite « Lot de bracelets d'un événement clos ».
- Fiches WP01 : ORG-13b, SUP-04. Contrat : descriptions des quatre opérations de lot (secret du fichier, `409` au second
  appel, lignes refusées, `processed`), `getDeviceJournalImport`, `getPayment`, `getPspTopup` (`404` neutre).
- Code : `src/features/media-batches/` (`batch-detail.tsx`, `transitions.ts`), `src/features/devices/device-detail.tsx`
  (SUP-04 ; **pas** `phone-models-screen.tsx`, à WP11), `src/features/sales/` (`sale-detail.tsx`), `src/features/anomalies/`
  (anomalies `PSP_TOPUP_*`).

## Objective

L'organisateur gère un lot de bracelets de bout en bout (ORG-13b, FR-016) ; le superviseur voit le résultat d'un import
de journal (SUP-04, FR-019) ; un paiement et une recharge PSP s'ouvrent en détail (FR-020).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP01, WP06. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T057 — ORG-13b : modifier, commander les codes

- `batch-detail.tsx` : « Modifier » (`updateMediaBatch`, champs du schéma) ; lecture seule si l'événement est clos.
- `claim-codes.tsx` : « Commander les codes de rattachement » (lot `PUBLIC` seulement ; bouton absent sinon) :
  confirmation qui dit que le fichier ne pourra être téléchargé **qu'une fois** ; la réponse est transformée en
  fichier et téléchargée immédiatement (`Blob`, lien temporaire, `URL.revokeObjectURL`), puis **oubliée** : ni état
  React persistant, ni `localStorage`/`sessionStorage`, ni URL, ni journal (A11). Second appel `409` : « Codes déjà
  commandés. »

### T058 — ORG-13b : associations et préchargement

- Import CSV (`importClaimCodeAssociations`, corps `csv`) : fichier choisi, envoyé, jamais relu ni affiché ; résultat :
  lignes acceptées, lignes refusées (numéro et motif, jamais un code).
- « Rattrapage du préchargement » (`catchUpBatchPreload`) : relance automatique tant que `processed` > 0, bornée (par
  exemple 200 tours), avec progression et bouton d'arrêt ; `409` si le lot ne prévoit pas de préchargement.

### T059 — SUP-04 : import de journal

- `journal-import.tsx` dans la fiche du terminal : résultat du dernier import (`getDeviceJournalImport`) : en cours,
  terminé (comptes), refusé (motif) ; rafraîchissement manuel ; pour `SUPERVISOR` et `ORGANIZER_ADMIN`.

### T060 — Détails

- Paiement : depuis la liste des ventes, le détail utilise `getPayment` quand la transaction est un paiement (champs du
  contrat ; aucun identifiant de bracelet en clair au-delà de ce que montre déjà la fiche de vente).
- Recharge PSP : `psp-topup-detail.tsx` et route `topups/psp/[topupId]`, ouverte depuis une anomalie `PSP_TOPUP_*`
  (lien dans `features/anomalies/`) ; le lien n'apparaît que si `operation-roles.ts` donne `getPspTopup` au rôle actif
  (l'`OPERATOR_ADMIN`, qui voit aussi les anomalies, ne l'a pas : analyse, U2), un test le prouve ; `404` neutre
  affiché « Recharge introuvable ».

### T061 — Tests et textes

- `claim-codes.test.tsx` : téléchargement, aucun stockage (espionner `localStorage`, `sessionStorage`, l'URL et l'état
  après coup), `409`, lot non `PUBLIC`. Import : lignes refusées. Rattrapage : arrêt à `processed` = 0 et à la borne.
  `journal-import.test.tsx` : trois états. `psp-topup-detail.test.tsx` : détail, `404`. États vide, chargement, erreur,
  lecture seule. Textes en cinq langues.
- Note pour WP07 : route `topups/psp/[topupId]` (lien entrant : anomalies), ORG-13b sous ORG-13.

## Points de sécurité du lot

- Aucun écart. Les codes de rattachement sont des secrets d'impression : le test de T061 échoue si l'un est gardé.
- Fichier à faire relire par une personne : `claim-codes.tsx`.

## Ce que le relecteur doit tenter de casser

Un code gardé dans un état, le stockage, l'URL ou la console ; un second téléchargement possible ; un CSV affiché ; une
boucle de rattrapage sans fin ; une écriture sur un lot d'événement clos ; un `404` de recharge qui dit pourquoi ; un
fichier de WP11 (`phone-models-screen.tsx`) modifié.

## Definition of Done

- T057 à T061 faits ; `npx jest test/ui/media-batches test/ui/devices test/ui/sales test/ui/topups-psp test/ui/anomalies
  test/ui/i18n-* --runInBand` vert.
- Commit `feat(WP13): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
