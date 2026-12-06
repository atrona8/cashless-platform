---
work_package_id: WP03
title: Carte des 62 écrans face au contrat
dependencies: []
requirement_refs:
- FR-016
- FR-017
- NFR-007
- C-001
- C-003
- SC-004
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: b19a3fe8e33bcf74cddb149b7fd5a2d1af890220
created_at: '2026-12-06T15:55:56.720405+00:00'
subtasks: [T012, T013, T014, T015, T016]
phase: Phase 1 - Socle
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/nav/
create_intent:
- apps/back-office/src/lib/nav/screen-map.json
- apps/back-office/src/lib/nav/screen-map.ts
- apps/back-office/scripts/gen-screen-map-md.mjs
- docs/maquettes-backoffice-v2/carte-ecrans.md
- apps/back-office/test/ui/nav/screen-map.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/lib/nav/screen-map.json
- apps/back-office/src/lib/nav/screen-map.ts
- apps/back-office/scripts/gen-screen-map-md.mjs
- docs/maquettes-backoffice-v2/carte-ecrans.md
- apps/back-office/test/ui/nav/screen-map.test.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — Carte des écrans

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §5 et §8 ; `<M>/contracts/screen-map.schema.json` ; `<M>/data-model.md` « ScreenMapEntry » ;
  `<M>/research.md` R-08 ; `<M>/spec.md` : US6, FR-016, FR-017, NFR-007, C-001, C-003 ;
- `docs/maquettes-backoffice-v2/screens.json` : champs `id`, `profil`, `titre`, `objectif`, `url`, `acces`,
  `actions`. Ne lis pas tout ligne à ligne : extrais avec un script `python3 -I` ou `node` ;
- `docs/maquettes-backoffice-v2/GUIDE_IA_CODAGE.md` §3, tableau « Barre latérale par profil » ;
- `<A>/src/generated/operation-roles.ts` (liste des `OperationId`), `<A>/src/lib/nav.ts` (entrées actuelles) ;
- l'arborescence `<A>/src/app/[locale]/(staff)/` et, pour chaque page, les opérations qu'elle appelle. Cherche les
  noms d'opération dans `<A>/src/features/**`, par exemple avec `grep -rhoE "'(list|get|search)[A-Za-z]+'"`.

## Objective

Classer les 62 écrans des maquettes face au contrat et au back-office actuel (`servi`, `partiel` ou `manquant`), dans
un fichier JSON qui devient la **source unique** de la barre latérale (FR-017), puis générer une carte lisible pour le
porteur. Ce lot n'écrit aucune interface : c'est le livrable annexe de la mission, et le point de départ des missions
suivantes.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Aucune dépendance : le lot peut démarrer en même temps que
  WP01.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T012 — Classer les 62 écrans

Pour chaque écran de `screens.json` :

- `route` : la page actuelle qui le sert (motif `/[locale]/events/[eventId]`), sinon `null`. **Garde les routes
  actuelles** : les URL des maquettes sont des propositions (C-003).
- `operations` : les `OperationId` que la page **appelle déjà**. Pour un écran manquant, les opérations du contrat qui
  le serviraient si elles existent ; sinon une liste vide, et le manque est nommé.
- `classement` :
  - `servi` : la page affiche l'essentiel des données et des actions de l'écran avec des opérations du contrat ;
  - `partiel` : la page existe mais une partie manque (données, actions, onglets) ;
  - `manquant` : aucune page.

  En cas de doute entre `servi` et `partiel`, choisis `partiel`.
- `manques` : obligatoires pour `partiel` et `manquant`. Phrases courtes, par exemple « opération absente du contrat :
  liste des commerçants » ou « action non servie : suspendre un vendeur (absente du contrat) ». Ne propose **jamais**
  de nom d'opération inventé comme s'il existait (C-001).
- `title_fr` : le `titre` des maquettes. `title_en` : traduction courte.
- Cas connus :
  - COM-01 et COM-02 sont servis par Keycloak (thème de WP10) : `partiel`, `route` à `null`, `nav` à `null`, manque
    « servi par le serveur d'identité ».
  - COM-03 est rendu par le sélecteur d'espace : `partiel`, `route` à `null`, `nav` à `null`.
  - COM-04 et COM-05 sont les approbations, servies.

## Subtask T013 — Hors maquette, groupes et ordre

- Les pages servies sans équivalent dans les maquettes reçoivent une entrée `BO-01`, `BO-02`… avec
  `hors_maquette: true`, `classement` `servi` et `manques` vide. Exemples : modèles de téléphone, recherche par
  téléphone ou bracelet, configuration à trois niveaux, PSP, bracelets s'ils ne correspondent à aucun écran
  ORG-13 ou SUP-06.
