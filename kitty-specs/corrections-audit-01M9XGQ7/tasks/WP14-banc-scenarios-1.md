---
work_package_id: WP14
title: Banc local et scénarios CU-01 à CU-15
dependencies: [WP02, WP03, WP04, WP07, WP09]
requirement_refs:
- FR-028
- FR-001
- FR-006
- FR-013
- SC-001
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
subtasks: [T062, T063, T064, T065]
phase: Phase 5 - Revérification
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/audit-ui/
create_intent: [tools/audit-ui/run-scenarios.sh, tools/audit-ui/README.md, apps/back-office/e2e/audit/support.ts, apps/back-office/e2e/audit/seed.ts, apps/back-office/playwright.audit.config.ts]
execution_mode: code_change
model: sonnet
owned_files: [tools/audit-ui/**, apps/back-office/e2e/audit/support.ts, apps/back-office/e2e/audit/seed.ts, apps/back-office/e2e/audit/cu-0*.spec.ts, 'apps/back-office/e2e/audit/cu-1[0-5].spec.ts', apps/back-office/playwright.audit.config.ts]
role: implementer
tags: []
---
# Work Package Prompt: WP14 : Banc local et scénarios CU-01 à CU-15

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` §4 (dernier point) ; `<M>/research.md` R-02 ; `<M>/quickstart.md` « Revérification » ;
  `<M>/spec.md` FR-028, récit 7, SC-001 ; DM du plan `DM-01M9XJWHGRDQXH1Z08E03Y2MN1` (Playwright **en local**, pas de CI).
- `docs/audit-ui-ux/SCENARIOS_TEST.md` CU-01 à CU-15.
- Existant : `apps/back-office/playwright.config.ts` (s'il existe), `e2e/demo/support.ts`, `e2e/demo/ecritures-support.ts`
  (connexion, réauthentification, écritures), `e2e/a11y/ecrans-14m.spec.ts` ; `tools/keycloak/docker-compose.yml`,
  `realm-cashless.json` ; `tools/dev-db/env.sh` ; scripts de démarrage de l'API et du back-office (README racine,
  section « scripts du projet »).

## Objective

Un script local monte une pile **dédiée** (base recréée, Keycloak de test, API, back-office), sème deux comptes par rôle
et joue les scénarios ; ce lot écrit le banc et les scénarios CU-01 à CU-15 (FR-028, première moitié ; preuves de
FR-001, FR-006, FR-013).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP02, WP03, WP04, WP07, WP09. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP14 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T062 — `tools/audit-ui/run-scenarios.sh`

- Étapes : vérifier Docker ; base `cashless_audit_ui` recréée (`reset-db.sh`) ; Keycloak **dédié** (conteneur et port
  propres, royaumes importés depuis `tools/keycloak/`, jamais `exports/keycloak` du porteur) ; API et back-office lancés
  sur des ports libres ; attente de disponibilité par sonde bornée (pas de `sleep` aveugle) ; semis (T063) ; Playwright
  (`playwright.audit.config.ts`, `e2e/audit/`), puis arrêt **de ce que le script a lancé** seulement (PID gardés).
- Options : `--only CU-07`, `--keep` (laisser la pile), `--a11y` (WP15 l'utilise). Sortie : rapport HTML et JSON dans
  `docs/audit-ui-ux/resultats-AAAA-MM-JJ/` (le dossier est créé par WP15 au passage complet ; ici, chemin paramétrable).
- `tools/audit-ui/README.md` : prérequis, durée attendue, pannes connues.

### T063 — Semis

- `e2e/audit/seed.ts` : par l'API (jamais d'INSERT direct), deux comptes par rôle (`PLATFORM_ADMIN`, `OPERATOR_ADMIN`,
  `ORGANIZER_ADMIN`, `SUPERVISOR`, `MERCHANT_ADMIN`, `CASHIER`), un second prestataire et un second organisateur pour
  les refus croisés, un événement, des commerçants interne et externe ; données préfixées par passage (identifiant du
  passage) pour ne jamais se recouvrir. Les mots de passe de test viennent de variables du script, jamais du dépôt.

### T064 — Support Playwright

- `e2e/audit/support.ts` : connexion par rôle, changement d'espace, réauthentification, attente d'une réponse du BFF,
  capture d'écran nommée par scénario et étape, vérification « aucun appel par URL tapée » (navigation par clics
  seulement), approbation par la seconde personne.

### T065 — CU-01 à CU-15

- Un fichier par scénario (`cu-01.spec.ts` … `cu-15.spec.ts`), qui suit les étapes et résultats attendus de
  `SCENARIOS_TEST.md`, avec les deux comptes par rôle ; les refus attendus (autre prestataire, autre organisateur :
  `404`) sont joués. Un scénario qui ne peut pas passer à cause d'une autre mission (G, H, F) est marqué `test.fixme`
  avec la mission nommée et la raison, **jamais** retiré.

## Points de sécurité du lot

- Aucun écart. Le banc n'utilise ni le Keycloak ni l'API partagés ; aucun secret réel ; aucun faux activé en
  configuration de production.

## Ce que le relecteur doit tenter de casser

Le script qui touche `exports/keycloak`, l'API partagée ou une base d'un autre lot ; un `pkill` ; un scénario qui
navigue par URL tapée ; des données qui se recouvrent d'un passage à l'autre ; un refus croisé non joué ; un scénario
retiré au lieu d'être marqué `fixme` avec sa mission.

## Definition of Done

- T062 à T065 faits ; `bash tools/audit-ui/run-scenarios.sh --only CU-01` puis le passage CU-01 à CU-15 en local
  (une fois, au premier plan, sous 45 min ; sinon par tranches `--only`) : résultats dans la note.
- Commit `feat(WP14): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
