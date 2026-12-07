---
work_package_id: WP05
title: Mes événements, assistant de création, vue d'ensemble
dependencies: [WP02]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-006
- FR-013
- FR-016
- FR-017
- NFR-002
- NFR-005
- SC-001
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
subtasks: [T018, T019, T020, T021, T022]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/events/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/events/new/page.tsx
- apps/back-office/src/features/events/event-wizard.tsx
- apps/back-office/src/features/events/event-overview.tsx
- apps/back-office/test/ui/events/event-wizard.test.tsx
- apps/back-office/test/ui/events/event-overview.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/events/**
- apps/back-office/src/app/[locale]/(staff)/events/page.tsx
- apps/back-office/src/app/[locale]/(staff)/events/new/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/page.tsx
- apps/back-office/test/ui/events/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Mes événements, assistant de création, vue d'ensemble

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0, §2, §3 et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/data-model.md` ; `kitty-specs/back-office-cycle-evenement-01M96NC3/research.md` R6 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : US1, US2, FR-001 à
  FR-003, FR-006, FR-016, NFR-002, SC-001 ; DM `kitty-specs/back-office-cycle-evenement-01M96NC3/decisions/DM-01M96NDGTSN0PRMJ2F1W9R67RN.md` et `…DR5FTYP23ZBK87A73DNV.md` ;
- code : `apps/back-office/src/features/events/*`, `apps/back-office/src/app/[locale]/(staff)/events/**`, `apps/back-office/src/features/kyc/kyc-form.tsx`,
  `apps/back-office/src/features/psp/{create-psp-dialog,change-request-dialog}.tsx`, `apps/back-office/src/lib/api/use-write.ts` ; schémas
  `EventCreate`, `Event`, `EventStatusConditions`, `EventOfflineRisk` ; PNG `ORG-01.png`, `ORG-02.png`, `ORG-03.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Trois écrans de l'organisateur : « Mes événements » avec l'action de création (ORG-01), l'assistant de création
(ORG-02) et la vue d'ensemble d'un événement (ORG-03). Réservés à l'administrateur de l'organisateur (DM du 06/12), **pour les pages
et actions nouvelles seulement** : `events/new` est sous `RequireOperation` **et** `OrganizerOnly` ; la liste
`events/page.tsx` et la fiche `events/[eventId]/page.tsx` **existent déjà** et restent accessibles comme aujourd'hui
aux rôles qui les ont (PLT, OPE, ORG, SUP ; NFR-006) : n'y pose **pas** `OrganizerOnly` autour de la page, seulement
autour des nouvelles actions (interfaces §0.6).

## Subtask T018 — ORG-01 « Mes événements »

- `events/page.tsx` et `events-list.tsx` : le tableau existant reste ; le nom de l'organisateur, le cas échéant, passe
  par `ObjectLabel` (T022). Bouton « Nouvel événement » (lien vers `events/new`) visible si `can('createEvent')` **et**
  rôle ORGANIZER_ADMIN (`OrganizerOnly` autour du bouton) ; sinon absent. La liste reste rendue pour tous les rôles qui
  l'ont déjà.

## Subtask T019 — ORG-02 assistant de création

- `events/new/page.tsx` + `event-wizard.tsx` : étapes **obligatoires** (nom, devise, fuseau horaire, profil de
  législation, détenteur des fonds ; `organizer_id` pris du profil du personnel) puis **facultatives** (dates, contrat,
  mode d'identité, modes d'activation, politique des bracelets perdus, plafond de remboursement en espèces, délai
  d'annulation). Listes de choix : `listJurisdictionProfiles` et `listOrganizerContracts`, lectures déjà permises ;
  valeurs fermées tirées des types du contrat.
- Écriture : `useWrite` + `ReauthPrompt` (interfaces §0.3), `createEvent`, clé d'idempotence créée à l'ouverture et
  **gardée** pour tout nouvel essai (aucun doublon). Refus `400`/`422` : sous le champ concerné, saisies conservées
  (retour à l'étape du champ). `201` : navigation vers `events/[eventId]`. Aucun brouillon écrit dans le stockage du
  navigateur.

## Subtask T020 — ORG-03 vue d'ensemble

- `events/[eventId]/page.tsx` + `event-overview.tsx` (la `event-detail.tsx` existante est reprise, pas dupliquée) :
  cartes **indépendantes**, une lecture par carte, une erreur **par carte** (les autres restent) : état de l'événement ;
  conditions de clôture (`getEventStatusConditions`, remplies ou non) ; soldes restants ; risque hors ligne
  (`getEventOfflineRisk`) ; anomalies ouvertes ; terminaux. Soldes, anomalies et terminaux viennent des lectures **déjà au
  relais** (cherche-les dans `operations.ts`, dis lesquelles dans ta note ; aucune opération ajoutée).
- **Valeurs de l'API seulement** (DM `…NDR5FTYP…`) : aucun total, pourcentage ni solde calculé à l'écran ; une valeur
  absente s'affiche « non disponible », des dates absentes « non définies ». Liens vers `settings`, `offline` et
  `closing` de l'événement (chemins d'interfaces §3 ; pages livrées par WP06 à WP08), enveloppés dans `OrganizerOnly` :
  masqués aux autres rôles, qui gardent la fiche telle qu'elle est aujourd'hui.

## Subtask T021 — Textes

- `features/events/messages.{fr,en}.json` : tous les textes ajoutés, en français et en anglais (`useT`). Pas de
  modification de `common.*.json`.

## Subtask T022 — Tests et libellés

- Libellés : dans `events-list.tsx` et `event-detail.tsx`, les identifiants d'objets passent par `ObjectLabel` (comme
  WP03/WP04, attentes de test changées seulement pour le sélecteur).
- Tests `test/ui/events/**` : bouton de création présent/absent selon le droit et le rôle ; `events/new` ouvert par un autre rôle →
  « accès refusé » et aucune requête d'écriture ; **liste et fiche toujours rendues** pour PLT, OPE et SUP (sans bouton
  de création ni liens vers les pages nouvelles) ; assistant (champs obligatoires, refus sous le champ, saisies gardées, même
  clé d'idempotence au 2e essai, `201` → navigation) ; vue d'ensemble : chaque chiffre égal à la réponse simulée, une
  carte en erreur n'efface pas les autres, aucun calcul (valeurs non arrondies/inchangées) ; **NFR-002** : réauth
  affichée pour la création ; aucun `style`. **Contrôle positif** : si un total est calculé, un test échoue.

## Points de sécurité

- Aucune garde retirée ; restriction à l'organisateur plus étroite que le contrat (R6). Écriture : réauthentification
  récente et clé d'idempotence.

## Definition of Done

- `npx jest test/ui/events --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier propres.
- Note : lectures choisies pour soldes, anomalies et terminaux ; attentes de test changées ; retouches hors carte.

## Ce que le relecteur doit casser

- Un total ou un solde calculé par le back-office ; une carte dont l'erreur masque les autres.
- Une création sans réauthentification ou avec une nouvelle clé d'idempotence à chaque essai ; un doublon possible.
- Un rôle autre qu'organisateur qui voit l'action de création, un lien vers une page nouvelle ou la page `events/new` ;
  la liste ou la fiche existante qui devient inaccessible à PLT, OPE ou SUP ; un brouillon dans le stockage navigateur.
- Un texte absent en anglais ; un `style` ; une opération non listée dans `bff-operations.md` appelée.
