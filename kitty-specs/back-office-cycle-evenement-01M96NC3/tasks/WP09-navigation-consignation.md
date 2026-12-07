---
work_package_id: WP09
title: Barre, carte, captures, consignation
dependencies: [WP03, WP04, WP05, WP06, WP07, WP08]
requirement_refs:
- FR-015
- FR-016
- FR-017
- NFR-005
- NFR-006
- C-001
- C-002
- SC-003
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
subtasks: [T036, T037, T038, T039]
phase: Phase 5 - Intégration
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/nav/
create_intent:
- docs/maquettes-backoffice-v2/captures-14e/index.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/lib/nav/screen-map.json
- apps/back-office/src/lib/nav/nav-model.ts
- apps/back-office/test/ui/nav/**
- apps/back-office/test/ui/shell/nav-ecritures.test.tsx
- docs/maquettes-backoffice-v2/carte-ecrans.md
- apps/back-office/e2e/demo/captures.spec.ts
- apps/back-office/e2e/demo/support.ts
- docs/maquettes-backoffice-v2/captures-14e/**
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
- apps/api/test/integration/invariants-cloture/consignation.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP09 — Barre, carte, captures, consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §4 et §5 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : FR-015, FR-016, NFR-005, NFR-006, SC-003 ;
- `apps/back-office/src/lib/nav/{screen-map.json,screen-map.ts,nav-model.ts}`, `apps/back-office/test/ui/nav/*`, `apps/back-office/scripts/gen-screen-map-md.mjs` ;
- `apps/back-office/e2e/demo/{captures.spec.ts,support.ts}` ; `docs/DECISIONS_ADR.md` (dernier ADR-319) et `docs/POINTS_OUVERTS.md`
  (dernier OP-N262) ; `apps/api/test/integration/invariants-cloture/consignation.spec.ts` (borne des OP) ;
  `docs/passation-bo14e/fiche-implementation.md` (consignes issues des relectures : à consigner ici).

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Rendre les écrans de la mission joignables (carte reclassée, barre de l'organisateur activée), préparer le parcours de
captures du compte `orga.demo`, et consigner. Dernier lot : WP03 à WP08 sont fusionnés dans ta lane.

## Subtask T036 — Carte et barre

- `screen-map.json` selon interfaces §4 : ORG-01 à ORG-05, ORG-17 et ORG-20 reçoivent route et opérations, classement
  `servi` (ou `partiel` avec manques) ; une fenêtre ou étape a `nav: null` et la route de sa page parente. Icônes
  manquantes dans la table de `nav-model.ts`. Régénère la carte : `npm run gen:screen-map -w @cashless/back-office`.
- Tests `test/ui/nav/**` : invariants de la 14c verts (identifiants, routes existantes, opérations du contrat, ancienne
  barre) ; test ajouté : pour ORGANIZER_ADMIN, les entrées de la mission sont des liens actifs ; pour un autre rôle, absentes,
  **sauf ORG-01** (liste des événements, page existante) qui reste visible aux profils actuels (PLT, OPE, ORG, SUP :
  ses `nav.profiles` ne changent pas) ; seules ORG-04, ORG-05, ORG-17 et ORG-20 sont réservées à l'organisateur.
- **Tests existants touchés par le reclassement** : `apps/back-office/test/ui/nav/nav-model.test.ts` (vers la ligne
  186, « les autres entrées sans route restent soon ») attend aujourd'hui ORG-04 `soon` : à changer (ORG-04 devient
  lien actif pour l'organisateur) en justifiant l'attente dans le message de commit ; et
  `apps/back-office/test/ui/shell/nav-ecritures.test.tsx` (profil ORG sur `/fr/events`), ajouté aux fichiers du lot,
  à relancer et adapter si la barre change.

## Subtask T037 — Captures (écrites, pas lancées)

- `support.ts` : `Staff` couvre `orga.demo` (mot de passe lu dans `BO_E2E_PASSWORD_ORGA_DEMO` si absent).
  `captures.spec.ts` : parcours ORG-01, ORG-03, ORG-04, ORG-20, ORG-05 et ORG-17 en **lecture seule** (aucune écriture :
  ni création, ni exécution d'étape) ; sortie `docs/maquettes-backoffice-v2/captures-14e/`.
- `captures-14e/index.md` : phrase d'état « captures non encore produites » ; signale les écrans vides faute de données de
  démonstration. **Ne lance pas** Playwright (l'orchestrateur les produit).

## Subtask T038 — Consignation

- ADR-320 dans `docs/DECISIONS_ADR.md` : écrans du cycle de l'événement, relais +14 (dont `PATCH`/`PUT` par `POST` du
  navigateur), libellé d'objet (table fixe, garde des droits, personnes par `listUsers` limitée à 5 pages), aperçu
  obligatoire de la clôture, réservé à l'organisateur. Points ouverts après OP-N262, un par reste réel : relecture
  humaine (relais, `api-client.ts`, `features/closing/**`, `src/lib/names/**`), captures à relire, personnes au-delà de 5
  pages sans nom, terminaux sans nom au contrat, consignes de `fiche-implementation.md`.
- Chaque OP porte risque, raison, mission qui le lève et condition de levée (CLAUDE.md, règle 3).

## Subtask T039 — Borne de consignation

- Si des OP sont ajoutés : relève la borne de `consignation.spec.ts` avec un commentaire « mission 14e » ; vérifie par
  `npx jest test/integration/invariants-cloture/consignation.spec.ts --runInBand -t "12b-1|9b"` dans `apps/api`.

## Definition of Done

- `npx jest test/ui/nav --selectProjects ui --runInBand` vert, puis tout `test/ui` ; typecheck, eslint, prettier propres.
- Note : OP et ADR ajoutés, captures non lancées, fichiers à relire par une personne.

## Ce que le relecteur doit casser

- Une entrée active vers une route absente ; un test de la 14c affaibli ; un OP non couvert par la borne du test.
- Une capture qui écrit (création, exécution) ; une entrée visible pour un rôle autre que l'organisateur.
- Un OP sans risque, raison, mission ou condition de levée ; un numéro d'ADR ou d'OP déjà pris.
