---
work_package_id: WP05
title: CI sans la passerelle
dependencies: []
requirement_refs:
- FR-010
- NFR-003
planning_base_branch: feat/passerelle-v2
merge_target_branch: feat/passerelle-v2
branch_strategy: Planning artifacts for this mission were generated on feat/passerelle-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/passerelle-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-passerelle-v2-01M8S54V
base_commit: 339893ce0389987be0c784f169aef3035711001c
created_at: '2026-12-02T07:16:59.519421+00:00'
subtasks: [T020, T021, T022]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-02T06:43:12Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: .github/
create_intent: [apps/gateway/test/startup/ci-workflow.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [.github/workflows/ledger-tests.yml, .github/CI.md, apps/gateway/test/e2e/ci-workflow.spec.ts, apps/gateway/test/startup/ci-workflow.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 : CI sans la passerelle

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-A/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §4 ; `<M>/research.md` R-05 ; `<M>/quickstart.md` « Lancer à la main les tests de la
  passerelle » ; `<M>/spec.md` FR-010, NFR-003, C-001 ;
- `.github/workflows/ledger-tests.yml` en entier (en-tête l. 1-20, job `ledger` dont l'étape `gateway-integration`
  l. ~195-222, job `gateway-e2e` l. ~340 à la fin) ;
- `apps/gateway/test/e2e/ci-workflow.spec.ts` en entier ; `apps/gateway/jest.config.cjs` (le dossier `test/e2e/` est
  exclu de `npm test` : seul le job `gateway-e2e` lançait ces suites) ;
- `.github/CI.md`.

## Objective

La CI ne lance plus les preuves de bout en bout de la passerelle (décision S3 du porteur) ; ces tests restent dans
le dépôt et se lancent à la main (`quickstart.md`). Les gardes du workflow qui protègent les jobs restants (actions
épinglées par SHA, etc.) continuent de tourner en CI.

## Branch Strategy

- Branche de planification et de fusion : `feat/passerelle-v2`. Worktree alloué par lane (`lanes.json`).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission passerelle-v2-01M8S54V`.

## Périmètre et arbitrages

- **C-001** : aucun test de `apps/gateway/test/e2e/` n'est supprimé, sauf `ci-workflow.spec.ts` qui est **déplacé**
  (garde du workflow, pas une preuve de la passerelle).
- L'étape `gateway-integration` du job `ledger` (suites de `apps/gateway` hors e2e) **reste** : elle ne demande pas
  d'inscription en base centrale (base propre de la passerelle) et porte la garde de démarrage que WP04 ajoute. Si tu
  constates qu'elle dépend d'une inscription centrale, signale-le au lieu de la retirer.
- Le scan Trivy de l'image de la passerelle part avec le job (image V2, non livrée en V1). Dis-le dans `CI.md` et
  dans ton compte rendu : c'est un contrôle retiré **sur un artefact qui n'est plus livré** ; l'orchestrateur le
  signalera au porteur. Si un autre job construit une image livrée en V1 sans scan, signale-le.

## Subtask T020 — Retrait du job `gateway-e2e`

- Supprime le job `gateway-e2e` de `ledger-tests.yml` et toute référence à lui (`needs:`, en-tête de commentaires
  l. 16-18). Mets l'en-tête à jour : « job `gateway-e2e` retiré par la mission A (passerelle reportée en V2, décision
  S3 du 01/12/2026) ; preuves de bout en bout lançables à la main (`kitty-specs/passerelle-v2-01M8S54V/quickstart.md`) ».
- Vérifie la syntaxe : `python3 -c "import yaml,sys;yaml.safe_load(open('.github/workflows/ledger-tests.yml'))"` et,
  si `actionlint` est disponible, lance-le ; sinon dis-le.

## Subtask T021 — Garde du workflow déplacée

- Déplace `apps/gateway/test/e2e/ci-workflow.spec.ts` vers `apps/gateway/test/startup/ci-workflow.spec.ts` (`git mv`)
  pour qu'il tourne dans `gateway-integration`. Le dossier `startup/` est un choix par défaut ; s'il ne convient pas
  (convention du paquet), choisis un dossier non exclu par `jest.config.cjs` et dis-le.
- Réécris ses attentes :
  - le job `gateway-e2e` doit être **absent** (cas qui échoue s'il revient sans décision) ;
  - les contrôles qui ne visaient que ce job (`M8_MIN_DEBIT_RATE`, `M8_E2E_LONG`, service postgres du job, Trivy de
    l'image de la passerelle) disparaissent ;
  - les contrôles transverses (toutes les actions tierces épinglées par SHA, autres jobs) restent et couvrent
    toujours tout le workflow.
- Adapte les chemins relatifs (lecture du workflow depuis la racine du dépôt).
- Mutation : remets un job `gateway-e2e` → rouge ; une action non épinglée → rouge.

## Subtask T022 — `.github/CI.md` et commande manuelle

- `CI.md` : retire la description du job, ajoute un paragraphe « Passerelle (V2) : preuves de bout en bout hors CI »
  qui renvoie à `kitty-specs/passerelle-v2-01M8S54V/quickstart.md` (ouverture de l'interrupteur du prestataire en
  propriétaire, `npx jest -c test/e2e/jest.e2e.config.cjs --runInBand` dans `apps/gateway`). Mentionne le scan Trivy
  retiré avec le job.
- NFR-003 : note la durée du job retiré (environ 12 min d'après le plan) dans `CI.md` si le fichier tient ce genre de
  chiffre ; sinon dans ton compte rendu.

## Validation

- `cd apps/gateway && npx jest test/startup/ci-workflow.spec.ts --runInBand` vert (pas de base nécessaire si la suite
  ne lit que le YAML ; sinon base `cashless_wp05`).
- `npx eslint` et `npx prettier --check` sur le fichier déplacé ; `npx tsc --noEmit -p apps/gateway/tsconfig.json`.

## Definition of Done

- Job retiré, garde déplacée et verte, `CI.md` à jour ; aucun autre test supprimé.
- Compte rendu : contrôle retiré (Trivy de l'image V2) nommé ; mutations ; note : la validation réelle du workflow se
  fera au push de la PR (l'orchestrateur).

## Reviewer Guidance

- Le YAML reste valide et aucun autre job ne référence `gateway-e2e`.
- La garde déplacée couvre encore l'épinglage de **toutes** les actions du workflow.
- Aucun fichier de `apps/gateway/test/e2e/` supprimé (hors déplacement).
