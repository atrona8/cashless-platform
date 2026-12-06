---
work_package_id: WP11
title: Captures, contrôles de fin, consignation
dependencies: [WP04, WP05, WP06, WP07, WP08, WP09, WP10]
requirement_refs:
- NFR-001
- C-004
- C-006
- C-008
- SC-001
- SC-003
- SC-005
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
subtasks: [T047, T048, T049, T050]
phase: Phase 4 - Preuves et consignation
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/e2e/demo/
create_intent:
- apps/back-office/e2e/demo/captures.spec.ts
- docs/maquettes-backoffice-v2/captures-14c/index.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/e2e/demo/captures.spec.ts
- docs/maquettes-backoffice-v2/captures-14c/**
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP11 — Captures, contrôles de fin, consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/spec.md` : SC-001 à SC-005, NFR-001, NFR-002, NFR-005, C-004 à C-008 ; `<M>/research.md` R-10 ;
  `<M>/quickstart.md` ; `<M>/interfaces.md` §0 et §9 ;
- `<A>/e2e/demo/{support.ts,parcours.spec.ts}` : connexion, identifiants de démo `DEMO`, mots de passe par variables
  d'environnement ;
- `docs/maquettes-backoffice-v2/carte-ecrans.md` (WP03) pour la liste des écrans servis ;
- les notes de lot de WP01 à WP10 (liste donnée par l'orchestrateur) ;
- `docs/DECISIONS_ADR.md` : dernier numéro (ADR-316 au 06/12/2026) et forme d'une entrée ; `docs/POINTS_OUVERTS.md` :
  dernier numéro (OP-N246) et forme.

## Objective

Produire les preuves de la mission : une capture de chaque écran servi à côté du PNG de référence, pour la relecture
humaine (NFR-001). Lancer les contrôles de fin et consigner les décisions et les points ouverts. Les étapes qui
exigent l'API partagée et Keycloak (T047) sont lancées **par l'orchestrateur** : écris le parcours et le dossier, et
lance-les seulement si l'orchestrateur te le dit.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP04 à WP10 : `merge-deps.sh` (toutes les
  lanes), puis `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T047 — Parcours des captures

- `<A>/e2e/demo/captures.spec.ts` : `test.use({ viewport: { width: 1440, height: 900 } })`. Il réutilise `login` et
  `DEMO` de `support.ts` sans les modifier.
- Une capture par couple (profil de démo, écran servi). La liste est tirée de `SCREEN_MAP` : entrées `servi` ou
  `partiel` avec une `route`, routes à paramètre remplies par `DEMO` (`eventA`, …) ou par le premier élément d'une
  liste.
  - Comptes : `orga.demo` (ORG), `presta.demo` (OPE), `superviseur.demo` (SUP).
  - Plus la page de connexion (avant `login`) et une page « accès refusé » (`sansrole.demo`).
- Fichier : `docs/maquettes-backoffice-v2/captures-14c/<ID>-<compte>.png` (par exemple `ORG-03-orga.demo.png`), en
  pleine page. Attends le réseau au repos et un sélecteur de contenu stable ; ne capture jamais un état de chargement.
- Le parcours ne fait **aucune** écriture : lecture seule, aucune action de dialogue confirmée.
- Le dossier de sortie se règle par `BO_CAPTURES_DIR` (défaut : le chemin ci-dessus), pour qu'une exécution d'essai
  n'écrase pas le dossier commité.

## Subtask T048 — Dossier de relecture

- `docs/maquettes-backoffice-v2/captures-14c/index.md`, tableau par profil : identifiant, titre, capture (lien
  relatif), PNG de référence (`../png/<ID>.png`), et une colonne « écarts visibles » laissée vide pour la personne qui
  relit.
- En tête : date, commit, comptes utilisés, rappel que les données diffèrent des maquettes (pas de comparaison au
  pixel), et la capture du thème Keycloak de WP10.
- Si l'orchestrateur n'a pas encore lancé T047, l'index est quand même écrit, avec des liens vers des fichiers à venir,
  et une phrase d'état en tête : « captures non encore produites ».

## Subtask T049 — Contrôles de fin

Lance-les dans la lane et colle les résultats (codes de sortie) dans la note :

1. `grep -rnE "(slate|blue|amber|indigo|gray|zinc)-[0-9]{2,3}|#[0-9A-Fa-f]{6}\b" apps/back-office/src --include=*.tsx --include=*.ts`
   doit être vide, hors `icons/` et commentaires (interfaces §0.2). Liste les exceptions justifiées.
2. `grep -rn "style={" apps/back-office/src` vide (CSP).
3. `git diff feat/back-office-maquettes-v2~N -- apps/back-office/src/server apps/back-office/src/middleware.ts packages/contracts`
   vide depuis le début de la mission : relais, sessions, CSP, middleware et contrat inchangés (C-001, C-004). La base
   exacte est fournie par l'orchestrateur, c'est le commit du plan.
4. `typecheck`, `jest` (back-office complet), `eslint` et `npm --workspace @cashless/back-office run build`.
5. `package.json` et `package-lock.json` : aucune dépendance ajoutée (C-002). Seule la ligne `gen:screen-map` est
   permise.

## Subtask T050 — Consignation

- `docs/DECISIONS_ADR.md` : un ADR suivant le dernier numéro, « Back-office : apparence des maquettes PC v2 (mission
  14c) ». Il consigne :
  - maquettes non normatives, sous la règle de priorité ;
  - carte des écrans comme source unique de la barre ;
  - entrées grisées sans valeur de contrôle (C-005) ;
  - suffixe FCFA gardé contre le « F » des maquettes (décision du porteur du 06/12/2026, ADR-275) ;
  - icônes et polices recopiées, sans dépendance ;
  - thème Keycloak limité à l'apparence et appliqué au partagé par le porteur ;
  - coque « Personnel ».

  Ajoute la ligne d'index en tête du fichier, comme pour les autres ADR.
- `docs/POINTS_OUVERTS.md` : un point ouvert suivant le dernier numéro pour chaque reste réel :
  - captures à relire par une personne (NFR-001), si ce n'est pas encore fait ;
  - thème à appliquer au Keycloak partagé (porteur) ;
  - **fichiers à faire relire par une personne** : `tools/keycloak/themes/cashless/login/template.ftl` et
    `tools/keycloak/realm-cashless.json` (règle 4) ;
  - pastilles de nombre absentes (aucune opération de compteur) ;
  - contraste de `ink3` si WP01 l'a signalé ;
  - tout écart remonté par une note de lot.

  Chaque point indique la mission qui le lève, ou « décision du porteur ».
- Aucun écart qui affaiblit la sécurité n'est attendu. S'il en apparaît un dans une note de lot, **arrête-toi** et
  remonte-le à l'orchestrateur : règle 1, à soumettre au porteur avant d'être consigné.

## Definition of Done

- `captures.spec.ts` compile (`npx tsc --noEmit -p apps/back-office`) et est listé par `npx playwright test --list`.
- `index.md` est écrit ; les contrôles T049 sont passés, ou leurs échecs sont décrits avec leur sortie.
- ADR et points ouverts écrits, numérotés à la suite, avec leurs lignes d'index.

## Ce que le relecteur doit casser

- Un parcours qui écrit quelque chose (bouton de confirmation cliqué) ou qui écrase le dossier commité par défaut.
- Un contrôle T049 déclaré vert sans sortie collée, ou lu par `| tail` sans le code de sortie.
- Un ADR qui présente les maquettes comme normatives, ou qui oublie la décision FCFA.
- Un fichier sensible non listé pour la relecture humaine.
