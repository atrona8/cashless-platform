---
work_package_id: WP01
title: 'Documents : ADR, points ouverts, SPEC §13.5'
dependencies: []
requirement_refs:
- C-001
- C-002
- C-004
- C-006
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-profil-utilisateur-01M9MNK0
base_commit: 8f26896a8b22afb33745bbe4011bd6fd796b26d3
created_at: '2026-12-12T09:20:21.453054+00:00'
subtasks: [T001, T002, T003, T004]
phase: Phase 1 - Documents
agent: claude
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files: [docs/DECISIONS_ADR.md, docs/POINTS_OUVERTS.md, docs/SPECIFICATION.md, PRD.md, PROMPTS-A-ENVOYER.md]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP01 : Documents : ADR, points ouverts, SPEC §13.5

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/spec.md` (contraintes C-001 à C-007, cas limites, hors périmètre), `<M>/plan.md` (décisions, renforcements,
  « Écart à la spec, signalé »), `<M>/interfaces.md` §0 (E1 à E8), `<M>/decisions/*.md` (13 décisions) ;
- modèles de forme : `docs/DECISIONS_ADR.md` ADR-350 à ADR-352 (fin du fichier) et la table d'index en tête
  (lignes `| ADR-3xx | … |`) ; `docs/POINTS_OUVERTS.md` OP-N324 et OP-N325 (ligne d'index et section détaillée) ;
- `docs/SPECIFICATION.md` §13.5 (ligne ~1399) ; `PRD.md` §2.11 (puce « Profil de l'utilisateur ») ;
  `PROMPTS-A-ENVOYER.md` sections « Mission K » et « Mission KA ».

## Objective

Écrire, **avant tout code** (règle 3 de `CLAUDE.md`), les trois ADR et les trois points ouverts que le plan cite, et
faire pointer la SPEC et les fichiers de suivi vers eux. Aucun code, aucune migration.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Aucune dépendance.
- Travaille dans le worktree de la lane qui porte WP01 (`lanes.json`), jamais dans le checkout principal.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- `owned_files` seulement. Les numéros **ADR-353, 354, 355** et **OP-N326, 327, 328** sont réservés : vérifie qu'ils
  sont libres dans la lane (la mission C, ouverte en parallèle, a pris ADR-351/352 et OP-N324/325). Pris : prends les
  suivants libres et signale-le dans la note (l'orchestrateur corrigera les renvois).
- Ne réécris pas la SPEC : un renvoi d'une ou deux lignes dans §13.5, rien d'autre.
- Tout en français, phrases courtes, lignes ≤ 120 caractères comme le reste du fichier.

## Subtask T001 : trois ADR

- **ADR-353 — Profil de l'utilisateur : la minimisation de §13.5 est élargie.** Statut : acceptée par le porteur le
  12/12/2026 (citer les DM du specify). Contexte : §13.5 ne permet qu'un numéro vérifié. Décision : champs (date de
  naissance, sexe à 3 valeurs, ville, quartier, photo facultative), **finalité écrite de chaque champ** (information,
  statistiques anonymisées, contrôle d'âge de la mission KA ; ville et quartier : statistiques futures et information,
  à confirmer par le juriste), obligatoires et facultatifs, profil non bloquant, aucune condition d'âge à la création
  (OP-N327), bracelet anonyme sans profil, purge à `rules.retention_days` (défaut 395 jours, OP-N12), code à usage
  unique aux constantes existantes plus strictes que NFR-004 (`interfaces.md` E2 : renforcement). Hors décision :
  anonymisation du compte (OP-N328), contrôle d'âge (KA). Tests de borne : citer les suites prévues
  (`tests_user_profile.sql`, `tests_user_profile_functions.sql`, `apps/api/test/integration/profile/**`).
- **ADR-354 — Photo du profil chiffrée en base, clé dans la configuration du processus.** Modèle ADR-352 : AES-256-GCM,
  `PROFILE_KEYRING`/`PROFILE_ACTIVE_KID`, AAD liée au propriétaire, ≤ 2 Mio, JPEG/PNG par octets magiques,
  suppression à tout moment, purge, démarrage refusé en production sans anneau. **Écart accepté** (DM
  `01M9MPZJM0RFW5HTE0KDBZK0SD`), risque, levée par le KMS à la mission d'hébergement (OP-N326), métadonnées EXIF non
  retirées (research R-02).
- **ADR-355 — Lecture nominative du profil et statistiques.** Lecteurs : l'utilisateur ; `OPERATOR_ADMIN` de son
  prestataire ; `PLATFORM_ADMIN` par `/operators/{operator_id}/…` (modèle ADR-350, DM `01M9MPZT07QR9XWVFEMEX54T5V`) ;
  profil d'une personne de la plateforme lu par elle seule ; chaque lecture par un tiers auditée sans valeur du
  profil ; identifiants opaques seuls dans l'URL. Statistiques : `ORGANIZER_ADMIN` **et** `OPERATOR_ADMIN` (liste
  validée, DM `01M9MQ08S21VQCBJQ9D0NP6RSR`), grille sans total, case < 5 masquée. Tests de borne : rôles exclus,
  autre prestataire 404, test « aucune donnée personnelle en chemin ou en requête ».
- Ajoute les trois lignes d'index en tête du fichier, au bon rang.

## Subtask T002 : trois points ouverts

- **OP-N326** — clé de la photo du profil dans la configuration du processus public. Bloque la production : non
  (comme OP-N324) sauf si l'usage d'OP-N324 dit le contraire : aligne-toi. Levée : mission d'hébergement (KMS).
- **OP-N327** — avis écrit du juriste (loi 2008-12, CDP ; sexe, photo, mineurs, finalité de l'adresse) : **bloque la
  production**. Responsable : porteur et juriste.
- **OP-N328** — anonymisation du **compte** festivalier (numéro, historique nominatif) à l'échéance : lacune
  antérieure à K, rendue visible par K (plan, « Écart à la spec ») ; bloque la production : oui (données personnelles
  conservées sans fin). Mission : à fixer par le porteur.
- Ligne d'index et section détaillée pour chacun, sur le modèle d'OP-N324/325.

## Subtask T003 : SPECIFICATION §13.5

- Ajoute à la puce « Minimisation » : « Amendée par ADR-353 : un compte festivalier et une personne du personnel ont
  un profil (date de naissance, sexe, ville, quartier, photo facultative) ; le festivalier anonyme n'a toujours aucune
  donnée personnelle. » Rien d'autre.

## Subtask T004 : PRD et PROMPTS

- `PRD.md` §2.11, puce « Profil de l'utilisateur » : citer ADR-353 à 355 et OP-N326 à 328.
- `PROMPTS-A-ENVOYER.md` : dans « Mission K », cocher `/spec-kitty.plan` et `/spec-kitty.tasks` et noter le plan
  (`910cdacd9`) ; dans la mission d'hébergement (chercher « hébergement » ou « KMS ») ajouter l'héritage d'OP-N326 à
  côté d'OP-N324 ; dans « Mission KA », noter qu'elle hérite du profil (date de naissance) et rend le profil incomplet
  bloquant pour un achat soumis à un âge.

## Definition of Done

- Trois ADR et trois OP écrits, indexés, sans numéro en double (`grep -c "^## ADR-353"` = 1, etc.).
- SPEC, PRD et PROMPTS y renvoient. Aucun autre fichier touché.
- Commit, `mark-status T001 T002 T003 T004`, `align-lane`, `move-task --to for_review`.

## Reviewer Guidance

- Chaque décision du porteur (13 DM) est reflétée sans être élargie ; l'écart OP-N326 a risque, raison, mission qui
  le lève, condition de levée (règle 3) ; OP-N327 et OP-N328 bloquent bien la production.
- Aucune affirmation « fait » sur du code non écrit : les ADR disent « tests prévus ».
