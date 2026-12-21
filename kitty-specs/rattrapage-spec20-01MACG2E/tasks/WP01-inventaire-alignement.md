---
work_package_id: WP01
title: Inventaire de l'alignement sur la SPEC (ADR-411)
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-004
- NFR-008
- C-003
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 0 - Inventaire
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: kitty-specs/rattrapage-spec20-01MACG2E/
create_intent:
- kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md
execution_mode: planning_artifact
model: sonnet
owned_files:
- kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md
role: implementer
---
# Work Package Prompt: WP01 : Inventaire de l'alignement sur la SPEC (ADR-411)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : aucune.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Produire `<M>/alignment-inventory.md` : la liste de **toutes** les contradictions entre la SPEC en vigueur
(`docs/SPECIFICATION.md`, version 1.4) et le dépôt (tests exécutables, schéma réel, contrat `openapi.yaml`,
`sync_protocol.md`). Aucune ligne de code. **Arrêt obligatoire** : la liste est soumise au porteur ; aucun alignement
avant sa décision ligne par ligne (`DM-01MACG50Y10X9743RKY5PP3VK0`, FR-002).

## Contexte

Depuis ADR-411 (21/12/2026), la SPEC prime sur les tests, le schéma et le contrat. Une règle marquée « à coder » avec la
mission qui la porte (MU, RV, HE…) est un **écart connu**, pas une contradiction (FR-004). Les règles nouvelles de RS
(C, D, F, G) ne sont pas à inventorier : WP02 les écrit et les lots de RS les codent. L'inventaire porte sur tout le
reste.

## Subtasks

### T001 — Gabarit et méthode
- Crée `<M>/alignment-inventory.md` avec : en-tête (date, version de la SPEC, commit de `main` lu), méthode, puis un
  tableau par section de la SPEC (§0 à §17 et annexes).
- Colonnes : `ID` (`AL-001`…), `§ SPEC`, `Règle (citation courte)`, `État du dépôt (fichier:ligne)`, `Classement`
  (`conforme` n'est pas listé ligne à ligne ; `contradiction`, `écart connu (mission X)`, `absent du code`),
  `Correction proposée`, `Sécurité` (`affaiblit`, `renforce`, `neutre`), `Coût` (S, M, L), `Décision du porteur`
  (vide).
- Une section « Sections passées en revue » qui liste chaque section avec son résultat (NFR-008 : 100 % des sections).

### T002 — Relevé par domaine (lecture seule, peut être réparti entre sous-agents en lecture)
- Domaines : rôles et actions à deux (§3), configuration (§4), grand livre (§5), portefeuilles (§6), bracelets (§7),
  terminaux (§8), hors ligne (§9), API (§10), argent réel (§11), clôture (§12), sécurité et données (§13), exigences
  chiffrées (§15), acceptation (§16), glossaire.
- Pour chaque règle normative (« DOIT », « NE DOIT PAS », tableaux de transitions, listes fermées, bornes chiffrées) :
  chercher le test, la contrainte ou la fonction SQL, l'opération du contrat. Citer `fichier:ligne`.
- Le schéma réel se lit sur une base recréée (`PGDATABASE=cashless_wp01 bash packages/ledger-sql/scripts/reset-db.sh`,
  puis `psql -c '\d+ <table>'`), jamais dans `schema_grand_livre_cashless.sql` (ADR-400).

### T003 — Classement et sécurité
- Une contradiction dont la correction élargit un droit, retire un contrôle ou expose un secret est marquée
  `affaiblit` : elle sera soumise à part (règle du 13/10/2026).
- Une contradiction qui touche l'argent (écritures, soldes, versements) est marquée « argent » dans la correction : son
  alignement entrera par un test qui échoue d'abord.
- Les doublons avec les parties C, D, F, G de RS sont renvoyés au lot concerné, sans ligne propre.

### T004 — Synthèse pour le porteur
- En tête du fichier : nombre de contradictions par domaine, par effet sur la sécurité et par coût ; les 10 plus
  importantes en une phrase chacune ; proposition de découpage en lots d'alignement (3 à 7 sous-tâches chacun).

### T005 — Remise
- `git add <M>/alignment-inventory.md`, commit `docs(WP01): inventaire de l'alignement sur la SPEC (ADR-411)`.
- `move-task WP01 --to for_review` avec une note qui rappelle l'arrêt : aucune ligne alignée avant la décision.

## Definition of Done
- Chaque section de la SPEC a un résultat ; chaque contradiction a sa correction proposée, son effet sur la sécurité,
  son coût et une colonne de décision vide ; la synthèse tient en une page.
- Aucun fichier hors `<M>/alignment-inventory.md` modifié.

## Risques
- Taille : rester factuel, une ligne par règle ; ne pas recopier la SPEC.
- Faux positifs : une règle « à coder » d'une autre mission n'est pas une contradiction.

## Pour le relecteur
- Échantillonner 10 lignes et vérifier la citation `fichier:ligne` ; vérifier que les sections §0 à §17 sont toutes
  passées ; vérifier qu'aucune ligne marquée `neutre` n'élargit en fait un droit.