- `nav` : place dans la barre selon GUIDE §3 :
  - `group` vaut `main`, `event`, `control` ou `staff` (interfaces §5) ;
  - `order` est un entier croissant dans le groupe ;
  - `profiles` liste les coques où l'entrée apparaît.

  Les écrans de détail, les fenêtres et les écrans d'un seul objet ont `nav: null`.
- Les entrées `BO-xx` vont dans le groupe le plus proche des profils qui ont aujourd'hui accès à la page. Calcule-le
  avec `x-roles` de l'opération, par `OPERATION_ROLES`. La coque `STAFF` reçoit les entrées servies permises à
  `CASHIER` ou `PERSONALIZER`.
- **Invariant FR-004** : chaque entrée de l'ancien `NAV` (`<A>/src/lib/nav.ts` : events, anomalies, search, devices,
  phoneModels, approvals, media, config, psp) et le tableau de bord correspondent à au moins une entrée de la carte
  avec une `route` égale et `nav` non nul, présente dans la coque de chaque profil dont un rôle peut appeler son
  opération.

## Subtask T014 — `screen-map.ts`

- `import data from './screen-map.json'` (la résolution JSON est déjà permise par `tsconfig` ; vérifie-le). Exporte
  les types `ScreenMapEntry` et `NavPlacement` d'après le schéma, `SCREEN_MAP` (lecture seule) et `findByRoute`.
- `findByRoute(path)` : `path` est sans la locale (`/events/16f8…`). Le motif `/[locale]` est retiré de `route`, et
  `[param]` correspond à un segment non vide. Si plusieurs entrées correspondent, la plus spécifique gagne : le plus
  grand nombre de segments littéraux. Une entrée `nav: null` peut être trouvée ; c'est WP04 qui remonte à l'entrée de
  barre parente, par préfixe.
- `operations` est typé `OperationId[]`. Une opération inconnue est une erreur de compilation ou de test.

## Subtask T015 — Carte lisible

- `<A>/scripts/gen-screen-map-md.mjs` (Node, sans dépendance) lit le JSON et écrit
  `docs/maquettes-backoffice-v2/carte-ecrans.md` :
  - en-tête : source, date et rappel « non normatif » ;
  - un tableau par profil : identifiant, titre, classement, route actuelle, opérations, manques ;
  - une section « Hors maquette » ;
  - une synthèse chiffrée : servis, partiels, manquants, par profil ;
  - une liste dédoublonnée des « opérations ou données absentes du contrat », la plus utile pour découper les missions
    suivantes.
- Ajoute `"gen:screen-map": "node scripts/gen-screen-map-md.mjs"` dans `<A>/package.json` (retouche permise,
  interfaces §8). Génère le fichier et commite-le.

## Subtask T016 — Tests

`<A>/test/ui/nav/screen-map.test.ts` :

- les 62 identifiants de `screens.json` sont présents une fois chacun, et aucun autre identifiant `COM`, `PLT`, `OPE`,
  `ORG`, `SUP` ou `MCH` n'existe (lis `screens.json` depuis `docs/` par `fs`, chemin relatif à la racine du dépôt) ;
- conformité au schéma : écris une validation légère à la main pour les champs obligatoires, les énumérations,
  `manques` non vide hors `servi` et `route` nulle pour `manquant`, sans ajouter de dépendance ;
- chaque `route` non nulle correspond à un `page.tsx` existant sous `src/app/` ;
- chaque `operations[i]` existe dans `OPERATION_ROLES` ;
- l'invariant FR-004 de T013, en dur dans le test : liste des anciennes entrées (clé, route, opération) ;
- `carte-ecrans.md` est à jour : le script, exécuté en mémoire, produit le même contenu que le fichier commité.

## Definition of Done

- `typecheck`, `jest test/ui/nav` et `eslint` propres. `carte-ecrans.md` est généré et commité.
- Note du lot : nombre de servis, partiels et manquants ; cas de classement douteux ; contradictions repérées entre les
  maquettes et le contrat (C-008 : à signaler, pas à trancher).

## Ce que le relecteur doit casser

- Un écran classé `servi` alors qu'il manque une action ou un onglet visible dans le PNG.
- Une opération citée qui n'existe pas dans le contrat ; une route qui ne correspond à aucune page.
- Une entrée de l'ancienne barre absente de la carte, ou absente d'une coque où elle était visible.
- Un fichier Markdown non régénéré après une modification du JSON.
