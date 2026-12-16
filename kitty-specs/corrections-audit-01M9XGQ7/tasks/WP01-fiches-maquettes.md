---
work_package_id: WP01
title: Fiches d'écran, maquettes, carte et branche v2
dependencies: []
requirement_refs:
- FR-027
- C-006
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
subtasks: [T001, T002, T003, T004]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/maquettes-backoffice-v2/
create_intent: [docs/maquettes-backoffice-v2/RELEVE_BRANCHE_V2.md]
execution_mode: planning_artifact
model: sonnet
owned_files: [docs/maquettes-backoffice-v2/**]
role: implementer
tags: []
---
# Work Package Prompt: WP01 : Fiches d'écran, maquettes, carte et branche v2

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A4, §3 (écrans, routes, fusions) ; `<M>/spec.md` FR-027, C-006 ; `<M>/data-model.md` « Écrans ».
- `docs/maquettes-backoffice-v2/` : `LISEZ_MOI.md`, `GUIDE_IA_CODAGE.md`, `screens.json` (format d'une fiche : `id`,
  `profil`, `role`, `titre`, `statut_v2`, `objectif`, `vient_de`, `mene_a`, `regles`, états, actions), `carte-ecrans.md`,
  `tokens.json`, un exemple de maquette `html/` et sa capture `png/`.
- `docs/audit-ui-ux/ecrans_manquants.json` (PLT-12, OPE-19, ORG-13b : états, actions, cibles) ; rapport d'audit
  UX-042, UX-043.

## Objective

Avant le code des écrans (WP08 à WP13), chaque écran nouveau a sa fiche `screens.json` et sa maquette (C-006) ; les
écrans gardés hors maquette sont décrits ; la carte des écrans est juste ; on sait ce que contient la branche
`feat/back-office-maquettes-v2` avant de la fermer (DM Q-F). Lot de **documents** seulement (`planning_artifact`).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : aucune.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T001 — Relevé de la branche v2

- `git fetch origin feat/back-office-maquettes-v2`, puis la liste des fichiers de la branche absents de
  `feat/corrections-audit` ou différents (`git diff --stat feat/corrections-audit origin/feat/back-office-maquettes-v2
  -- docs/maquettes-backoffice-v2`).
- Écris `docs/maquettes-backoffice-v2/RELEVE_BRANCHE_V2.md` : un tableau (fichier, état : absent / différent / identique,
  utile pour AU : oui / non, raison). Ce qui est utile est **repris** dans ce lot (copie dans `docs/maquettes-backoffice-v2/`).
- **Ne supprime pas la branche** : la fermeture est faite par l'orchestrateur, après accord du porteur sur le relevé.

### T002 — Fiches et maquettes des écrans nouveaux

- Ajoute à `screens.json` les fiches **PLT-12** (règles de redevance d'un prestataire : lister, créer, remplacer ; ouvrir
  une ligne de redevance ; `409` d'une règle en vigueur de même portée, payeur, bénéficiaire et assiette → proposer le
  remplacement ; rôle `PLATFORM_ADMIN`, seul, journalisé), **OPE-19** (correspondances comptables : version courante,
  historique, créer une version à date d'effet ; `OPERATOR_ADMIN` écrit, `ORGANIZER_ADMIN` lit) et **ORG-13b** (lot de
  bracelets : modifier, commander les codes une fois — fichier téléchargé et jamais gardé —, importer les associations
  CSV avec lignes refusées, rattrapage du préchargement relancé tant que `processed` > 0 ; lecture seule si l'événement
  est clos).
- Une maquette `html/<ID>.html` par écran et par état notable (`--vide`, `--erreur`, `--409`…), au gabarit des maquettes
  existantes (mêmes jetons `tokens.json`, mêmes composants), et sa capture `png/`. Textes en français.

### T003 — Fiches des écrans hors maquette, fondus ou ajoutés

- Fiches (ou compléments de fiche) pour les écrans servis sans fiche : BO-02 à BO-05, BO-09 à BO-15, BO-17 (champ
  `hors_maquette` retiré quand la fiche existe). BO-05 décrit l'ajout, la modification et le retrait d'un modèle.
- Fusions (interfaces §3) : BO-01 « fondu dans les accueils » ; BO-06 à BO-08 « fondus dans PLT-05, OPE-07, ORG-04 » ;
  BO-16 « fondu dans ORG-20 » ; BO-09 à BO-11 intitulés « Prestataires de paiement ».
- Écrans modifiés ou ajoutés par la mission : OPE-07 (réglages du prestataire, route `operator-settings`, avec le plafond
  hors ligne) ; ORG-05 (politique de l'organisateur) ; ORG-17 (terminaux à remonter) ; vendeurs pour l'organisateur
  (profil ORG, route `vendors`) ; SUP-04 (résultat de l'import de journal) ; OPE-09 (lien « Justificatif ») ; OPE-12
  (lecture seule, « Les actions arrivent avec la mission H ») ; MCH-08 (inviter, renvoyer, retirer).

### T004 — Carte des écrans

- `carte-ecrans.md` à jour (écrans, routes, opérations, thème du menu : Accueil, Événement, Personnes, Terrain, Argent,
  Contrôle, Réglages ; numéros d'ADR actuels, UX-042, UX-043).
- Carte PDF `Carte_navigation_back-office_PC_v2.pdf` régénérée depuis la source existante (cherche le script ou la
  méthode dans `LISEZ_MOI.md` ; à défaut, rends `carte-ecrans.md` en PDF avec un outil déjà présent sur le poste, sans
  dépendance nouvelle, et décris la méthode dans `LISEZ_MOI.md`).

## Points de sécurité du lot

- Aucun. Les fiches ne décrivent **aucun** droit plus large que le contrat ; une maquette ne montre jamais de code de
  rattachement, de PIN ni de secret en clair (champ masqué, téléchargement).

## Ce que le relecteur doit tenter de casser

Une fiche qui donne une action à un rôle que `x-roles` refuse ; un écran nouveau sans maquette ; une maquette qui
affiche un code de rattachement ; un fichier utile de la branche v2 non repris ni listé ; une route de la carte qui ne
correspond pas à `interfaces.md` §3 ; un thème hors des sept.

## Definition of Done

- T001 à T004 faits ; `screens.json` reste du JSON valide (`python3 -m json.tool`), mêmes clés que les fiches existantes.
- Note du lot : écrans ajoutés, fusions, fichiers repris de la branche, méthode de la carte PDF.
- Commit `docs(WP01): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
