---
work_package_id: WP12
title: Menus, parcours de démonstration, vérification Keycloak, passation
dependencies: [WP03, WP05, WP06, WP07, WP08, WP09, WP10, WP11]
requirement_refs:
- FR-018
- NFR-004
- NFR-005
- SC-001
- SC-002
- SC-003
- SC-004
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
subtasks: [T044, T045, T046, T047]
phase: Phase 3 - Démonstration et consignation
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
authoritative_surface: apps/back-office/e2e/
create_intent:
- apps/back-office/e2e/demo/ecritures.spec.ts
- apps/back-office/e2e/demo/ecritures-support.ts
- apps/back-office/test/ui/shell/nav-ecritures.test.tsx
- docs/passation-bo14b/note-equipes.md
owned_files:
- apps/back-office/src/lib/nav.ts
- apps/back-office/src/app/[locale]/(staff)/shell/**
- apps/back-office/e2e/**
- apps/back-office/test/ui/shell/**
- tools/keycloak/**
- docs/passation-bo14b/note-equipes.md
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---

# Work Package Prompt: WP12 — Menus, démonstration, passation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §2 (réauthentification), §4 et §5 (pages) ; `<M>/quickstart.md` ;
- `<M>/spec.md` : FR-018, NFR-001 à NFR-006, SC-001 à SC-005, scénarios de US1 à US6 ;
- `<M>/contracts/session.md` (réauthentification, 12 h) ;
- code à étendre : `<A>/src/lib/nav.ts`, `<A>/src/i18n/common.{fr,en}.json` (clés `nav.*` : **WP04 possède
  `src/i18n/**`**, voir ci-dessous), `<A>/e2e/demo/{parcours.spec.ts,support.ts}`, `<A>/e2e/socle.spec.ts`,
  `<A>/playwright.config.ts`, `tools/keycloak/{README.md,realm-cashless.json}`, `docs/passation-bo/note-equipes.md`
  (modèle de la note du premier lot), `tools/export/files/DONNEES-DEMO.md` (comptes et identifiants de démo).

## Objective

Rendre les nouveaux écrans atteignables par les menus, prouver sur Keycloak et l'API partagée réels que les cinq
familles d'écritures et la réauthentification fonctionnent, vérifier que Keycloak de démonstration renvoie `auth_time`
avec `max_age`, et rédiger la note de passation aux équipes. C'est le dernier lot : il ne corrige pas le code des
autres lots, il consigne ce qui ne va pas.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP03, WP05 à WP11 :
  `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline --no-audit --no-fund`
  dans la lane (une fois). Aucun `git checkout`/`switch`/`stash` dans le checkout principal.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission back-office-ecritures-01M90MS5`.

## Règles du lot

- Les écritures de la démonstration passent par l'**interface** (Playwright) : aucune écriture directe en base, aucun
  appel à l'API hors du relais, aucun outil tiers (SC-003).
- Les données de démonstration viennent **de l'API seulement** (création par les écrans eux-mêmes ou par les routes
  publiques du contrat avec des comptes de démo) ; jamais d'`INSERT` dans la base de l'API.
- Aucun contournement de sécurité côté serveur en production : pas de variable qui raccourcit la fenêtre de 5 min ou
  désactive `REAUTH_REQUIRED` dans le code livré (`REAUTH_MAX_AGE_SECONDS = 300` est une constante, `interfaces.md` §2).
- Les mots de passe de démo viennent de `BO_E2E_PASSWORD_<IDENTIFIANT>` (jamais écrits dans le dépôt) ; captures
  hors du dépôt (`BO_E2E_CAPTURES`).
- Aucune modification d'un fichier d'un autre lot : un défaut constaté se signale dans la note, il ne se corrige pas.

## Subtask T044 — Menus des nouveaux écrans

- **But** : trois entrées de menu : `media` (`/{l}/media`, op `listMedia`), `config` (`/{l}/config`, op
  `listOperatorConfigVersions`… voir ci-dessous), `psp` (`/{l}/psp`, op `listPspConfigurations`).
- **Fichiers** : `src/lib/nav.ts` (entrées ajoutées à `NAV`), `test/ui/shell/nav-ecritures.test.tsx`.
- **Condition d'affichage** : une entrée par `NavEntry.op` ; pour `config`, trois niveaux existent
  (`listPlatformConfigVersions`, `listOperatorConfigVersions`, `listOrganizerConfigVersions`) mais `NavEntry` n'a
  qu'une opération : choisir `listOrganizerConfigVersions` ou étendre minimalement `NavEntry` (`ops` : l'entrée est
  visible si l'une est permise) ; **signaler le choix dans la note**, ne pas élargir au-delà. Les rôles viennent de
  `OPERATION_ROLES` (`x-roles`), jamais recopiés.
- **Libellés** : clés `nav.media`, `nav.config`, `nav.psp` dans `src/i18n/common.{fr,en}.json`. Ces fichiers sont à
  WP04 (§6) : **vérifier d'abord** si WP04 les a ajoutées ; si elles manquent, ne pas éditer le fichier : le signaler
  au porteur (hors liste de propriété) et employer le texte de repli de `nav.ts` seulement s'il existe déjà un mécanisme.
- **Validation** : test de menu par rôle (`PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `SUPERVISOR`,
  `CASHIER`, aucun rôle) : chaque entrée apparaît exactement pour les rôles de son opération ; `i18n-keys` vert.

## Subtask T045 — Parcours Playwright : cinq familles et réauthentification

- **Fichiers** : `e2e/demo/ecritures.spec.ts`, `e2e/demo/ecritures-support.ts` (aides propres au lot ; réutiliser
  `support.ts` du premier lot sans le modifier si possible : il est dans `e2e/**`, donc permis, mais l'étendre
  seulement par ajout).
- **Prérequis** : API partagée et Keycloak démarrés (note 5b/13 de `passation-bo`), base `cashless_bo` créée
  (`npm run db:create` puis `npm run db:migrate`), back-office lancé avec `BO_SESSION_STORE=pg` et les clés de session
  de démo locales (jamais `memory` : le parcours prouve aussi le redémarrage, NFR-006, si le temps le permet).
- **Parcours** (chaque étape affirme un résultat visible **et** l'absence de jeton lisible : réutiliser
  `expectNoTokenInBrowser` / `watchTokens` du premier lot) :
  1. **Décision** (US1, SC-001, SC-002) : A (superviseur) crée une demande à deux (par exemple réintégration d'un
     bracelet), B se connecte dans un autre contexte de navigateur et l'approuve en moins d'une minute ; A ne voit
     aucune action de décision sur sa propre demande.
  2. **Terminal** (US2) : suspendre, réactiver, puis révoquer avec avertissement et motif ≥ 10 caractères.
  3. **Bracelet** (US2) : déclarer perdu puis récupérer ; liste noire puis demande de réintégration.
  4. **Identification** (US3) : identifier depuis la vue portefeuille ; demander la révocation (demande à deux).
  5. **Configuration et PSP** (US4) : modifier un réglage, aperçu, publier ; valeur hors bornes refusée en face de la
     clé ; brouillon PSP puis demande d'activation.
  6. **Relevé** (US5) : importer un CSV de démonstration (fichier dans `e2e/demo/files/`, sans donnée réelle),
     rattacher une ligne à une transaction.
  7. **NFR-002** : pour **au moins une écriture par famille**, rejouer l'action avec un rôle qui n'a pas le droit :
     bouton absent à l'écran **et** refus de l'API prouvé par un appel du relais (`403`) depuis le contexte de test.
  8. **Réauthentification** (US6, SC-004) : voir ci-dessous.
- **Réauthentification après plus de 5 min** : le contrat serveur ne se règle pas. Méthode retenue, par ordre de
  préférence, à **documenter dans la note** : (a) dans la base **locale** `cashless_bo` des tests, reculer de 6 min
  `staff_session.auth_time` de la session du test (la ligne est repérée par le SHA-256 de l'identifiant du cookie `bo_sid`
  lu par Playwright), avec le rôle propriétaire local, jamais en production ; (b) à défaut, attendre réellement 5 min
  5 s dans un test marqué lent. Puis : l'écriture ouvre la fenêtre de réauthentification (`prompt=login`), la personne se
  reconnecte, **l'action reprend avec les mêmes données**, une seule écriture est faite ; un `sub` différent ferme la
  session ; une session de plus de 12 h est fermée (même technique, `created_at`).
- **Mesure NFR-005** : durée de chaque écriture (hors réauthentification) relevée avec `measures`/`writeMeasures` ;
  95 % sous 2 s ; écrire les mesures dans la note (hors du dépôt pour les captures).
- Aucune étape n'est évitée : une donnée absente fait échouer l'assertion et se lit dans la note.

## Subtask T046 — Vérification de Keycloak et données de démonstration

- **`auth_time` avec `max_age`** : vérifier sur le Keycloak de démonstration (`tools/keycloak/`, `http://localhost:8180`)
  qu'une autorisation avec `prompt=login&max_age=300` renvoie un jeton d'identité portant `auth_time` récent
  (`tools/keycloak/verifier-jeton.sh` comme modèle, sans afficher de jeton). Si `auth_time` manque ou si `max_age`
  est ignoré, ne **pas** assouplir le back-office (refus obligatoire quand `auth_time` manque) : corriger
  `tools/keycloak/realm-cashless.json` (seul fichier de ce chemin permis) et le consigner. Un réglage qui affaiblit la
  sécurité (durée de session, politique de mot de passe) est un écart : le soumettre au porteur avant de le coder.
- **Données** : lister dans la note les identifiants de démonstration utilisés (`DONNEES-DEMO.md`) et comment
  régénérer les données **par l'API**. Aucune donnée personnelle réelle dans le dépôt, les captures ni le CSV de démo.
- **Validation** : un script ou un test d'aide qui contrôle la présence de `auth_time` et échoue sinon, documenté.

## Subtask T047 — Fiche de passation et note aux équipes

- **Fichier** : `docs/passation-bo14b/note-equipes.md` (nouveau ; **seul** fichier de ce dossier possédé : la fiche
  commune et `scripts/` appartiennent à l'orchestrateur). Modèle : `docs/passation-bo/note-equipes.md`.
- **Contenu** : ce que le second lot ajoute (cinq familles, réauthentification 5 min, session 12 h, 20 connexions par
  adresse, sessions en PostgreSQL, CSP à nonce) ; variables d'environnement (`BO_SESSION_STORE`,
  `BO_SESSION_DATABASE_URL`, `BO_SESSION_KEYS`, `BO_TRUSTED_PROXY_HOPS`) et ce qui fait refuser le démarrage en
  production ; comment lancer le parcours (`BO_E2E_*`) ; limites connues (révocation d'identification : identifiant non
  listé, §WP08 ; hypothèses de statut des bracelets, §WP07) ; fichiers à faire relire par une personne (cryptographie des
  jetons de session, droits de la base `cashless_bo`, garde de réauthentification : règle 4 du projet).
- **Validation** : chaque affirmation de la note est vérifiable (commande, test, fichier) ; aucune donnée secrète.

## Points de sécurité

- Le parcours ne sert **jamais** de porte dérobée : aucun interrupteur de production, aucun faux gardé (règle 2).
- Aucun jeton, mot de passe ni donnée de pièce dans les captures, les mesures, la note ou la console du test.
- Le recul d'`auth_time` en base n'a lieu que sur la base locale de test ; le script refuse de tourner si
  `BO_ENV=production` ou si l'URL de base n'est pas locale.
- La note signale tout écart de sécurité rencontré (règle 1) sans le coder.

## Tests ciblés

Dans `apps/back-office` : `npx jest test/ui/shell` (menus, `i18n-keys`) ; le parcours Playwright se lance **une fois**
(`npx playwright test e2e/demo/ecritures.spec.ts`, avec `BO_E2E_CHANNEL=chrome` si besoin) quand tous les lots sont
fusionnés dans la lane ; ne pas relancer en boucle. Les tests Jest du second lot sont lancés par lot ; la batterie
complète l'est une fois avant la PR, par l'orchestrateur.

## Definition of Done

- Menus visibles exactement selon `x-roles`, FR et EN complets (NFR-004) ; test de menus vert.
- Parcours Playwright : cinq familles, NFR-002 sur une écriture par famille, réauthentification et reprise, 12 h ;
  mesures NFR-005 consignées ; aucun jeton lisible dans le navigateur.
- Vérification `auth_time` + `max_age` faite et consignée ; `docs/passation-bo14b/note-equipes.md` écrite.
- Aucun fichier hors `owned_files` modifié ; défauts constatés listés dans la note du lot, pas corrigés ici.

## Ce que le relecteur doit casser

- Relancer le parcours avec un rôle sans droit : le bouton absent masque-t-il vraiment un refus de l'API (NFR-002) ?
- Rejouer une écriture avec une authentification de plus de 5 min : `401 REAUTH_REQUIRED` sans appel à l'API ? Une
  seule écriture après reprise ? Même clé d'idempotence ?
- Un jeton dans `document.cookie`, le stockage, une réponse du relais, un `postMessage`, une capture.
- Une donnée créée autrement que par l'API ou l'interface ; un mot de passe de démo dans le dépôt.
- Un menu visible pour un rôle sans droit ; clé `nav.*` manquante en EN.
- Une note qui promet plus que ce que le test prouve (SC-001 à SC-004).
