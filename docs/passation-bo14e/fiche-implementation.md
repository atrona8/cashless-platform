# Fiche commune : implémentation et relecture des lots (back-office, cycle de l'événement de l'organisateur, mission 14e)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-cycle-evenement-01M96NC3`, notée `<M>` pour `<R>/kitty-specs/back-office-cycle-evenement-01M96NC3`.
  `<A>` désigne `apps/back-office`, `<D>` désigne `docs/maquettes-backoffice-v2`.
- **Branche** : planification et fusion sur `feat/back-office-evenement`, au-dessus de la 14d (`feat/back-office-prestataire`,
  PR #43). La PR vers `main` vient après la #43.
- **Nature** : écrans de l'organisateur pour le cycle de l'événement (création, vue d'ensemble, réglages, politique hors
  ligne, clôture) sur les opérations **existantes** du contrat, et libellé « Nom · identifiant abrégé » dans tout le
  back-office. Le relais est étendu de 14 opérations (WP01, liste fermée). Logique d'écriture : celle de la 14b
  (`useWrite`, réauthentification récente). Le contrat et les droits restent inchangés.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici. **Toute commande
`spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-cycle-evenement-01M96NC3
   ```
   Pour une relecture, remplace `implement` par `review`. Le prompt affiché est la source du lot. Lis aussi
   `<M>/interfaces.md` : il fait foi sur les noms, les signatures, la répartition des fichiers et les règles communes
   (§0). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-cycle-evenement-01M96NC3-lane-x`.
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave. Aucun
   `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Si ta lane dépend d'autres lanes, lance depuis `<R>` : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>`.
4. Dans la lane, lance `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance
   ajoutée** (C-003).

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Relais : 14 opérations, méthodes amont `PATCH`/`PUT`, `step` énuméré | — |
| WP02 | `ObjectLabel`, résolveur de noms, `OrganizerOnly`, textes communs | WP01 |
| WP03 | Libellés dans les écrans existants, groupe A | WP02 |
| WP04 | Libellés dans les écrans existants, groupe B | WP02 |
| WP05 | Mes événements, assistant de création, vue d'ensemble | WP02 |
| WP06 | Réglages par onglets, app festivalier | WP02 |
| WP07 | Politique hors ligne | WP02 |
| WP08 | Clôture et transitions d'état | WP02 |
| WP09 | Navigation, captures, consignation | WP03 à WP08 |

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : un écart qui affaiblit la sécurité (droit plus large, contrôle retiré, donnée ou secret
  plus exposé) est soumis au porteur **avant d'être codé**. Décris-le dans ton compte rendu avec le risque et les
  options, ne le code pas, et continue le reste.
- **Code existant** : on ne modifie ni `useWrite`, ni `WriteDialog`, ni `RequireOperation`, ni `ReauthPrompt` ; les écrans
  des missions précédentes ne changent que dans WP03 et WP04, et seulement pour l'affichage des identifiants ; on les utilise (`interfaces.md` §0.3).
- **Masquer n'est pas protéger** : on ne retire ni ne contourne aucune garde. L'API reste seule juge.
- **CSP** : aucun attribut `style`, ni en JSX ni dans les SVG. Aucune origine externe : polices et icônes sont servies
  par l'application.
- **Valeurs** : seulement les composants et jetons de la 14c (`interfaces.md` §0.7). L'or est réservé à l'action attendue et au bandeau `202`.
- **Contrat** : `packages/contracts/openapi.yaml` reste **inchangé** (C-001). Aucun appel d'API ajouté.
- **Données personnelles** : leur exposition ne change pas. Rien de plus dans une URL, un journal, la console ou le
  stockage du navigateur.
- **Fichiers** : seulement les `owned_files` du lot (`interfaces.md` §5), plus une retouche hors carte justifiée en une
  ligne dans la note. Lignes de 100 caractères au plus. Pas de `any` sans commentaire.
- **Langues** : tout texte affiché passe par `useT` ou `useCommonT`, et chaque clé existe en `fr` et en `en`. Seul
  WP02 modifie `src/i18n/common.*.json`.
- **Fichiers temporaires** : dans le scratchpad de ta session, jamais dans le dépôt.
- **Ne touche jamais** à l'API partagée du porteur (ngrok, `exports/cashless-api-main`, base `cashless-api-db-1`) ni
  au Keycloak permanent (`exports/keycloak`, conteneur `cashless-keycloak`, port 8180) : jamais de `docker compose
  down`, `stop` ou `restart` sur eux, et jamais de `pkill`. Aucun serveur laissé en marche à la fin du lot (arrêt par
  PID).

## Tests

- Par lot, seulement les tests du lot :
  `cd <lane>/apps/back-office && npx jest <chemins> --selectProjects ui --runInBand`. Les chemins viennent **avant**
  `--selectProjects`. Jamais en tâche de fond.
- WP02, WP03, WP04 et WP09 lancent en plus tout `test/ui`, parce que leurs changements touchent tous les écrans.
- WP01 : `npx jest test/server --selectProjects server --runInBand`.
- Les tests d'écran simulent le relais par `jest.mock('@/lib/api/bff-client')`.
- Une attente de test changée ne porte que sur l'apparence : sélecteur, classe, format. Justifie-la dans le message de
  commit. Ne retire aucun cas de comportement.

## Fin d'implémentation

1. Depuis la lane :
   - `npx eslint <tes fichiers>` ;
   - `npx prettier --check <tes fichiers>` ;
   - `npm run typecheck -w @cashless/back-office` (**lis le code de sortie**, ne filtre pas par `| tail`).
2. `git add <tes fichiers>`, puis `git commit -m "feat(14e-WPxx): …"`. Le message se termine par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission back-office-cycle-evenement-01M96NC3`.
4. Depuis `<R>`, avant `move-task` : `bash docs/passation-bo14e/scripts/align-lane.sh <lettre>`. Si la garde
   `kitty-specs` bloque : pas de `--force`, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission back-office-cycle-evenement-01M96NC3 --note "…"`.
   La note dit : retouches hors carte, écarts, icônes ajoutées, attentes de test changées.
6. Compte rendu final de 25 lignes au plus :
   - commits et fichiers ;
   - retouches hors carte ;
   - écarts, en précisant s'ils renforcent ou affaiblissent la sécurité ;
   - points soumis au porteur ;
   - fichiers à faire relire par une personne ;
   - preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** ce que liste la section « Ce que le relecteur doit casser » du prompt, plus :
  - un diff de logique dans un fichier à comportement ;
  - un attribut `style` ;
  - une couleur hors jetons ;
  - l'or employé comme décoration ;
  - un texte absent en anglais ;
  - une propriété de composant retirée ;
  - un fichier hors répartition non signalé ;
  - un test de comportement retiré ou affaibli ;
  - un appel d'API ajouté.
- Compare l'écran aux PNG de référence cités dans le prompt, sur la structure et les composants (pas au pixel).
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Réservation à l'organisateur** : elle ne vaut que pour les pages et actions **nouvelles** (`events/new`, réglages,
  hors ligne, clôture, bouton « Nouvel événement », liens vers ces pages). La liste `events` et la fiche
  `events/[eventId]` existantes restent accessibles aux rôles qui les ont (PLT, OPE, ORG, SUP).
- **`updateEvent`** : clés réparties par rôle, un envoi par rôle, `status` jamais envoyée (`interfaces.md` §3 bis).
- **Relais** : transmission `upstream` `PATCH`/`PUT` acceptée par le porteur (DM `01M96Q6DP6BM1B8CWQP53D31DD`) ;
  `api-client.ts` à faire relire par une personne ; `route.ts` n'exporte ni `PATCH` ni `PUT`.
- **Clôture** : étapes exécutables seulement en `SETTLING` ; le `202` de `executeEventClosingStep` est défensif.
- **Analyse, seconde passe (06/12/2026, verdict « prête », `6d9d8d9c`)** : consignes à appliquer sans modifier les lots.
  - B1 (WP09) : `apps/back-office/test/ui/shell/nav-ecritures.test.tsx` est absent de `interfaces.md` §5 et du
    `write_scope` de la lane i ; le modifier est une retouche hors carte admise, justifiée en une ligne dans la note.
  - B2 (WP06) : avec la répartition par rôle (§3 bis), l'onglet « synchronisation et terminaux » est entièrement en
    lecture seule pour l'organisateur (clés du prestataire). L'onglet app festivalier (ORG-20, FR-005) regroupe les
    clés de l'organisateur qui concernent l'app (`identity_mode`, `activation_modes`, et toute autre clé de
    l'organisateur qui la vise d'après le contrat), modifiables ; le reste de la configuration résolue de l'app en
    lecture seule. Aucune clé hors contrat.
  - B3 (WP05) : chaque carte nouvelle de la fiche d'événement passe par `can(operationId)` avant sa lecture (la fiche
    reste ouverte à PLT, OPE, SUP) ; sans droit, la carte n'est pas rendue ; un test par rôle de démonstration.
  - B4 (WP08) : `executeEventClosingStep` ne déclare pas de `422` ; ne pas le traiter comme un cas du contrat.
- **WP01 approuvé (06/12/2026)** : relais à 87 opérations, `upstream` PATCH/PUT sur 3 opérations seulement, `route.ts`
  n'exporte que GET et POST (testé), `step` validé contre `ClosingStep`. À faire relire par une personne :
  `src/server/api-client.ts`, `src/server/bff/operations.ts`, `src/server/bff/validate.ts`. Note : le commentaire de
  tête de `route.ts` (« 51 opérations ») est périmé, à corriger par WP09 (retouche hors carte admise).
- **WP02 approuvé (06/12/2026)**. Composants à utiliser par WP03 à WP08 : `ObjectLabel`, `useObjectName`,
  `OrganizerOnly` (`interfaces.md` §2). À consigner par WP09 :
  - (a) les clés de cache des noms (`['name', type, id]`, `['name','user','*list*']`) ne contiennent pas l'`operatorId` ;
    sans risque aujourd'hui (profil fixe par session, cache détruit à la déconnexion), à renforcer si un sélecteur de
    prestataire apparaît (renforcement de sécurité, OP à ouvrir).
  - (b) le cast `as BffOperationId` de `readName` masquerait une opération sortie du relais ; test à prévoir.
  À faire relire par une personne : `src/lib/names/use-object-name.ts`.
- **WP07 approuvé (07/12/2026)**. À consigner par WP09 :
  - (a) l'état « hérite / surcharge » est déduit de la réponse (`version > 0` et au moins une valeur non nulle),
    `OfflinePolicyLevelView` n'ayant pas d'indicateur ; lecture fidèle du contrat.
  - (b) la garde `event_id === eventId` du sélecteur de terminal n'est qu'un affichage ; l'API reste seule juge
    (`get/setDeviceOfflinePolicy` ne prennent que `device_id`).
  - (c) un formulaire entièrement vidé n'envoie que `version`, ce qui efface le niveau (conforme au contrat).
  - (d) tests à renforcer : absence de clés hors contrat dans le corps du `PUT`, corps du `PUT` d'un terminal.
  À faire relire par une personne : `src/features/offline-policy/level-panel.tsx`.
- **WP03 approuvé (07/12/2026)**. À consigner par WP09 comme reste de FR-013 : identifiants d'utilisateur encore
  abrégés dans des textes interpolés (`who()` du talon d'approbation, `classified_by`, `actor_id`, `approved_by` de
  l'historique média) et `provided_by` des terminaux (type de partie non établi). Les convertir demande des clés de
  texte nouvelles, hors périmètre de WP03.
- **WP05 approuvé (07/12/2026)**. Points pour WP09 :
  - (a) `useIsOrganizer()` (défini dans `features/events/event-overview.tsx`, `roles.has('ORGANIZER_ADMIN')`)
    double le critère d'`OrganizerOnly`, qui n'a pas de variante de masquage ; à mutualiser si WP09 en a besoin
    (retouche hors carte admise), sinon à consigner.
  - (b) `ConditionsCard` affiche « aucune condition » sur une réponse mal formée au lieu d'une erreur ; affichage
    seulement (l'API juge la clôture), à consigner.
  - (c) clé d'idempotence identique après un refus 4xx puis correction de la saisie : comportement de `useWrite`
    commun à tous les formulaires (signalé aussi par WP06), à consigner pour une mission ultérieure.
  - (d) ORG-02 en 2 étapes et ORG-03 sans graphique ni « À traiter » : conformes au prompt, plus simples que les PNG.
- **Clé d'idempotence après un refus 4xx (07/12/2026, constat C1 de la relecture de WP06)** : l'API enregistre tout
  refus 4xx définitif sous la clé et le rejoue (`apps/api/src/idempotency/idempotency.interceptor.ts`, `onError`) ;
  une saisie corrigée renvoyée avec la même clé reçoit un `409`. Règle pour les écrans de la 14e : nouvelle clé
  seulement après une réponse 4xx définitive, par remontage du composant porteur de `useWrite` (`key={attempt}`) ;
  jamais après `REAUTH_REQUIRED`, une 5xx, une erreur réseau ni un code non définitif. Correctifs demandés à WP05,
  WP06, WP07, WP08. À consigner par WP09 (point ouvert) : les formulaires de la 14b et des missions précédentes ont le
  même défaut ; correction à faire dans une mission ultérieure (`useWrite` ne se modifie pas ici).
- **WP06 rejeté (07/12/2026)** : C1 ci-dessus, `409` verrouillant seulement sur `CONFLICT_STATE`, option vide dans les
  `select`. À consigner : dates `slice(0,16)` / `:00Z`, décalage possible si l'API renvoie un autre fuseau que `Z`.
- **WP08 rejeté (07/12/2026)** : aperçu non remis à zéro après exécution et course aperçu / envoi (double exécution
  possible avec une nouvelle clé) ; `422` limité à la transition (B4).
- **WP06 et WP08 approuvés après correctif vérifié par l'orchestrateur (07/12/2026)** ; correctifs de clé de WP05
  (`0df1a4a68`) et WP07 (`64cd0f50d`) vérifiés. À consigner par WP09 : dans la clôture, l'attente d'approbation
  d'une étape (`202`) n'est gardée qu'en mémoire de l'écran ; après un rechargement, un nouvel aperçu puis « Exécuter »
  créerait une seconde demande d'approbation (pas une seconde exécution). À faire relire par une personne :
  `features/closing/step-panel.tsx`, `status-transition.tsx`, `write-feedback.tsx` (`isDefinitiveRefusal`).
