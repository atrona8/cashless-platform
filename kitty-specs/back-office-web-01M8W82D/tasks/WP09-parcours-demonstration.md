---
work_package_id: WP09
title: Parcours de démonstration (Playwright) et documents
dependencies: [WP02, WP04, WP06, WP07, WP08]
requirement_refs:
- NFR-003
- NFR-005
- SC-001
- SC-002
- SC-003
- SC-004
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
subtasks: [T046, T047, T048, T049]
phase: Phase 4 - Démonstration
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/e2e/
create_intent:
- apps/back-office/e2e/demo/parcours.spec.ts
- apps/back-office/e2e/demo/support.ts
- docs/passation-bo/note-equipes.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/e2e/demo/**
- docs/POINTS_OUVERTS.md
- docs/08-pile-logicielle.md
- docs/passation-bo/note-equipes.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP09 — Parcours de démonstration et documents

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/quickstart.md` en entier (parcours du 04/12) ; `<M>/interfaces.md` §5, §6 ;
- `<M>/spec.md` : SC-001 à SC-004, NFR-001, NFR-003, NFR-005 ; `<M>/research.md` R-04, R-09, R-10 ;
- `tools/keycloak/README.md` (WP02) ;
- `docs/POINTS_OUVERTS.md` : en-tête, format des lignes et dernier numéro `OP-N…` (`grep -n "^| OP-N" | tail -3`) ;
- `docs/08-pile-logicielle.md` §2 ; `docs/passation-11b/note-equipes.md` (modèle de forme d'une note aux équipes).

## Objective

Prouver que le parcours du vendredi 04/12/2026 passe de bout en bout, en français et en anglais, contre Keycloak et
l'API réels (NFR-005, SC-004), avec les preuves de NFR-001 (aucun jeton côté navigateur) et une mesure de NFR-003 ; et
consigner ce que la mission laisse ouvert.

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP02, WP04,
  WP06, WP07, WP08 : `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` (toutes les lanes nécessaires) puis
  `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- **L'environnement cible** est celui de la démonstration : Keycloak (WP02) et **l'API reliée à Keycloak**. Si
  l'orchestrateur n'a pas encore redéployé l'API partagée avec Keycloak (accord du porteur), joue le parcours contre
  une API lancée depuis ta lane (port 3999, base `cashless_wp09` : `reset-db`, migrations, `seed-demo.ts`,
  `seed-staff.ts`), comme WP02 T010. **Ne touche jamais à l'API partagée.** Dis dans la note contre quelle API le
  parcours a tourné.
- Mots de passe de démo lus de l'environnement (`BO_E2E_PASSWORD_ORGA_DEMO`, etc., interfaces §6), jamais écrits dans
  le code du test.
- Un écran qui ne passe pas : ne le corrige pas dans ce lot (fichiers d'un autre lot) ; décris le défaut précisément
  (écran, étape, attendu, constaté, capture) dans la note : l'orchestrateur le renvoie au lot concerné.
- Documents : seulement les trois fichiers de `owned_files`.

## Subtask T046 — Parcours Playwright

- `e2e/demo/support.ts` : `login(page, identifiant, locale)` (remplit le formulaire Keycloak, attend le retour sur
  `/{locale}`), `logout(page)`, lecture des mots de passe depuis l'environnement (erreur claire si absent).
- `e2e/demo/parcours.spec.ts`, en série (`test.describe.configure({ mode: 'serial' })`) :
  1. **Organisatrice, FR** (`orga.demo`) : tableau de bord → menus attendus (événements, anomalies, recherche) et
     **pas** de terminaux si `x-roles` les refuse (vérifie la carte) → événements → fiche de l'événement de démo A
     (dates dans le fuseau Africa/Dakar) → ventes : « charger la suite » jusqu'à la fin si plus de 50 ventes, sinon
     constat → détail d'une vente → anomalies : classer une anomalie classable s'il en existe (sinon constat dans la
     note) → finances : relevé organisateur (solde affiché), soldes restants, caisses, export comptable téléchargé
     (`page.waitForEvent('download')`, fichier non vide).
  2. **Prestataire, EN** (`presta.demo`) : interface en anglais (aucune clé brute visible : recherche d'un motif
     `^[a-z]+(\.[a-zA-Z]+)+$` dans le texte visible) → terminaux (badge NFC si présent) → modèles de téléphone →
     recherche d'un bracelet de `DONNEES-DEMO.md` par code imprimé → recherche d'un client par numéro de démo
     (numéro masqué affiché ; l'URL ne contient pas le numéro) → demandes en attente → relevé prestataire.
  3. **Sans rôle** (`sansrole.demo`) : écran « aucun accès », aucun menu métier.
  4. **Accès direct refusé** : `superviseur.demo` ouvre `/fr/finance/<event>?tab=statement` → « accès refusé ».
  5. **Le serveur juge** (NFR-002, analyse E1) : pour chaque profil connecté, un appel direct depuis la page
     (`page.request.get('/api/bff/<op>?…')`, cookie de session) à une opération hors de ses rôles rend **`403` de
     l'API** (corps `problem+json` de l'API, pas une réponse propre du relais) : `superviseur.demo` →
     `getPartyStatement` (`party_kind=ORGANIZER`), `presta.demo` → `listCashSessions`. Assertion sur le statut et
     sur `code`. `ORGANIZER_ADMIN` est admis par les 24 opérations : pour `orga.demo`, vérifie plutôt qu'un objet
     d'un autre prestataire (événement B de `seed-demo.ts`, `demoId('event:B')`) rend `404` de l'API (`getEvent`).
  6. **Déconnexion** : retour à la page de connexion Keycloak ; `/fr/events` redirige vers la connexion.

## Subtask T047 — Preuves NFR-001 et NFR-003

- NFR-001, dans le parcours : après connexion, `page.evaluate(() => document.cookie)` ne contient pas `bo_sid` ;
  `localStorage` et `sessionStorage` vides de tout jeton (aucune valeur qui ressemble à un JWT `eyJ…`) ; écoute
  `page.on('response')` : aucune réponse vers le navigateur ne contient `eyJ` dans ses en-têtes ou son corps JSON
  (hors pages Keycloak elles-mêmes, domaine `localhost:8180`) ; le cookie `__Host-bo_sid` (via
  `context.cookies()`) est `httpOnly`, `secure`, `sameSite: 'Lax'`.
- NFR-003 : mesurer, pour chaque écran de liste du parcours, le temps entre la navigation et l'apparition de la
  première ligne (`performance.now()` ou horodatage Playwright) ; écrire les mesures dans la note du lot
  (95 % < 2 s visé sur l'API partagée ; contre une API locale, l'indiquer).

## Subtask T048 — Documents

- `docs/POINTS_OUVERTS.md` : deux lignes nouvelles (numéros suivants, format existant), **limites d'exploitation, pas
  des écarts de sécurité** :
  - sessions du back-office en mémoire d'une seule instance (redémarrage = déconnexion de tous ; pas de répartition de
    charge) ; à remplacer par un magasin partagé avant la production ; ne bloque pas la démonstration, bloque une
    production à plusieurs instances ; mission qui le lève : à décider (second lot du back-office ou mission 13) ;
  - Keycloak de démonstration en mode développement (HTTP local, base H2, secrets publics, refusés en production par
    l'API et le back-office) ; mise en production (TLS, base, sauvegarde, comptes) à planifier avec l'hébergement ;
    bloque la production.
  - Si le parcours a révélé une donnée de démo manquante (versements, caisse close…), une ligne de plus.
- `docs/08-pile-logicielle.md` §2 : statut « en place » pour les logiciels livrés, versions exactes de WP01, et lignes
  ajoutées : `openid-client` (décision `01M8W8BV58D68BYM1B1D5T8HGT`), Jest + Testing Library + Playwright
  (`01M8W8C2SEYH7A03GQFFYFYDZF`), Keycloak 26 (serveur d'identité, `01M8W83JNBPVS2Z6M1265C27BT`) ; shadcn « copié,
  sans Radix ».
- `docs/passation-bo/note-equipes.md` (forme de la note 11b, courte) : lancer la démonstration (Keycloak, API reliée,
  `seed-staff.ts`, back-office), identifiants de démo (renvoi au README de Keycloak), ce que le premier lot montre et
  ne montre pas, opérations relayées (renvoi à `contracts/bff-operations.md`), fichiers à faire relire par une
  personne (`src/server/auth/**`, `src/server/session/**`, `src/app/api/bff/**`, `src/server/bff/**`,
  `src/server/api-client.ts`, `tools/keycloak/realm-cashless.json`).

## Subtask T049 — Répétition et compte rendu

- Rejoue le parcours deux fois de suite (stabilité). Captures de chaque étape (`screenshot` Playwright) dans
  `<scratchpad>/wp09-implementation/captures/` (pas dans le dépôt).
- Compte rendu : environnement utilisé, résultat des deux passages, mesures NFR-003, défauts trouvés par lot, données
  de démo manquantes, ce qu'il reste à faire pour que la démonstration tourne sur l'API partagée.

## Definition of Done

- `npm run e2e -w @cashless/back-office` vert deux fois de suite sur l'environnement décrit dans la note.
- Preuves NFR-001 dans le test ; mesures NFR-003 dans la note ; trois documents à jour.

## Reviewer guidance

- Tente : un mot de passe dans le dépôt ; une preuve NFR-001 qui ne regarde que les cookies ; un parcours qui passe
  en sautant une étape (`test.skip` silencieux, `if` qui évite l'assertion) ; une ligne de points ouverts présentée
  comme écart de sécurité, ou un écart de sécurité présenté comme limite ; l'API partagée modifiée.
