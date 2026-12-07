---
work_package_id: WP02
title: Libellé d'objet et résolveur de noms
dependencies: [WP01]
requirement_refs:
- FR-013
- FR-014
- FR-016
- FR-017
- NFR-003
- NFR-004
- NFR-005
- NFR-007
- SC-003
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-cycle-evenement-01M96NC3
base_commit: f4fbcf216b6bd82e632e0716e16980175ef926b3
created_at: '2026-12-06T22:36:18.359233+00:00'
subtasks: [T005, T006, T007, T008, T009]
phase: Phase 2 - Socle des libellés
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/names/
create_intent:
- apps/back-office/src/components/object-label.tsx
- apps/back-office/src/components/organizer-only.tsx
- apps/back-office/src/lib/names/types.ts
- apps/back-office/src/lib/names/sources.ts
- apps/back-office/src/lib/names/use-object-name.ts
- apps/back-office/test/ui/names/object-label.test.tsx
- apps/back-office/test/ui/names/use-object-name.test.tsx
- apps/back-office/test/ui/names/roles.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/components/object-label.tsx
- apps/back-office/src/components/organizer-only.tsx
- apps/back-office/src/lib/names/**
- apps/back-office/test/ui/names/**
- apps/back-office/src/i18n/common.fr.json
- apps/back-office/src/i18n/common.en.json
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Libellé d'objet et résolveur de noms

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0, §2 et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/research.md` R1 à R4 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : US6, FR-013, FR-014, NFR-003,
  NFR-004, NFR-007 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/data-model.md` (libellé d'objet) ;
- code : `apps/back-office/src/lib/staff/staff-context.tsx`, `apps/back-office/src/lib/roles.ts`, `apps/back-office/src/generated/operation-roles.ts`,
  `apps/back-office/src/lib/api/{bff-client,use-cursor-list,query-provider}.ts*`, `apps/back-office/src/components/{require-operation,access-denied}.tsx`,
  `apps/back-office/test/ui/support/render.tsx` ; `apps/back-office/src/i18n/common.fr.json`.

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Fournir le composant `ObjectLabel`, le résolveur de noms et la garde `OrganizerOnly`, d'après `interfaces.md` §2. Ce lot
est le **seul** à modifier `common.{fr,en}.json` ; WP03 à WP08 l'utilisent tel quel. Les signatures de §2 sont figées :
ne les change pas sans le dire à l'orchestrateur.

## Subtask T005 — Types et table des sources

- `src/lib/names/types.ts` : `ObjectType` (event, organizer, operator, merchant, jurisdiction, user, device).
- `src/lib/names/sources.ts` : `NAME_SOURCES` fixe (`interfaces.md` §2), typée contre `OperationId` de
  `@/generated/operation-roles`. `device` : `{ operationId: null, field: null }`. Aucun autre type ne s'ajoute sans
  nouvelle entrée de la table.

## Subtask T006 — `useObjectName`

- Teste `can(operationId)` **avant** de créer la requête (`enabled: false` ne suffit pas à lui seul : le test T009 doit
  prouver qu'aucun appel n'est parti). Lecture par `bffGet` (`getEvent`, `getOrganizer`, `getOperator`, `getMerchant`,
  `getJurisdictionProfile` avec leurs paramètres de chemin). Clé `['name', type, id]`, `staleTime` 5 min, `retry: false`
  sur `403`/`404`. Échec ou nom vide : `undefined`.
- `user` : lit `listUsers` (`operator_id` = `useStaff().operatorId`), pages de 100 par curseur, **au plus 5 pages**, clé
  partagée `['name', 'user', '*list*']` ; ne garde que `id → display_name` (n'enregistre ni e-mail ni téléphone, même
  en cache). Plateforme (`operatorId` vide) : aucun appel.
- Ni `console.*`, ni `localStorage`/`sessionStorage`, ni URL : rien du nom ne sort de la mémoire de la page.

## Subtask T007 — `ObjectLabel` et `OrganizerOnly`

- `ObjectLabel` selon §2 : `Nom · id.slice(0, 8)` ; repli `id.slice(0, 8)` ; `title` = identifiant complet ; bouton
  « Copier » (`aria-label` traduit) qui copie l'identifiant complet via `navigator.clipboard.writeText` (échec ignoré en
  silence, sans trace). `props.name` prioritaire sur le résolveur (et alors aucun appel). `id` vide : rien d'affiché.
- `OrganizerOnly` selon §2 (`AccessDenied` sinon).
- Apparence : composants et jetons de la 14c, aucun `style`.

## Subtask T008 — Textes

- `common.{fr,en}.json` : `objectLabel.copy`, `objectLabel.copied`, `objectLabel.fullId`, en français et en anglais ;
  le test `test/ui/i18n-keys.test.ts` reste vert.

## Subtask T009 — Tests (`test/ui/names/**`)

- **NFR-003** : pour **chaque rôle de démonstration** (PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR,
  MERCHANT_ADMIN, CASHIER), rendre un `ObjectLabel` de chaque `ObjectType` et vérifier que `bffGet` n'est appelé que
  pour des opérations que `x-roles` admet à ce rôle ; sinon identifiant abrégé seul. Le test est construit sur
  `NAME_SOURCES` et la carte générée, pas sur une liste recopiée.
- **NFR-004** : 50 `ObjectLabel` pour 50 objets distincts = 50 lectures au plus ; 10 libellés du même objet = 1 lecture ;
  personnes : 1 lecture de `listUsers` (puis page suivante seulement si le curseur existe), jamais plus de 5.
- **NFR-007** : un `listUsers` simulé avec `email` et `phone` : seul `display_name` apparaît dans le DOM ; rien n'est
  écrit dans `localStorage`, `sessionStorage`, ni passé à `console.*` (espions) ; aucune URL de requête ne contient un
  nom.
- Format : `Nom · abc12345`, `title` complet, bouton copier (presse-papiers simulé), repli sans nom, échec de lecture
  sans exception, `device` sans appel. **Contrôle positif** : retire la garde `can` ; un test échoue.

## Points de sécurité

- **À faire relire par une personne** : `src/lib/names/**` (garde des droits avant lecture, personnes). Pas
  d'élargissement de droit : aucune opération nouvelle, aucune lecture refusée.

## Definition of Done

- `npx jest test/ui/names test/ui/i18n-keys.test.ts --selectProjects ui --runInBand` vert, puis tout `test/ui` (le
  fichier `common.*.json` touche tous les écrans) ; typecheck, eslint, prettier propres.
- Note : signatures conformes à §2, ou écart signalé.

## Ce que le relecteur doit casser

- Un appel de lecture parti pour un rôle sans le droit ; un second appel pour le même objet ; plus de 5 pages de
  `listUsers`.
- Un e-mail, un téléphone ou un nom dans l'URL, un journal, la console ou le stockage.
- Un échec de lecture qui fait échouer l'écran ; un `title` qui n'est pas l'identifiant complet ; un `style` en ligne ;
  une clé absente en anglais.
