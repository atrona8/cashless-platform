---
work_package_id: WP10
title: Thème Keycloak des pages de connexion
dependencies: []
requirement_refs:
- FR-014
- FR-015
- NFR-003
- C-007
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: 5f5b6672254ac2f4e5c99f5afd28b215ed1bf5bf
created_at: '2026-12-06T15:56:36.682586+00:00'
subtasks: [T042, T043, T044, T045, T046]
phase: Phase 1 - Socle
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/keycloak/
create_intent:
- tools/keycloak/themes/cashless/login/theme.properties
- tools/keycloak/themes/cashless/login/template.ftl
- tools/keycloak/themes/cashless/login/resources/css/cashless.css
- tools/keycloak/themes/cashless/login/messages/messages_fr.properties
- tools/keycloak/themes/cashless/login/messages/messages_en.properties
- tools/keycloak/verifier-theme.sh
execution_mode: code_change
model: sonnet
owned_files:
- tools/keycloak/themes/**
- tools/keycloak/docker-compose.yml
- tools/keycloak/realm-cashless.json
- tools/keycloak/README.md
- tools/keycloak/verifier-theme.sh
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP10 — Thème Keycloak

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/contracts/keycloak-theme.md` (**fait foi** : permis, interdit, invariants) ; `<M>/research.md` R-09 ;
  `<M>/spec.md` : US5, FR-014, FR-015, NFR-003, C-007 ;
- PNG `docs/maquettes-backoffice-v2/png/COM-01.png` (connexion en deux panneaux) et `COM-02.png` (activation) ;
  `docs/maquettes-backoffice-v2/html/COM-01.html` et `styles.css` (`.login`, grep `login`) ; polices
  `docs/maquettes-backoffice-v2/html/fonts/` ;
- `tools/keycloak/{docker-compose.yml,README.md,realm-cashless.json}` (ce dernier en extrait : clés de premier niveau) ;
- `apps/back-office/e2e/demo/support.ts`, fonction `login` (identifiants `#username`, `#password`, `#kc-login`).

## Objective

Donner aux pages servies par Keycloak (connexion COM-01, définition du mot de passe d'un invité COM-02, code à usage
unique, erreurs) l'apparence des maquettes, **en ne changeant que l'apparence** : parent `keycloak.v2`, mise en page
générale et CSS surchargées, formulaires du parent intacts, royaume inchangé à part `loginTheme`. Le thème est livré
dans `tools/keycloak` et vérifié sur une instance **jetable**. Le porteur l'applique lui-même au Keycloak partagé
(décision DM-01M95YFKZ3Z4N4DEV480M5R7GM).

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Aucune dépendance : le lot peut démarrer tout de suite.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Interdits absolus

- **Ne jamais toucher** à l'instance partagée : `exports/keycloak`, conteneur `cashless-keycloak`, port 8180. Pas de
  `docker stop`, `restart`, `rm` ni `compose down` sur elle, et jamais de `pkill`. Avant tout `docker`, vérifie le nom
  du conteneur visé.
- Aucun gabarit de formulaire surchargé (`login.ftl`, `login-otp.ftl`, `login-update-password.ftl`,
  `login-reset-password.ftl`, `register.ftl`…), aucun `<script>`, aucune URL absolue vers une autre origine.

## Subtask T042 — Squelette

- `tools/keycloak/themes/cashless/login/theme.properties` :
  - `parent=keycloak.v2` ;
  - `import=common/keycloak` si le parent l'exige (vérifie dans l'image `26.8.2` :
    `docker run --rm --entrypoint ls quay.io/keycloak/keycloak:26.8.2 /opt/keycloak/lib/lib/main` puis le jar des
    thèmes, ou la documentation 26.x) ;
  - `styles=` avec les feuilles du parent, suivies de `css/cashless.css` ;
  - `locales=fr,en`.
- `messages/messages_fr.properties` et `messages_en.properties` : **libellés seulement**. Par exemple le titre
  « Connexion au back-office », l'accroche du panneau de marque, et les libellés de COM-01 et COM-02 que le parent
  permet de surcharger. Aucune clé de message d'erreur de sécurité n'est vidée.

## Subtask T043 — `template.ftl`

- Recopie `template.ftl` du parent `keycloak.v2` de l'image `26.8.2` (extrais-le du jar des thèmes dans un dossier
  temporaire du scratchpad, jamais dans le dépôt), puis modifie **seulement la mise en page** :
  - panneau de marque à gauche (fond `#121214`, marque dorée, accroche) ;
  - panneau de formulaire à droite.
- Doivent rester présents et inchangés :
  - le bloc d'affichage des messages (`message.summary`, avec son type) ;
  - `<#nested "form">` ;
  - `<#nested "info">` ;
  - le sélecteur de langue du parent ;
  - `<#nested "socialProviders">` s'il existe ;
  - le lien « Essayer une autre méthode » (`auth.showTryAnotherWayLink`) ;
  - les attributs `lang` et `dir` ;
  - les inclusions de feuilles et de scripts du parent (`properties.scripts` : on n'en ajoute pas, on n'en retire pas).
- Ajoute en tête du fichier un commentaire : source (version, chemin), date, liste des modifications. Il sert à la
  relecture humaine (contrat, « Relecture humaine »).

## Subtask T044 — CSS et polices

- `resources/css/cashless.css` : variables des maquettes (couleurs, rayons), deux panneaux, champs de 36 px à bord
  `#CFCFD4`, bouton principal `#121214`, liens `#45454D`, erreurs `#B3261E` sur `#FBE9E7`. Les sélecteurs visent les
  classes produites par le parent : vérifie-les sur la page rendue, ne les invente pas.
- `resources/fonts/` : copie des woff2 Public Sans (400 à 700) et Outfit (600, 700), avec `OFL.txt`. Elles sont
  déclarées en `@font-face` avec des URL **relatives** (`../fonts/...`).
- Aucun `@import` d'une URL externe.

## Subtask T045 — Montage, royaume, procédure

- `docker-compose.yml` : ajoute le volume `./themes/cashless:/opt/keycloak/themes/cashless:ro`. Rien d'autre ne change
  (image, port, variables).
- `realm-cashless.json` : ajoute **seulement** `"loginTheme": "cashless"` au premier niveau. Le diff du fichier doit
  tenir en une ligne (contrat, invariant 3).
- `README.md` : section « Thème de connexion (mission 14c) » :
  - ce que fait le thème et ce qu'il ne fait pas ;
  - procédure pour le Keycloak partagé, **à suivre par le porteur** : copier `themes/cashless` dans `exports/keycloak`,
    ajouter le volume et `loginTheme`, puis l'appliquer. Comme le royaume n'est importé qu'au premier démarrage,
    indique les deux voies : réglage « Login theme » du royaume dans la console d'administration, ou réimport.
    Préviens que le redémarrage coupe la connexion quelques dizaines de secondes ;
  - retour arrière (retirer `loginTheme`) ;
  - fichiers à faire relire par une personne : `template.ftl` et `realm-cashless.json`.

## Subtask T046 — Vérification sur une instance jetable

- `tools/keycloak/verifier-theme.sh` (bash, `set -euo pipefail`) :
  - lance un conteneur **jetable** nommé `kc-theme-14c` sur le port `127.0.0.1:8181`, avec `KC_HOSTNAME`
    `http://localhost:8181`, les mêmes variables de démo que `.env.example`, et les montages en lecture seule du royaume
    et du thème ;
  - attend la santé, puis récupère `GET /realms/cashless/protocol/openid-connect/auth?client_id=cashless-back-office&response_type=code&scope=openid&redirect_uri=…`
    (`redirect_uri` déclarée dans le royaume) ;
  - vérifie :
    (a) la présence de `id="username"`, `id="password"` et `id="kc-login"` ;
    (b) que toutes les URL `href=` et `src=` du document sont relatives ou commencent par `http://localhost:8181` ;
    (c) que la feuille `cashless.css` est référencée ;
    (d) aucun `<script` en ligne ajouté par le thème (compare au parent si possible, sinon compte les scripts) ;
  - supprime **toujours** le conteneur à la fin (`trap`), et uniquement lui.
- Lance-le une fois et colle la sortie dans la note du lot. Si Docker n'est pas disponible dans ta session, dis-le :
  l'orchestrateur le lancera.
- Contrôle visuel : capture d'écran de la page de connexion de l'instance jetable (Playwright `npx playwright
  screenshot`, ou à défaut une description) placée dans
  `docs/maquettes-backoffice-v2/captures-14c/keycloak-COM-01.png`. Ce dossier appartient à WP11 : laisse le fichier
  dans ta note avec son chemin, et l'orchestrateur le déplacera.

## Points de sécurité

- C'est la page qui reçoit les mots de passe. Le thème ne doit ni changer la cible du formulaire, ni retirer un champ
  caché, ni retirer un message d'erreur, ni charger une ressource extérieure (NFR-003). Le parent reste responsable de
  tout le comportement.
- **Relecture humaine** : `template.ftl` et le diff de `realm-cashless.json` sont signalés au porteur (règle 4 du
  13/10/2026). Note-le dans ta note du lot.

## Definition of Done

- `verifier-theme.sh` passe sur l'instance jetable, ou son lancement est délégué et dit clairement.
- Le diff de `realm-cashless.json` tient en une ligne. Aucun gabarit de formulaire dans `themes/`.
- L'instance partagée n'a pas été touchée (`docker ps` avant et après dans la note).

## Ce que le relecteur doit casser

- Un fichier `login*.ftl` dans le thème ; un `<#nested>` du parent manquant ; le bloc des messages absent.
- Une police ou une image chargée depuis une autre origine ; un `<script>` ajouté.
- Un diff du royaume au-delà de `loginTheme`.
- Un script qui vise `cashless-keycloak` ou le port 8180.
