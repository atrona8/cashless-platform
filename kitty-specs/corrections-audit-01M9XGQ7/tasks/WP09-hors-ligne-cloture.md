---
work_package_id: WP09
title: Réglages hors ligne et clôture
dependencies: [WP06]
requirement_refs:
- FR-007
- FR-008
- NFR-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: c93d0b83d9f66fff2bc9d0256b352f3cf6c62921
created_at: '2026-12-15T22:06:33.715837+00:00'
subtasks: [T038, T039, T040, T041]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/offline-policy/
create_intent: [apps/back-office/src/features/offline-policy/operator-ceiling-panel.tsx, apps/back-office/src/features/offline-policy/organizer-policy-panel.tsx, apps/back-office/test/ui/offline-policy/operator-ceiling.test.tsx, apps/back-office/test/ui/offline-policy/organizer-policy.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/offline-policy/**, apps/back-office/src/features/closing/**, 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/offline/**', 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/closing/**', apps/back-office/test/ui/offline-policy/**, apps/back-office/test/ui/closing/**]
role: implementer
tags: []
---
# Work Package Prompt: WP09 : Réglages hors ligne et clôture

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A1 (bloc déjà livré), §1 (`setOfflineCeiling`, `setOrganizerOfflinePolicy`), §3 (OPE-07 panneau,
  ORG-05, ORG-17) ; `<M>/spec.md` FR-007, FR-008, récit 4, NFR-004.
- ADR-373 et OP-N345 (règle à deux tenue par l'API) ; contrat de `setOfflineCeiling`, `setOrganizerOfflinePolicy`,
  `getOfflinePolicy…` (lecture), `getEventDeviceSyncStatus` dans `packages/contracts/openapi.yaml`.
- Code : `src/features/offline-policy/` (`offline-policy.tsx`, `level-panel.tsx`), `src/features/closing/`
  (`status-transition.tsx`, `device-sync.tsx`, `closing-track.tsx`, `use-closing.ts`), `src/features/approvals/`
  (affichage d'une demande `202`) ; tests `test/ui/offline-policy/`, `test/ui/closing/`.

## Objective

Le prestataire règle son plafond hors ligne, l'organisateur sa politique hors ligne, chacun depuis l'écran qui les
montre, avec la règle à deux d'AU-1 (FR-007). Avant de demander le règlement, l'organisateur voit les terminaux qui
n'ont pas remonté leurs lots (FR-008 : bloc livré par AU-1, à vérifier et compléter).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP06. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T038 — Plafond hors ligne du prestataire (`OperatorCeilingPanel`)

- `operator-ceiling-panel.tsx`, export `OperatorCeilingPanel` **sans propriété** (le prestataire vient de la session) :
  lit le niveau `OPERATOR_CEILING`, l'affiche, le modifie ou l'efface (corps avec seulement `version`). Monté par WP08
  dans OPE-07 : ne crée pas de route.
- Réponse `202` : « Demande envoyée. Une seconde personne doit l'approuver. » avec lien vers la demande ; la valeur
  affichée reste l'ancienne. `409` (`version`) : message et relecture. `cash_topup_offline: true` refusé par le schéma :
  la case n'est pas proposée.

### T039 — Politique hors ligne de l'organisateur

- `organizer-policy-panel.tsx` monté dans ORG-05 (`events/[eventId]/offline`) au-dessus du niveau `EVENT` : niveau
  `ORGANIZER` lu, modifié ou effacé, même traitement du `202` et du `409`. Le niveau `EVENT` et le niveau terminal
  existants restent tels quels (la coupure par terminal reste immédiate, ADR-373).

### T040 — Clôture : terminaux à remonter

- Vérifie le bloc `DeviceSync` livré par AU-1 contre ORG-17 (fiche WP01) : visible **avant** la demande de règlement
  (`SETTLING`) et de rapprochement, avec ses états (tous remontés, liste des manquants, chargement, erreur) ; le bouton
  de demande n'est pas bloqué par l'écran (l'API juge), mais un avertissement nomme les terminaux manquants.
- Comble seulement l'écart trouvé ; ne refais pas le bloc.

### T041 — Tests et textes

- `operator-ceiling.test.tsx`, `organizer-policy.test.tsx` : lecture, modification, effacement, `202` (valeur inchangée,
  message), `409`, `403` d'un autre rôle (bouton absent), lecture seule ; ORG-17 : terminaux manquants affichés avant la
  demande. Textes en cinq langues.
- Note pour WP07 : aucune route nouvelle (panneau monté par WP08 dans OPE-07).

## Points de sécurité du lot

- Aucun écart. Le `202` n'est **jamais** présenté comme appliqué. L'écran ne contourne pas la règle à deux.

## Ce que le relecteur doit tenter de casser

Un `202` affiché comme un succès appliqué ; une valeur affichée qui change avant l'approbation ; un `409` qui écrase la
saisie de l'autre ; un bouton visible pour un rôle sans droit ; `cash_topup_offline` proposé ; le bloc des terminaux
absent avant la demande de règlement ; un doublon du bloc AU-1.

## Definition of Done

- T038 à T041 faits ; `npx jest test/ui/offline-policy test/ui/closing test/ui/i18n-* --runInBand` vert.
- Commit `feat(WP09): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
