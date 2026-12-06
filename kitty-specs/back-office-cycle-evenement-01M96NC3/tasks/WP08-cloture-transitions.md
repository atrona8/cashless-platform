---
work_package_id: WP08
title: Clôture et transitions d'état
dependencies: [WP02]
requirement_refs:
- FR-006
- FR-009
- FR-010
- FR-011
- FR-012
- FR-016
- FR-017
- NFR-002
- NFR-005
- SC-002
- SC-004
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-cycle-evenement-01M96NC3
base_commit: 7c73936b4ac7a92ed1312e334013ffde82d62ea4
created_at: '2026-12-06T22:45:10.437799+00:00'
subtasks: [T031, T032, T033, T034, T035]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/closing/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/closing/page.tsx
- apps/back-office/src/features/closing/closing-track.tsx
- apps/back-office/src/features/closing/step-panel.tsx
- apps/back-office/src/features/closing/status-transition.tsx
- apps/back-office/test/ui/closing/closing-track.test.tsx
- apps/back-office/test/ui/closing/step-panel.test.tsx
- apps/back-office/test/ui/closing/status-transition.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/closing/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/closing/**
- apps/back-office/test/ui/closing/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP08 — Clôture et transitions d'état

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0, §2 (`OrganizerOnly`), §3 et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/research.md` R5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : US5, FR-006, FR-009 à FR-012,
  NFR-002, SC-002 ; DM `kitty-specs/back-office-cycle-evenement-01M96NC3/decisions/DM-01M96NDZHRDEHS153V58JFARH0.md` ; diagramme
  `kitty-specs/back-office-cycle-evenement-01M96NC3/docs/diagrams/sequence-cloture-apercu-confirmation.svg` ;
- code : `apps/back-office/src/lib/api/use-write.ts`, `apps/back-office/src/components/{reauth-prompt,write-dialog}.tsx`,
  `apps/back-office/src/features/psp/change-request-dialog.tsx` ; schémas `ClosingStep`, `ClosingStepState`, `EventStatusConditions`,
  `EventStatus` ; PNG `ORG-17.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Clôture d'un événement étape par étape (ORG-17) : piste des étapes, **aperçu obligatoire**, exécution confirmée avec
réauthentification, transitions d'état. Irréversible : la protection d'interface est stricte, l'API reste seule juge
des conditions. Réservé à l'organisateur (`OrganizerOnly`, `RequireOperation op="listEventClosingSteps"`).

## Subtask T031 — Piste des étapes

- `closing/page.tsx` + `closing-track.tsx` : liste ordonnée de `listEventClosingSteps`, ordre et état **tels que
  l'API les rend** (jamais recalculés). Une étape déjà faite est affichée « faite » sans aucune action.

## Subtask T032 — Aperçu obligatoire

- `step-panel.tsx` : « Voir l'aperçu » appelle `previewEventClosingStep` (lecture) ; l'état « aperçu ouvert »
  est local à l'écran de l'étape et ne vaut que pour **cette** étape et **sa** réponse `200`. Tant qu'il n'y a pas de
  `200` pour cette étape, le bouton « Exécuter » **n'est pas rendu** (pas seulement désactivé). Un aperçu en erreur ou
  d'une autre étape ne l'active pas ; changer d'étape ou recharger remet l'aperçu à zéro. Le contenu de l'aperçu
  s'affiche tel que l'API le rend.

## Subtask T033 — Exécution confirmée

- Après l'aperçu : « Exécuter » ouvre une **confirmation explicite** (nom de l'étape, rappel « irréversible », case ou
  libellé de confirmation) ; la confirmation déclenche `executeEventClosingStep` par `useWrite` + `ReauthPrompt`
  (réauthentification récente, clé d'idempotence stable). `200` : invalider la piste et les conditions. `409` : la
  condition manquante est **nommée** (relecture de `getEventStatusConditions`, liste des conditions non remplies).
  `202` : bandeau `gold` « en attente d'une seconde personne » avec lien, étape non présentée comme faite ; **traitement
  défensif** : le contrat n'annonce pas de `202` pour `executeEventClosingStep` (seulement `200`, `409`, `422`...), ce cas
  est géré par prudence et signalé comme tel dans la note.

## Subtask T034 — Transitions d'état

- `EventStatus` du contrat a **6 états** : `DRAFT`, `LIVE`, `CLOSING`, `RECONCILING`, `SETTLING`, `CLOSED` (data-model).
  **Les étapes de clôture ne s'exécutent qu'en `SETTLING`** : dans cet état, la piste est exécutable (aperçu puis
  exécution) ; **hors `SETTLING`**, la piste s'affiche en lecture seule, sans bouton « Voir l'aperçu » ni « Exécuter »
  actifs, avec l'état courant de l'événement nommé et un message expliquant que les étapes ne sont ouvertes qu'en
  `SETTLING` (si l'API refuse malgré tout : `409` nommé). Prévois ces deux affichages et leurs tests.
- `status-transition.tsx` : états suivants proposés d'après le cycle de `EventStatus` du contrat (6 états) ; conditions affichées
  (`getEventStatusConditions`) ; `transitionEventStatus` (`useWrite`, réauth, clé stable). `200` : état relu. `202` :
  affichée en attente, état inchangé à l'écran. `409` ou `422` : condition manquante nommée.

## Subtask T035 — Textes et tests

- `features/closing/messages.{fr,en}.json`. Tests `test/ui/closing/**` : sans aperçu, aucun bouton « Exécuter » (et
  aucun appel `executeEventClosingStep`) ; aperçu d'une étape A n'active pas B ; aperçu en erreur ; confirmation puis
  réauthentification puis exécution ; `200`, `409` (condition nommée), `202` (en attente, pas « faite ») ; étape faite sans
  action ; transitions (200, 202, 409) ; autre rôle → accès refusé sans écriture ; **NFR-002** pour exécution et
  transition ; aucun `style`. **Contrôles positifs** : rends « Exécuter » sans aperçu ; un test échoue.

## Points de sécurité

- **À faire relire par une personne** : `features/closing/**` (irréversibilité, aperçu et confirmation obligatoires).
- Aucune garde retirée ; l'aperçu est une protection d'interface, pas un droit (R5).

## Definition of Done

- `npx jest test/ui/closing --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier propres.
- Note : états proposés par transition, fichiers à relire, écarts éventuels.

## Ce que le relecteur doit casser

- Une exécution possible sans aperçu `200` de la même étape (état global, état gardé après changement d'étape, aperçu
  en erreur), ou sans confirmation explicite, ou sans réauthentification.
- Une étape marquée faite après un `202` ou un `409` ; une condition non nommée au `409`.
- Un ordre ou un état recalculé localement ; une action sur une étape déjà faite.
- Une nouvelle clé d'idempotence au nouvel essai ; un texte absent en anglais ; un `style`.
